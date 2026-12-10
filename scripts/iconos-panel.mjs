// Íconos de la app "Panel EKONO": al revés que la app de pedidos (fondo blanco, logo verde).
// Uso: node scripts/iconos-panel.mjs   (genera los PNG en public/)
import sharp from "sharp";

const VERDE = "#14934b";

/** SVG cuadrado con el logo centrado; `ancho` = fracción del lado que ocupa el logo. */
function svg(lado, ancho) {
  const escala = (lado * ancho) / 224; // el logo mide 224 de ancho (viewBox 18..242)
  const x = lado / 2 - 130 * escala; // centro horizontal del logo: x = 130
  const y = lado / 2 - 52 * escala; // centro vertical del logo: y = 52
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${lado}" height="${lado}" viewBox="0 0 ${lado} ${lado}">
  <rect width="100%" height="100%" fill="#ffffff"/>
  <g transform="translate(${x} ${y}) scale(${escala})">
    <path d="M24 20 H36 L60 86 H200 L224 20 H236" fill="none" stroke="${VERDE}" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>
    <text x="130" y="66" text-anchor="middle" fill="${VERDE}" font-family="Arial, Helvetica, sans-serif" font-weight="bold" font-style="italic" font-size="30" letter-spacing="1.5">EKONO</text>
  </g>
</svg>`;
}

const salidas = [
  ["public/panel-icon-192.png", 192, 0.71],
  ["public/panel-icon-512.png", 512, 0.71],
  ["public/panel-icon-maskable-512.png", 512, 0.56], // zona segura para íconos recortados en círculo
  ["public/panel-apple-icon.png", 180, 0.71],
];
for (const [archivo, lado, ancho] of salidas) {
  await sharp(Buffer.from(svg(lado, ancho))).png().toFile(archivo);
  console.log("ok", archivo);
}
