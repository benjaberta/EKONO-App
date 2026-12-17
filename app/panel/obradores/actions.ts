"use server";

import { revalidatePath } from "next/cache";
import { supabaseAdmin } from "@/lib/supabaseServer";
import { exigirSesion } from "@/lib/sesion";

type Resultado = { ok: true } | { ok: false; error: string };

const listo = (): Resultado => {
  revalidatePath("/panel/obradores");
  revalidatePath("/panel");
  return { ok: true };
};

/** Suma o resta obradores en obra cargados antes de la app (ej. "volvió uno"). */
export async function moverPrevios(delta: 1 | -1): Promise<Resultado> {
  await exigirSesion();
  if (delta !== 1 && delta !== -1) return { ok: false, error: "Datos inválidos." };
  const db = supabaseAdmin();
  const { data } = await db.from("inventario").select("en_obra_previo").eq("item", "obrador").single();
  const nuevo = (data?.en_obra_previo ?? 0) + delta;
  if (nuevo < 0) return { ok: false, error: "No quedan obradores de antes en obra." };
  const { error } = await db.from("inventario").update({ en_obra_previo: nuevo, actualizado_en: new Date().toISOString() }).eq("item", "obrador");
  if (error) return { ok: false, error: "No se pudo guardar." };
  return listo();
}

/** Corrige los números a mano: total de obradores y cuántos de antes siguen en obra. */
export async function guardarInventario(total: number, previos: number): Promise<Resultado> {
  await exigirSesion();
  if (!Number.isInteger(total) || !Number.isInteger(previos) || total < 0 || total > 10000 || previos < 0 || previos > total)
    return { ok: false, error: "Revisá los números: los de antes no pueden ser más que el total." };
  const { error } = await supabaseAdmin()
    .from("inventario")
    .update({ total, en_obra_previo: previos, actualizado_en: new Date().toISOString() })
    .eq("item", "obrador");
  if (error) return { ok: false, error: "No se pudo guardar." };
  return listo();
}
