import "server-only";
import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { supabaseAdmin } from "@/lib/supabaseServer";

/**
 * Protección contra pedidos automáticos (invisible para el cliente):
 *  1. Campo trampa: un casillero oculto que solo completan los programas.
 *  2. Tiempo mínimo: nadie completa los pasos en menos de unos segundos.
 *  3. Límite por hora: por número de WhatsApp y por conexión.
 */

/** Lo que manda el formulario además del pedido. */
export type ControlEnvio = { trampa?: string; ms?: number };

export const TIEMPO_MINIMO_MS = 8_000;
const POR_WHATSAPP_HORA = 3;
const POR_CONEXION_HORA = 5; // un poco más alto: en una oficina comparten conexión

export const esProgramaAutomatico = (c: ControlEnvio | undefined) => !!c?.trampa?.trim();
export const demasiadoRapido = (c: ControlEnvio | undefined) => typeof c?.ms !== "number" || c.ms < TIEMPO_MINIMO_MS;

/** Huella de la conexión: un hash, nunca la dirección IP en claro. */
export async function huellaConexion(): Promise<string | null> {
  const h = await headers();
  const ip = (h.get("x-forwarded-for")?.split(",")[0] ?? h.get("x-real-ip") ?? "").trim();
  return ip ? createHash("sha256").update(`ekono-conexion:${ip}`).digest("hex").slice(0, 32) : null;
}

/** Mensaje para el cliente si ya mandó demasiados pedidos en la última hora; null si puede seguir. */
export async function limitePorHora(whatsapp: string, conexion: string | null): Promise<string | null> {
  const db = supabaseAdmin();
  const desde = new Date(Date.now() - 60 * 60 * 1000).toISOString();
  const contar = (columna: "whatsapp" | "conexion_hash", valor: string) =>
    db.from("pedidos").select("id", { count: "exact", head: true }).eq("origen", "web").eq(columna, valor).gte("creado_en", desde);

  const [porNumero, porConexion] = await Promise.all([contar("whatsapp", whatsapp), conexion ? contar("conexion_hash", conexion) : null]);
  if ((porNumero.count ?? 0) >= POR_WHATSAPP_HORA || (porConexion?.count ?? 0) >= POR_CONEXION_HORA) {
    return "Ya recibimos varios pedidos tuyos en la última hora. Escribinos por WhatsApp y lo coordinamos.";
  }
  return null;
}
