/**
 * Logo de EKONO: la palabra en itálica dentro de la silueta de un volquete,
 * dibujada con una línea fina que sale de la línea del suelo.
 * `color` pinta la palabra; `linea` la silueta (por defecto, el mismo color un poco más tenue).
 */
export default function Logo({
  className = "",
  color = "#ffffff",
  linea,
}: {
  className?: string;
  color?: string;
  linea?: string;
}) {
  return (
    <svg viewBox="18 10 224 84" className={className} role="img" aria-label="EKONO">
      <path
        d="M24 20 H36 L60 86 H200 L224 20 H236"
        fill="none"
        stroke={linea ?? color}
        strokeOpacity={linea ? 1 : 0.75}
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <text
        x="130"
        y="66"
        textAnchor="middle"
        fill={color}
        fontFamily="var(--font-montserrat), Arial, sans-serif"
        fontWeight="800"
        fontStyle="italic"
        fontSize="30"
        letterSpacing="1.5"
      >
        EKONO
      </text>
    </svg>
  );
}
