import "server-only";
import { supabaseAdmin } from "@/lib/supabaseServer";
import { hoyArgentina } from "@/lib/guardarPedido";
import { camionSegun, type ChoferSesion } from "@/lib/chofer";
import { numeroDe } from "@/lib/orden";

// Las hojas que ya pasaron de un chofer: las ve él en su app y la oficina en el panel.

export const DIAS_HOJAS = 30;

export type ParadaVieja = {
  id: string;
  codigo: string;
  tipo: string;
  hecha: boolean;
  direccion: string;
  cobrado: number | null;
  orden: number | null;
  items: { servicio: string; cantidad: number }[];
};
export type HojaVieja = { fecha: string; camiones: string[]; con: string[]; cobrado: number; paradas: ParadaVieja[] };

/**
 * Últimos 30 días, del más nuevo al más viejo: lo que marcó él y lo demás del camión en el que iba.
 * `con`: quiénes más iban en ese camión (la hoja y lo cobrado son de todos ellos, no de cada uno).
 */
export async function hojasDe(ch: ChoferSesion, conHoy: boolean): Promise<HojaVieja[]> {
  const hoy = hoyArgentina();
  const desde = new Date(Date.parse(`${hoy}T12:00:00Z`) - DIAS_HOJAS * 86_400_000).toISOString().slice(0, 10);
  const db = supabaseAdmin();
  const [{ data: dot }, { data: choferes }, { data: camiones }, { data: pedidos }] = await Promise.all([
    db.from("dotaciones").select("fecha, chofer_id, camion_id").gte("fecha", desde).lte("fecha", hoy),
    db.from("choferes").select("id, nombre, camion_habitual_id").eq("activo", true).neq("id", ch.id),
    db.from("camiones").select("id, nombre"),
    db
      .from("pedidos")
      .select("id, codigo_publico, tipo, estado, direccion, camion_id, ruta_fecha, hecho_por_chofer_id, cobrado_monto, pedido_items(servicio, cantidad), ordenes_entrega(numero)")
      .gte("ruta_fecha", desde)
      [conHoy ? "lte" : "lt"]("ruta_fecha", hoy)
      .not("camion_id", "is", null)
      .order("ruta_fecha", { ascending: false })
      .order("ruta_orden"),
  ]);
  const otros = (choferes ?? []).map((c) => ({ id: c.id, nombre: c.nombre, camionHabitualId: c.camion_habitual_id }) as ChoferSesion);

  const fechas = [...new Set((pedidos ?? []).map((p) => p.ruta_fecha as string))];
  return fechas.flatMap((fecha) => {
    const delDia = (dot ?? []).filter((d) => d.fecha === fecha);
    const suyo = camionSegun(ch, delDia);
    const suyas = (pedidos ?? []).filter((p) => p.ruta_fecha === fecha && (p.hecho_por_chofer_id === ch.id || p.camion_id === suyo));
    if (!suyas.length) return [];
    return [{
      fecha,
      camiones: [...new Set(suyas.map((p) => (camiones ?? []).find((c) => c.id === p.camion_id)?.nombre ?? ""))].filter(Boolean),
      con: otros.filter((o) => suyas.some((p) => p.hecho_por_chofer_id === o.id) || (suyo && camionSegun(o, delDia) === suyo)).map((o) => o.nombre),
      cobrado: suyas.reduce((n, p) => n + Number(p.cobrado_monto ?? 0), 0),
      paradas: suyas.map((p) => ({
        id: p.id,
        codigo: p.codigo_publico,
        tipo: p.tipo,
        hecha: p.estado === "entregado" || p.estado === "retirado",
        direccion: p.direccion,
        cobrado: p.cobrado_monto == null ? null : Number(p.cobrado_monto),
        orden: numeroDe(p.ordenes_entrega),
        items: p.pedido_items ?? [],
      })),
    }];
  });
}
