"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { normalizarCodigo } from "@/lib/chofer";
import { COOKIE_EMPRESA, empresaPorCodigo, opcionesCookieEmpresa } from "@/lib/portal";

export async function ingresarEmpresa(_: { error: string }, datos: FormData) {
  const codigo = normalizarCodigo(String(datos.get("codigo") ?? ""));
  const e = await empresaPorCodigo(codigo);
  if (!e) return { error: "Código incorrecto. Revisalo o pedile uno nuevo a EKONO." };
  (await cookies()).set(COOKIE_EMPRESA, codigo, opcionesCookieEmpresa());
  redirect("/empresa");
}

export async function salirEmpresa() {
  (await cookies()).delete({ name: COOKIE_EMPRESA, path: "/empresa" });
  redirect("/empresa/ingresar");
}
