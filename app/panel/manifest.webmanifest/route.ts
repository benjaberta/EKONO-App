// Manifiesto propio del panel: permite instalarlo como app aparte ("Panel EKONO"),
// que abre directo en la lista de pedidos.
export function GET() {
  return Response.json(
    {
      id: "/panel",
      name: "Panel EKONO",
      short_name: "Panel EKONO",
      description: "Pedidos de EKONO: aprobar, precios y entregas.",
      lang: "es-AR",
      start_url: "/panel",
      scope: "/panel",
      display: "standalone",
      background_color: "#ffffff",
      theme_color: "#14934b",
      icons: [
        // Al revés que la app de pedidos: fondo blanco y logo verde (scripts/iconos-panel.mjs).
        { src: "/panel-icon-192.png", sizes: "192x192", type: "image/png" },
        { src: "/panel-icon-512.png", sizes: "512x512", type: "image/png" },
        { src: "/panel-icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
      ],
    },
    { headers: { "Content-Type": "application/manifest+json" } },
  );
}
