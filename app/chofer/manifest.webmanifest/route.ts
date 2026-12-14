import { cookies } from "next/headers";
import { COOKIE_CHOFER } from "@/lib/chofer";

// Manifiesto de "EKONO Chofer". Si el celular ya tiene la sesión, la app instalada abre por el
// enlace personal: así no se pierde el acceso aunque el celular guarde la app aparte del navegador.
export async function GET() {
  const codigo = (await cookies()).get(COOKIE_CHOFER)?.value;
  const inicio = codigo && /^[A-Z0-9]{12}$/.test(codigo) ? `/chofer/acceso/${codigo}` : "/chofer";
  return Response.json(
    {
      id: "/chofer",
      name: "EKONO Chofer",
      short_name: "EKONO Chofer",
      description: "Hoja de ruta del día para los choferes de EKONO.",
      lang: "es-AR",
      start_url: inicio,
      scope: "/chofer",
      display: "standalone",
      background_color: "#14934b",
      theme_color: "#14934b",
      icons: [
        { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
        { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
        { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
      ],
    },
    { headers: { "Content-Type": "application/manifest+json", "Cache-Control": "private, no-store" } },
  );
}
