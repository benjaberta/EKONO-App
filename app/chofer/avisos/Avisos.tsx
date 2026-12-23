"use client";

import { useEffect, useState } from "react";
import { activarAvisos, desactivarAvisos, probarAviso } from "../actions";
import { suscripcionActual } from "../suscripcion";

type Estado = "cargando" | "instalar" | "no" | "bloqueado" | "apagado" | "activo";

const aBytes = (b64: string) => {
  const t = atob((b64 + "=".repeat((4 - (b64.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(t, (x) => x.charCodeAt(0));
};

async function mirar(): Promise<Estado> {
  if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window))
    // En iPhone los avisos solo existen con la app instalada.
    return /iPad|iPhone|iPod/.test(navigator.userAgent) ? "instalar" : "no";
  if (Notification.permission === "denied") return "bloqueado";
  return (await suscripcionActual()) ? "activo" : "apagado";
}

export default function Avisos({ clave }: { clave: string | null }) {
  const [estado, setEstado] = useState<Estado>("cargando");
  const [ocupado, setOcupado] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; texto: string } | null>(null);

  useEffect(() => {
    let vivo = true;
    mirar().then((e) => vivo && setEstado(e), () => vivo && setEstado("no"));
    return () => {
      vivo = false;
    };
  }, []);

  const hacer = async (f: () => Promise<string>) => {
    setOcupado(true);
    setMsg(null);
    try {
      setMsg({ ok: true, texto: await f() });
    } catch (e) {
      setMsg({ ok: false, texto: e instanceof Error && e.name === "Error" ? e.message : "No se pudo. Fijate si tenés señal y probá de nuevo." });
    }
    setEstado(await mirar().catch(() => "no" as const));
    setOcupado(false);
  };
  const exigir = (r: { ok: boolean; error?: string }) => {
    if (!r.ok) throw new Error(r.error);
  };

  const activar = () =>
    hacer(async () => {
      if ((await Notification.requestPermission()) !== "granted") throw new Error("Tu celular no dio permiso para los avisos.");
      await navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" });
      const reg = await navigator.serviceWorker.ready;
      const s = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: aBytes(clave!) });
      const r = await activarAvisos(JSON.parse(JSON.stringify(s)));
      if (!r.ok) await s.unsubscribe();
      exigir(r);
      return "✓ Avisos activados.";
    });
  const desactivar = () =>
    hacer(async () => {
      const s = await suscripcionActual();
      if (s) {
        await desactivarAvisos(s.endpoint);
        await s.unsubscribe();
      }
      return "Avisos desactivados.";
    });

  const caja = "rounded-2xl border border-borde bg-white p-4";
  if (!clave) return <p className={`${caja} text-suave`}>Los avisos todavía no están disponibles.</p>;
  if (estado === "cargando") return <p className="text-suave">Cargando…</p>;
  if (estado === "no") return <p className={caja}>Este navegador no admite avisos.</p>;
  if (estado === "instalar")
    return (
      <div className={caja}>
        <p className="font-bold">Primero instalá la app</p>
        <p className="mt-1">En Safari: <strong>Compartir</strong> → <strong>Agregar a inicio</strong>. Después abrila desde el ícono y volvé acá.</p>
      </div>
    );
  if (estado === "bloqueado") return <p className={caja}>Los avisos están bloqueados. Habilitá las notificaciones de EKONO Chofer en los ajustes del celular.</p>;

  return (
    <div className={`${caja} space-y-3`}>
      <p className="font-bold">{estado === "activo" ? "🔔 Avisos activados" : "Te avisamos cuando te sumen una parada, aunque tengas la app cerrada."}</p>
      {estado === "activo" ? (
        <div className="flex gap-2">
          <button type="button" disabled={ocupado} onClick={() => hacer(async () => (exigir(await probarAviso()), "✓ Te mandamos un aviso de prueba."))} className="flex-1 rounded-xl bg-verde px-4 py-3 font-bold text-white disabled:opacity-50">Probar</button>
          <button type="button" disabled={ocupado} onClick={desactivar} className="flex-1 rounded-xl border border-borde px-4 py-3 font-semibold disabled:opacity-50">Desactivar</button>
        </div>
      ) : (
        <button type="button" disabled={ocupado} onClick={activar} className="w-full rounded-xl bg-verde px-4 py-3.5 font-display font-extrabold uppercase tracking-wide text-white disabled:opacity-50">
          {ocupado ? "Activando…" : "Activar avisos"}
        </button>
      )}
      {msg && <p role={msg.ok ? "status" : "alert"} className={`text-sm font-semibold ${msg.ok ? "text-emerald-800" : "text-red-700"}`}>{msg.texto}</p>}
    </div>
  );
}
