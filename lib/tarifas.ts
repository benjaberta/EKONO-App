import "server-only";
import { cacheLife } from "next/cache";
import { supabaseAdmin } from "@/lib/supabaseServer";

/** Precios que se muestran al cliente particular antes de pedir. */
export type PreciosPublicos = { volquete: number | null };

/**
 * Tarifa general para particulares (tabla `tarifas`, sin empresa), la misma que el panel
 * sugiere. Se guarda unos minutos: si EKONO cambia el precio, se ve al rato.
 */
export async function preciosPublicos(): Promise<PreciosPublicos> {
  "use cache";
  cacheLife("minutes");
  const hoy = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires" }).format(new Date());
  const { data } = await supabaseAdmin()
    .from("tarifas")
    .select("item, precio_unitario, vigente_desde")
    .eq("tipo_cliente", "particular")
    .is("empresa_id", null)
    .eq("item", "volquete")
    .lte("vigente_desde", hoy)
    .or(`vigente_hasta.is.null,vigente_hasta.gte.${hoy}`)
    .order("vigente_desde", { ascending: false })
    .limit(1);
  const precio = Number(data?.[0]?.precio_unitario);
  return { volquete: Number.isFinite(precio) && precio > 0 ? precio : null };
}
