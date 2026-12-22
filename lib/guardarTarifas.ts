import "server-only";
import { supabaseAdmin } from "@/lib/supabaseServer";
import { hoyArgentina } from "@/lib/guardarPedido";
import { sumarDias } from "@/lib/panel";
import { ITEMS_TARIFA } from "@/lib/cuenta";

export type ResultadoTarifas = { ok: true } | { ok: false; error: string };

/**
 * Cambia las tarifas de una empresa, o las de particulares si `empresaId` es null.
 * La tarifa anterior se cierra con fecha de ayer y queda en el historial; si se había cargado
 * hoy, se corrige. Un casillero vacío saca la tarifa.
 */
export async function cambiarTarifas(empresaId: string | null, precios: Record<string, string>): Promise<ResultadoTarifas> {
  const nuevos = ITEMS_TARIFA.map((t) => {
    const crudo = String(precios?.[t.item] ?? "").replace(/\D/g, "");
    return { ...t, precio: crudo ? Number(crudo) : null };
  });
  // Se revisan todos antes de tocar nada.
  if (nuevos.some((n) => n.precio != null && (n.precio <= 0 || n.precio > 1e9))) return { ok: false, error: "Revisá los precios." };

  const db = supabaseAdmin();
  const hoy = hoyArgentina();
  const base = db.from("tarifas").select("id, item, precio_unitario, vigente_desde").is("vigente_hasta", null);
  const { data: actuales, error: errorLectura } = await (empresaId
    ? base.eq("empresa_id", empresaId)
    : base.is("empresa_id", null).eq("tipo_cliente", "particular"));
  if (errorLectura) return { ok: false, error: "No se pudieron leer las tarifas. Probá de nuevo." };

  for (const n of nuevos) {
    const actual = actuales.find((a) => a.item === n.item);
    const falla = { ok: false as const, error: `No se pudo guardar: ${n.titulo}. Revisá los precios y probá de nuevo.` };
    if (!actual && n.precio == null) continue;
    if (actual && Number(actual.precio_unitario) === n.precio) continue;

    if (actual && actual.vigente_desde >= hoy) {
      const { error } = n.precio == null
        ? await db.from("tarifas").delete().eq("id", actual.id)
        : await db.from("tarifas").update({ precio_unitario: n.precio }).eq("id", actual.id);
      if (error) return falla;
      continue;
    }
    if (actual) {
      const { error } = await db.from("tarifas").update({ vigente_hasta: sumarDias(hoy, -1) }).eq("id", actual.id);
      if (error) return falla;
    }
    if (n.precio != null) {
      const { error } = await db.from("tarifas").insert({
        tipo_cliente: empresaId ? "industrial" : "particular",
        empresa_id: empresaId,
        item: n.item,
        precio_unitario: n.precio,
        unidad: n.unidad,
        vigente_desde: hoy,
      });
      if (error) {
        // Se reabre la anterior para no quedar sin precio.
        if (actual) await db.from("tarifas").update({ vigente_hasta: null }).eq("id", actual.id);
        return falla;
      }
    }
  }
  return { ok: true };
}
