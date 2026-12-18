import { NextResponse, type NextRequest } from "next/server";
import { normalizarCodigo } from "@/lib/chofer";
import { COOKIE_EMPRESA, empresaPorCodigo, opcionesCookieEmpresa } from "@/lib/portal";

// Enlace personal que la oficina le manda a la empresa: deja la sesión abierta en ese dispositivo.
export async function GET(req: NextRequest, ctx: RouteContext<"/empresa/acceso/[codigo]">) {
  const { codigo } = await ctx.params;
  const e = await empresaPorCodigo(codigo);
  if (!e) return NextResponse.redirect(new URL("/empresa/ingresar?error=1", req.url));
  const res = NextResponse.redirect(new URL("/empresa", req.url));
  res.cookies.set(COOKIE_EMPRESA, normalizarCodigo(codigo), opcionesCookieEmpresa());
  return res;
}
