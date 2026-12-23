// Datos de una carga de gasoil: los mismos controles para la oficina (Flota) y para la app del chofer.

/** "1.250,5" → 1250.5. Un punto con 1 o 2 cifras atrás es decimal ("120.5"): algunos teclados no traen coma. */
export const numero = (x: unknown) => {
  const t = String(x ?? "").trim();
  if (!t) return null;
  return Number(/^\d+\.\d{1,2}$/.test(t) ? t : t.replace(/\./g, "").replace(",", "."));
};

export const litrosTexto = (n: number) => `${n.toLocaleString("es-AR", { maximumFractionDigits: 1 })} L`;

type Datos = { litros: number; importe: number | null; km: number | null; estacion: string | null };

export function leerCarga(c: { litros: unknown; importe: unknown; km: unknown; estacion: unknown }): { ok: true; datos: Datos } | { ok: false; error: string } {
  const litros = numero(c.litros);
  if (litros == null || !Number.isFinite(litros) || litros <= 0 || litros > 2000) return { ok: false, error: "Revisá los litros." };
  const importe = numero(c.importe);
  if (importe != null && (!Number.isFinite(importe) || importe < 0 || importe > 100_000_000)) return { ok: false, error: "Revisá el importe." };
  const km = numero(c.km);
  if (km != null && (!Number.isInteger(km) || km < 0 || km > 9_999_999)) return { ok: false, error: "Revisá los km: van sin decimales." };
  return { ok: true, datos: { litros, importe, km, estacion: String(c.estacion ?? "").trim().slice(0, 80) || null } };
}
