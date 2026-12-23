import "server-only";
import { createHash } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseServer";
import { normalizarCodigo } from "@/lib/chofer";
import type { Direccion, EmpresaPedido } from "@/lib/pedido";

// Acceso de las empresas a su portal: un código personal en el enlace que les manda la oficina.
// Se guarda solo su hash; generar uno nuevo invalida el anterior.

export const COOKIE_EMPRESA = "ekono_empresa";
const LARGO = 12;

export const hashAccesoEmpresa = (codigo: string) => createHash("sha256").update(`ekono-empresa:${codigo}`).digest("hex");

export type EmpresaSesion = { id: string; razonSocial: string; cuit: string; cuentaCorriente: boolean };

export async function empresaPorCodigo(codigo: string): Promise<EmpresaSesion | null> {
  const c = normalizarCodigo(codigo);
  if (c.length !== LARGO) return null;
  const { data } = await supabaseAdmin()
    .from("empresas")
    .select("id, razon_social, cuit, cuenta_corriente_habilitada")
    .eq("acceso_hash", hashAccesoEmpresa(c))
    .eq("activa", true)
    .maybeSingle();
  return data ? { id: data.id, razonSocial: data.razon_social, cuit: String(data.cuit).trim(), cuentaCorriente: !!data.cuenta_corriente_habilitada } : null;
}

export const opcionesCookieEmpresa = () => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/empresa",
  maxAge: 60 * 60 * 24 * 365,
});

export async function empresaActual() {
  await connection();
  const codigo = (await cookies()).get(COOKIE_EMPRESA)?.value;
  return codigo ? empresaPorCodigo(codigo) : null;
}

/** Usar al principio de cada página del portal. */
export async function exigirEmpresa() {
  const e = await empresaActual();
  if (!e) redirect("/empresa/ingresar");
  return e;
}

const MAX_OBRAS = 4;

/** Lo que ya sabemos de la empresa, para que no lo vuelva a escribir: contacto y últimas obras. */
export async function datosParaPedir(e: EmpresaSesion): Promise<EmpresaPedido> {
  const db = supabaseAdmin();
  const [{ data: ficha }, { data: pedidos }] = await Promise.all([
    db.from("empresas").select("whatsapp").eq("id", e.id).maybeSingle(),
    db
      .from("pedidos")
      .select("nombre_recibe, whatsapp, direccion, es_en_san_francisco, localidad, indicaciones, latitud, longitud")
      .eq("cuit", e.cuit)
      .order("creado_en", { ascending: false })
      .limit(40),
  ]);
  const obras = new Map<string, Direccion>();
  for (const p of pedidos ?? []) {
    const clave = `${p.direccion}|${p.localidad ?? ""}`.trim().toLowerCase();
    if (obras.size >= MAX_OBRAS || obras.has(clave)) continue;
    obras.set(clave, {
      calle: p.direccion,
      esSanFrancisco: p.es_en_san_francisco,
      localidad: p.es_en_san_francisco ? "" : (p.localidad ?? ""),
      indicaciones: p.indicaciones ?? "",
      latitud: p.latitud == null ? null : Number(p.latitud),
      longitud: p.longitud == null ? null : Number(p.longitud),
    });
  }
  const ultimo = pedidos?.[0];
  return {
    razonSocial: e.razonSocial,
    cuit: e.cuit,
    cuentaCorriente: e.cuentaCorriente,
    nombre: ultimo?.nombre_recibe ?? "",
    whatsapp: ultimo?.whatsapp ?? ficha?.whatsapp ?? "",
    direcciones: [...obras.values()],
  };
}
