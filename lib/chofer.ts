import "server-only";
import { createHash, randomInt } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseServer";

// Acceso de los choferes: cada uno tiene un código personal (va en el enlace que le manda la
// oficina). Se guarda solo su hash; generar uno nuevo invalida el anterior.

export const COOKIE_CHOFER = "ekono_chofer";
export const DURACION_CHOFER_S = 60 * 60 * 24 * 365;
const LETRAS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // sin 0/O ni 1/I
const LARGO = 12;

export const hashAcceso = (codigo: string) => createHash("sha256").update(`ekono-chofer:${codigo}`).digest("hex");

/** Deja solo letras y números en mayúscula (el código se puede escribir con guiones o espacios). */
export const normalizarCodigo = (texto: string) => texto.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 32);

export function codigoNuevo() {
  let c = "";
  for (let i = 0; i < LARGO; i++) c += LETRAS[randomInt(LETRAS.length)];
  return c;
}

/** "ABCD-EFGH-JKLM", para dictarlo o escribirlo a mano. */
export const codigoLegible = (c: string) => c.match(/.{1,4}/g)?.join("-") ?? c;

export type ChoferSesion = { id: string; nombre: string; camionHabitualId: string | null };

export async function choferPorCodigo(codigo: string): Promise<ChoferSesion | null> {
  const c = normalizarCodigo(codigo);
  if (c.length !== LARGO) return null;
  const { data } = await supabaseAdmin()
    .from("choferes")
    .select("id, nombre, camion_habitual_id")
    .eq("acceso_hash", hashAcceso(c))
    .eq("activo", true)
    .maybeSingle();
  return data ? { id: data.id, nombre: data.nombre, camionHabitualId: data.camion_habitual_id } : null;
}

export const opcionesCookie = () => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/chofer",
  maxAge: DURACION_CHOFER_S,
});

export async function choferActual() {
  await connection();
  const codigo = (await cookies()).get(COOKIE_CHOFER)?.value;
  return codigo ? choferPorCodigo(codigo) : null;
}

/** Usar al principio de cada página y acción de la app del chofer. */
export async function exigirChofer() {
  const ch = await choferActual();
  if (!ch) redirect("/chofer/ingresar");
  return ch;
}

/** La regla, con las dotaciones de un solo día ya leídas. */
export function camionSegun(ch: ChoferSesion, delDia: { chofer_id: string; camion_id: string }[]): string | null {
  const propio = delDia.find((d) => d.chofer_id === ch.id);
  if (propio) return propio.camion_id;
  return ch.camionHabitualId && !delDia.some((d) => d.camion_id === ch.camionHabitualId) ? ch.camionHabitualId : null;
}

/**
 * En qué camión va el chofer ese día: el que se cargó en la hoja de ruta para esa fecha; si para
 * su camión de siempre no se cargó a nadie ese día, ese. (Misma regla que el panel.)
 */
export async function camionDelDia(ch: ChoferSesion, fecha: string) {
  const db = supabaseAdmin();
  const { data: dot } = await db.from("dotaciones").select("chofer_id, camion_id").eq("fecha", fecha);
  const camionId = camionSegun(ch, dot ?? []);
  if (!camionId) return null;
  const { data: camion } = await db.from("camiones").select("id, nombre").eq("id", camionId).eq("activo", true).maybeSingle();
  return camion;
}
