// Cómo se nombra un pedido: por el servicio y de quién es ("Retiro de Gómez"), no por su código.

/** La empresa, o el apellido (la última palabra del nombre). */
export function deQuien(nombre: string, razonSocial?: string | null) {
  if (razonSocial?.trim()) return razonSocial.trim();
  const palabras = nombre.replace(/\(.*?\)/g, " ").trim().split(/\s+/);
  return palabras[palabras.length - 1] || nombre.trim();
}
