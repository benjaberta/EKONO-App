"use server";

import { revalidatePath, updateTag } from "next/cache";
import { exigirSesion } from "@/lib/sesion";
import { ITEMS_TARIFA } from "@/lib/cuenta";
import { cambiarTarifas, type ResultadoTarifas } from "@/lib/guardarTarifas";
import { TAG_PRECIOS } from "@/lib/tarifas";

/** Precios para particulares: los que se ven en la web y sugiere el panel. */
export async function guardarPrecios(precios: Record<string, string>): Promise<ResultadoTarifas> {
  await exigirSesion();
  const falta = ITEMS_TARIFA.find((t) => !Number(String(precios?.[t.item] ?? "").replace(/\D/g, "")));
  if (falta) return { ok: false, error: `Falta el precio: ${falta.titulo}.` };
  const r = await cambiarTarifas(null, precios);
  // Aunque falle a mitad de camino, la web tiene que mostrar lo que quedó guardado.
  updateTag(TAG_PRECIOS);
  revalidatePath("/panel/precios");
  return r;
}
