"use server";

import { revalidatePath } from "next/cache";
import { exigirSesion } from "@/lib/sesion";
import { supabaseAdmin } from "@/lib/supabaseServer";
import { esDia } from "@/lib/panel";
import { esMovimiento, type FilaPlanilla, numeroVolquete } from "@/lib/volquetes";

type Resultado = { ok: true } | { ok: false; error: string };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const listo = (): Resultado => (revalidatePath("/panel/planilla"), { ok: true });

/** Agrega renglones cargados a mano o leídos del mensaje de los choferes. */
export async function agregarRenglones(fecha: string, filas: FilaPlanilla[]): Promise<Resultado> {
  await exigirSesion();
  if (!esDia(fecha) || !Array.isArray(filas) || !filas.length || filas.length > 100) return { ok: false, error: "Datos inválidos." };
  const nuevas = filas.map((f, i) => {
    const numero = numeroVolquete(f.numero);
    return {
      fecha,
      renglon: i + 1,
      movimiento: esMovimiento(f.movimiento) ? f.movimiento : null,
      numero,
      sin_numero: !numero && f.sinNumero === true,
      domicilio: String(f.domicilio ?? "").trim().slice(0, 200),
      chofer: f.chofer ? String(f.chofer).slice(0, 80) : null,
    };
  });
  if (nuevas.some((n) => !n.domicilio)) return { ok: false, error: "Falta el domicilio en algún renglón." };
  const { error } = await supabaseAdmin().from("movimientos_volquete").insert(nuevas);
  return error ? { ok: false, error: "No se pudo guardar. Probá de nuevo." } : listo();
}

export async function corregirRenglon(id: string, c: { numero: string; sinNumero: boolean; domicilio: string; movimiento: string }): Promise<Resultado> {
  await exigirSesion();
  if (!UUID.test(id)) return { ok: false, error: "Renglón inválido." };
  const numero = numeroVolquete(c.numero);
  if (!numero && String(c.numero ?? "").trim()) return { ok: false, error: "El número tiene que ser de hasta 4 cifras." };
  const domicilio = String(c.domicilio ?? "").trim().slice(0, 200);
  if (!domicilio) return { ok: false, error: "Falta el domicilio." };
  const { error } = await supabaseAdmin()
    .from("movimientos_volquete")
    .update({ numero, sin_numero: !numero && c.sinNumero === true, domicilio, movimiento: esMovimiento(c.movimiento) ? c.movimiento : null })
    .eq("id", id);
  if (error?.code === "23505") return { ok: false, error: "Ese pedido ya tiene ese movimiento cargado." };
  return error ? { ok: false, error: "No se pudo guardar. Probá de nuevo." } : listo();
}

export async function borrarRenglon(id: string): Promise<Resultado> {
  await exigirSesion();
  if (!UUID.test(id)) return { ok: false, error: "Renglón inválido." };
  const { error } = await supabaseAdmin().from("movimientos_volquete").delete().eq("id", id);
  return error ? { ok: false, error: "No se pudo borrar. Probá de nuevo." } : listo();
}
