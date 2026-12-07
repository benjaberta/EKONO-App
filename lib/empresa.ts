// Datos públicos de EKONO (los mismos que aparecen en la hoja de presupuesto).

export const EMPRESA = {
  razonSocial: "A&D TIPPERS SRL",
  rubro: "Servicios de volquetes",
  email: "volquete.ekono@gmail.com",
  direccion: "Bv. Yrigoyen 261, San Francisco (CBA), CP 2400",
  mapsUrl: "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent("Bv. Yrigoyen 261, San Francisco, Córdoba"),
  instagram: "https://www.instagram.com/ekono.soluciones/",
  lema: "Piense verde, piense EKONO",
  // Horario de atención: lunes a viernes.
  horarios: [
    { desde: "07:30", hasta: "13:00" },
    { desde: "15:00", hasta: "18:00" },
  ],
} as const;

/** Número nacional de 10 dígitos (característica + número), sin 54, 9, 0 ni 15. */
function nacional(n: string) {
  let d = n.replace(/\D/g, "");
  if (d.startsWith("54")) d = d.slice(2);
  if (d.startsWith("9") && d.length === 11) d = d.slice(1);
  if (d.startsWith("0")) d = d.slice(1);
  return d;
}

/** "+543564378922" → "+54 9 3564 37-8922" (como lo publica EKONO). */
export function formatoCelular(n: string) {
  const d = nacional(n);
  return d.length === 10 ? `+54 9 ${d.slice(0, 4)} ${d.slice(4, 6)}-${d.slice(6)}` : n;
}

/**
 * Enlace de WhatsApp. Los celulares argentinos en WhatsApp llevan 549 adelante;
 * sin el 9 el chat no abre, por eso se agrega siempre.
 */
/** Teléfono fijo en el mismo estilo que el celular, pero sin el 9 (solo va en celulares):
 *  "+543564420422" → "+54 3564 42-0422". Así se puede copiar y marcar tal cual. */
export function formatoFijo(n: string) {
  const d = nacional(n);
  return d.length === 10 ? `+54 ${d.slice(0, 4)} ${d.slice(4, 6)}-${d.slice(6)}` : n;
}

export function enlaceWhatsapp(n: string, texto?: string) {
  const d = nacional(n);
  const numero = d.length === 10 ? `549${d}` : n.replace(/\D/g, "");
  return `https://wa.me/${numero}${texto ? `?text=${encodeURIComponent(texto)}` : ""}`;
}

/** ¿Está EKONO atendiendo ahora? (hora de Argentina) */
export function abiertoAhora(fecha = new Date()) {
  const partes = new Intl.DateTimeFormat("en-GB", {
    timeZone: "America/Argentina/Buenos_Aires",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(fecha);
  const dia = partes.find((x) => x.type === "weekday")?.value ?? "";
  const hora = `${partes.find((x) => x.type === "hour")?.value}:${partes.find((x) => x.type === "minute")?.value}`;
  if (dia === "Sat" || dia === "Sun") return false;
  return EMPRESA.horarios.some((h) => hora >= h.desde && hora < h.hasta);
}
