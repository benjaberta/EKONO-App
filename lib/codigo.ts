import "server-only";
import { randomInt } from "node:crypto";

/** Código corto para que el cliente identifique su pedido, ej. EK-7KQ4MZ. */
export function codigoPublico() {
  const abc = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // sin 0/O ni 1/I
  return "EK-" + Array.from({ length: 6 }, () => abc[randomInt(abc.length)]).join("");
}
