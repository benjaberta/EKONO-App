import "server-only";
import { createHmac, createHash, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";

export const COOKIE = "ekono_panel";
const DURACION_S = 60 * 60 * 24 * 7; // 7 días

/**
 * Clave para firmar la sesión. Se deriva del usuario + contraseña del panel y de la
 * clave secreta de Supabase: si se cambia la contraseña, todas las sesiones caen.
 */
function clave() {
  const u = process.env.PANEL_USER, p = process.env.PANEL_PASSWORD, s = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!u || !p || !s) return null;
  return createHash("sha256").update(`${u}\n${p}\n${s}`).digest();
}

const firmar = (dato: string, k: Buffer) => createHmac("sha256", k).update(dato).digest("base64url");

function iguales(a: string, b: string) {
  const ha = createHash("sha256").update(a).digest();
  const hb = createHash("sha256").update(b).digest();
  return timingSafeEqual(ha, hb);
}

function coinciden(usuario: string, password: string, u: string | undefined, p: string | undefined) {
  if (!u || !p) return false;
  // Comparar ambas siempre (sin cortocircuito) para no filtrar información por tiempos.
  const okU = iguales(usuario, u);
  const okP = iguales(password, p);
  return okU && okP;
}

export function credencialesValidas(usuario: string, password: string) {
  if (coinciden(usuario, password, process.env.PANEL_USER, process.env.PANEL_PASSWORD)) return true;
  // Usuario de prueba (PANEL_PRUEBA_USER / PANEL_PRUEBA_PASSWORD en .env.local): solo sirve con
  // `next dev` en la compu de desarrollo. En la app publicada NODE_ENV es "production" y se ignora.
  return (
    process.env.NODE_ENV === "development" &&
    coinciden(usuario, password, process.env.PANEL_PRUEBA_USER, process.env.PANEL_PRUEBA_PASSWORD)
  );
}

export async function abrirSesion() {
  const k = clave();
  if (!k) throw new Error("Faltan PANEL_USER / PANEL_PASSWORD");
  const vence = String(Math.floor(Date.now() / 1000) + DURACION_S);
  (await cookies()).set(COOKIE, `${vence}.${firmar(vence, k)}`, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/panel",
    maxAge: DURACION_S,
  });
}

export async function cerrarSesion() {
  (await cookies()).delete({ name: COOKIE, path: "/panel" });
}

export async function haySesion() {
  const k = clave();
  const valor = (await cookies()).get(COOKIE)?.value;
  if (!k || !valor) return false;
  const [vence, firma] = valor.split(".");
  // La hora se lee en cada pedido, nunca en una versión pre-armada de la página.
  await connection();
  if (!vence || !firma || Number(vence) < Date.now() / 1000) return false;
  return iguales(firma, firmar(vence, k));
}

/** Usar al principio de cada página y acción del panel. */
export async function exigirSesion() {
  if (!(await haySesion())) redirect("/panel/ingresar");
}
