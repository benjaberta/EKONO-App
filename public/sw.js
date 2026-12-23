// Service worker mínimo de EKONO.
// Estrategia: red primero para páginas; si no hay conexión, muestra la última versión guardada.
const CACHE = "ekono-v2";

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== self.location.origin) return;
  // El panel y la app del chofer tienen datos de clientes: no se guardan en el celular, siempre van a la red.
  if (url.pathname.startsWith("/panel") || url.pathname.startsWith("/chofer")) return;
  if (req.mode === "navigate") {
    e.respondWith(
      fetch(req)
        .then((res) => {
          const copia = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copia));
          return res;
        })
        .catch(() => caches.match(req).then((r) => r || caches.match("/"))),
    );
  }
});

// Avisos al chofer: llegan aunque la app esté cerrada.
self.addEventListener("push", (e) => {
  let a = {};
  try {
    a = e.data ? e.data.json() : {};
  } catch {}
  e.waitUntil(
    self.registration.showNotification(a.titulo || "EKONO Chofer", {
      body: a.texto || "Tenés novedades en tu hoja de ruta.",
      icon: "/chofer-icon-192.png",
      tag: a.tag || "ekono",
      renotify: true,
      data: { url: a.url || "/chofer" },
    }),
  );
});

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const url = new URL(e.notification.data?.url || "/chofer", self.location.origin).href;
  e.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((ventanas) => {
      const abierta = ventanas.find((v) => new URL(v.url).pathname.startsWith("/chofer"));
      if (!abierta) return self.clients.openWindow(url);
      return abierta.focus().then((v) => v.navigate(url)).catch(() => self.clients.openWindow(url));
    }),
  );
});
