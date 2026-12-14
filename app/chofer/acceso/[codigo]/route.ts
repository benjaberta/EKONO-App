import { NextResponse, type NextRequest } from "next/server";
import { COOKIE_CHOFER, choferPorCodigo, normalizarCodigo, opcionesCookie } from "@/lib/chofer";

// Enlace personal que la oficina le manda al chofer: deja la sesión abierta en ese celular.
export async function GET(req: NextRequest, ctx: RouteContext<"/chofer/acceso/[codigo]">) {
  const { codigo } = await ctx.params;
  const ch = await choferPorCodigo(codigo);
  if (!ch) return NextResponse.redirect(new URL("/chofer/ingresar?error=1", req.url));
  const res = NextResponse.redirect(new URL("/chofer", req.url));
  res.cookies.set(COOKIE_CHOFER, normalizarCodigo(codigo), opcionesCookie());
  return res;
}
