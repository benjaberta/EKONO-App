// Textos de la hoja de ruta para mandar a los choferes por WhatsApp (se usa en el navegador).

import { NOMBRE_ITEM, pesos } from "@/lib/panel";

export type Parada = {
  id: string;
  codigo: string; // el del enlace
  corto?: string; // el que se muestra: V101
  tipo: string; // nuevo | recambio | retiro
  estado: string;
  direccion: string;
  localidad: string | null;
  indicaciones: string | null;
  ubicacionVolquete: string | null;
  latitud: number | null;
  longitud: number | null;
  nombre: string;
  whatsapp: string;
  formaPago: string;
  total: number | null;
  horario: string;
  items: { servicio: string; descripcion: string; cantidad: number }[];
  /** Lo que marcó el chofer desde su app (si ya pasó). */
  cobrado?: number | null;
  problema?: string | null;
};

export const ACCION: Record<string, string> = { nuevo: "ENTREGA", recambio: "RECAMBIO", retiro: "RETIRO" };

export const mapaParada = (p: Parada) =>
  `https://www.google.com/maps/search/?api=1&query=${
    p.latitud != null && p.longitud != null ? `${p.latitud},${p.longitud}` : encodeURIComponent(`${p.direccion}, ${p.localidad ?? "San Francisco"}, Córdoba`)
  }`;

/** Si hay plata para cobrar en la puerta: efectivo y no es sin cargo. */
export const cobraEfectivo = (p: { formaPago: string; total: number | null }) => p.formaPago === "efectivo" && (p.total == null || Number(p.total) > 0);

/** Qué hacer con el pago: el chofer cobra solo en efectivo. */
export function cobro(p: Parada) {
  const al = p.tipo === "retiro" ? "retirar" : "entregar";
  if (p.formaPago === "efectivo" && !cobraEfectivo(p)) return "✅ No cobrar: sin cargo";
  if (p.formaPago === "efectivo") return p.total != null ? `💵 Cobrar al ${al}: ${pesos(p.total)} en efectivo` : `💵 Cobrar al ${al} en efectivo (consultar monto)`;
  if (p.formaPago === "transferencia") return "✅ No cobrar: paga por transferencia";
  return "✅ No cobrar: cuenta corriente";
}

export const HORARIO: Record<string, string> = { manana: "por la mañana", tarde: "por la tarde" };

/** Una parada, lista para WhatsApp. Sin emojis (WhatsApp de escritorio los rompe) ni enlace al mapa: alcanza con la dirección. */
export function textoParada(p: Parada, n?: number) {
  const que = p.items.map((i) => `${i.cantidad > 1 ? `${i.cantidad}× ` : ""}${i.descripcion || NOMBRE_ITEM[i.servicio] || i.servicio}`).join(" + ");
  const lineas = [
    `${n != null ? `${n}) ` : ""}*${ACCION[p.tipo] ?? "ENTREGA"}* · ${que}${p.ubicacionVolquete ? ` · ${p.ubicacionVolquete === "calle" ? "en la calle" : "adentro del terreno"}` : ""}`,
    `*${p.direccion.trim()}, ${p.localidad ?? "San Francisco"}*${p.indicaciones ? ` — ${p.indicaciones}` : ""}`,
    `${p.nombre} · ${p.whatsapp}${HORARIO[p.horario] ? ` · ${HORARIO[p.horario]}` : ""}`,
    cobro(p).replace(/^\P{L}+/u, ""),
  ];
  return lineas.join("\n");
}

const fechaLarga = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return `${new Date(y, m - 1, d).toLocaleDateString("es-AR", { weekday: "long" })} ${d}/${m}`;
};

/** Hoja de ruta completa de un camión para un día. */
export function textoHoja(camion: string, fecha: string, paradas: Parada[]) {
  return [`*Hoja de ruta EKONO* — ${fechaLarga(fecha)} — ${camion}`, "", ...paradas.map((p, i) => textoParada(p, i + 1) + "\n")].join("\n").trim();
}

/** Parada que surgió en el día, para mandar suelta. */
export const textoAgregado = (camion: string, p: Parada) => `*Se agrega a tu hoja de ruta* (${camion})\n\n${textoParada(p)}`;
