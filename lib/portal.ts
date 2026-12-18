import "server-only";
import { createHash } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseServer";
import { normalizarCodigo } from "@/lib/chofer";

// Acceso de las empresas a su portal: un código personal en el enlace que les manda la oficina.
// Se guarda solo su hash; generar uno nuevo invalida el anterior.

export const COOKIE_EMPRESA = "ekono_empresa";
const LARGO = 12;

export const hashAccesoEmpresa = (codigo: string) => createHash("sha256").update(`ekono-empresa:${codigo}`).digest("hex");

export type EmpresaSesion = { id: string; razonSocial: string; cuit: string };

export async function empresaPorCodigo(codigo: string): Promise<EmpresaSesion | null> {
  const c = normalizarCodigo(codigo);
  if (c.length !== LARGO) return null;
  const { data } = await supabaseAdmin()
    .from("empresas")
    .select("id, razon_social, cuit")
    .eq("acceso_hash", hashAccesoEmpresa(c))
    .eq("activa", true)
    .maybeSingle();
  return data ? { id: data.id, razonSocial: data.razon_social, cuit: String(data.cuit).trim() } : null;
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
