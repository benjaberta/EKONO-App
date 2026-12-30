import "server-only";
import { randomInt } from "node:crypto";

/** Código del enlace del cliente, ej. EK-7KQ4MZ: al azar, para que no se adivinen los ajenos. El que se muestra es `codigo_corto` (V101). */
export function codigoPublico() {
  const abc = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // sin 0/O ni 1/I
  return "EK-" + Array.from({ length: 6 }, () => abc[randomInt(abc.length)]).join("");
}
