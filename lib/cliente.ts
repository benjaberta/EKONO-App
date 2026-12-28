// Cómo se nombra un pedido: por el servicio y de quién es ("Retiro de Gómez"), no por su código.

/** La empresa, o el apellido (la última palabra del nombre). */
export function deQuien(nombre: string, razonSocial?: string | null) {
  if (razonSocial?.trim()) return razonSocial.trim();
  const palabras = nombre.replace(/\(.*?\)/g, " ").trim().split(/\s+/);
  return palabras[palabras.length - 1] || nombre.trim();
}

const LETRAS: [string, string][] = [["volquete", "V"], ["obrador", "O"], ["bano", "B"], ["tierra", "T"], ["movimiento_suelo", "M"]];

/** Letras del código corto (V101, VO102, R103). El número lo pone la base. */
export const letrasPedido = (tipo: string, servicios: string[]) =>
  tipo === "retiro" ? "R" : tipo === "recambio" ? "RV" : LETRAS.filter(([s]) => servicios.some((x) => x.startsWith(s))).map(([, l]) => l).join("");
