import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { supabaseAdmin } from "@/lib/supabaseServer";

/**
 * Precios que se muestran al cliente particular antes de pedir. Obrador y baño son por mes.
 * La tierra no tiene precio publicado: depende de la demanda.
 */
export type PreciosPublicos = { volquete: number | null; obrador: number | null; bano: number | null; combo: number | null };
/** Se vence al guardar en Panel › Precios. */
export const TAG_PRECIOS = "precios-publicos";
const ITEMS = ["volquete", "obrador", "bano", "combo_obrador_bano"] as const;

/**
 * Tarifa general para particulares (tabla `tarifas`, sin empresa), la misma que el panel
 * sugiere. Se guarda unos minutos; al cambiarla en Panel › Precios se actualiza enseguida.
 */
export async function preciosPublicos(): Promise<PreciosPublicos> {
  "use cache";
  cacheLife("minutes");
  cacheTag(TAG_PRECIOS);
  const hoy = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires" }).format(new Date());
  const { data } = await supabaseAdmin()
    .from("tarifas")
    .select("item, precio_unitario, vigente_desde")
    .eq("tipo_cliente", "particular")
    .is("empresa_id", null)
    .in("item", ITEMS)
    .lte("vigente_desde", hoy)
    .or(`vigente_hasta.is.null,vigente_hasta.gte.${hoy}`)
    .order("vigente_desde", { ascending: false });
  // La más reciente de cada servicio.
  const precio = (item: (typeof ITEMS)[number]) => {
    const n = Number(data?.find((t) => t.item === item)?.precio_unitario);
    return Number.isFinite(n) && n > 0 ? n : null;
  };
  return { volquete: precio("volquete"), obrador: precio("obrador"), bano: precio("bano"), combo: precio("combo_obrador_bano") };
}
