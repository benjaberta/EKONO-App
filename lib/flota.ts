import "server-only";
import { supabaseAdmin } from "@/lib/supabaseServer";

// Datos de la sección Flota: viajes (paradas hechas de las hojas de ruta) y cargas de gasoil.

/** "2026-12" → primer y último día del mes. */
export function rangoMes(mes: string) {
  const [y, m] = mes.split("-").map(Number);
  const fin = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return { desde: `${mes}-01`, hasta: `${mes}-${String(fin).padStart(2, "0")}`, dias: fin };
}

export const mesValido = (x: unknown): x is string => typeof x === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(x);

export function mesVecino(mes: string, n: number) {
  const [y, m] = mes.split("-").map(Number);
  const f = new Date(Date.UTC(y, m - 1 + n, 1));
  return f.toISOString().slice(0, 7);
}

export const nombreMes = (mes: string) => {
  const [y, m] = mes.split("-").map(Number);
  const t = new Date(y, m - 1, 1).toLocaleDateString("es-AR", { month: "long" });
  return `${t[0].toUpperCase()}${t.slice(1)} ${y}`;
};

export type Viaje = {
  id: string;
  codigo: string;
  tipo: string;
  fecha: string;
  camionId: string | null;
  choferId: string | null;
  direccion: string;
  cliente: string;
  items: { servicio: string; cantidad: number }[];
};

/** Paradas hechas (entregas, recambios y retiros) entre dos fechas de hoja de ruta. */
export async function viajesEntre(desde: string, hasta: string, camionId?: string): Promise<Viaje[]> {
  let q = supabaseAdmin()
    .from("pedidos")
    .select("id, codigo_publico, tipo, ruta_fecha, camion_id, hecho_por_chofer_id, direccion, nombre_recibe, razon_social, pedido_items(servicio, cantidad)")
    .in("estado", ["entregado", "retirado"])
    .gte("ruta_fecha", desde)
    .lte("ruta_fecha", hasta)
    .order("ruta_fecha", { ascending: false })
    .order("ruta_orden");
  if (camionId) q = q.eq("camion_id", camionId);
  const { data } = await q;
  return (data ?? []).map((p) => ({
    id: p.id,
    codigo: p.codigo_publico,
    tipo: p.tipo,
    fecha: p.ruta_fecha as string,
    camionId: p.camion_id,
    choferId: p.hecho_por_chofer_id,
    direccion: p.direccion,
    cliente: p.razon_social || p.nombre_recibe,
    items: p.pedido_items ?? [],
  }));
}

export type Carga = {
  id: string;
  camionId: string;
  fecha: string;
  litros: number;
  importe: number | null;
  km: number | null;
  choferId: string | null;
  estacion: string | null;
  nota: string | null;
  desdeApp: boolean; // la cargó el chofer desde el celular
};

export async function cargasEntre(desde: string, hasta: string, camionId?: string): Promise<Carga[]> {
  let q = supabaseAdmin()
    .from("cargas_gasoil")
    .select("id, camion_id, fecha, litros, importe, km, chofer_id, estacion, nota, desde_app")
    .gte("fecha", desde)
    .lte("fecha", hasta)
    .order("fecha", { ascending: false })
    .order("creado_en", { ascending: false });
  if (camionId) q = q.eq("camion_id", camionId);
  const { data } = await q;
  return (data ?? []).map((c) => ({
    id: c.id,
    camionId: c.camion_id,
    fecha: c.fecha,
    litros: Number(c.litros),
    importe: c.importe == null ? null : Number(c.importe),
    km: c.km,
    choferId: c.chofer_id,
    estacion: c.estacion,
    nota: c.nota,
    desdeApp: c.desde_app,
  }));
}

/**
 * Resumen de gasoil de un camión: litros, gasto y, si se cargaron los km del tablero,
 * km recorridos y consumo (litros cada 100 km, desde la segunda carga con km).
 */
export function resumenGasoil(cargas: Carga[]) {
  const litros = cargas.reduce((n, c) => n + c.litros, 0);
  const importe = cargas.reduce((n, c) => n + (c.importe ?? 0), 0);
  const conKm = cargas.filter((c) => c.km != null).sort((a, b) => a.km! - b.km!);
  const km = conKm.length >= 2 ? conKm[conKm.length - 1].km! - conKm[0].km! : null;
  // El combustible de la primera carga con km se gastó antes de ese tramo: no entra en el consumo.
  const litrosTramo = conKm.slice(1).reduce((n, c) => n + c.litros, 0);
  const consumo = km && km > 0 ? (litrosTramo / km) * 100 : null;
  return { litros, importe, km, consumo, cargas: cargas.length, ultimoKm: conKm.length ? conKm[conKm.length - 1].km : null };
}
