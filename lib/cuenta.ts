// Resúmenes de cuenta de las empresas (se usa en servidor y cliente: sin "server-only").

export type Linea = {
  domicilio: string;
  concepto: string;
  cantidad: number;
  fechas: string;
  precio: number | null;
  importe: number | null;
};

export const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

export const esPeriodo = (s: string | undefined | null): s is string => !!s && /^\d{4}-(0[1-9]|1[0-2])$/.test(s);

/** "2026-12" → "diciembre 2026". */
export const nombrePeriodo = (p: string) => `${MESES[Number(p.slice(5, 7)) - 1]} ${p.slice(0, 4)}`;

export const periodoVecino = (p: string, n: number) => {
  const d = new Date(Date.UTC(Number(p.slice(0, 4)), Number(p.slice(5, 7)) - 1 + n, 1));
  return d.toISOString().slice(0, 7);
};

/** "AAAA-MM-DD" → "dd/mm/aaaa". */
export const fechaNumerica = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;

export const sumarMeses = (iso: string, meses: number) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1 + meses, d)).toISOString().slice(0, 10);
};
export const restarDia = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d - 1)).toISOString().slice(0, 10);
};

export const importeDe = (l: Pick<Linea, "cantidad" | "precio">) => (l.precio == null ? null : Math.round(l.cantidad * l.precio * 100) / 100);

export const totalDe = (lineas: Linea[]) => lineas.reduce((n, l) => n + (l.importe ?? 0), 0);

/** Limpia las líneas que vienen del formulario del panel. */
export function lineasValidas(x: unknown): Linea[] | null {
  if (!Array.isArray(x) || x.length > 200) return null;
  const txt = (v: unknown, max: number) => String(v ?? "").trim().slice(0, max);
  const out: Linea[] = [];
  for (const l of x as Record<string, unknown>[]) {
    const cantidad = Number(l.cantidad);
    const precio = l.precio === null || l.precio === "" || l.precio === undefined ? null : Number(l.precio);
    if (!Number.isFinite(cantidad) || cantidad <= 0 || cantidad > 10000) return null;
    if (precio != null && (!Number.isFinite(precio) || precio < 0 || precio > 1e10)) return null;
    const concepto = txt(l.concepto, 120);
    if (!concepto) return null;
    const linea = { domicilio: txt(l.domicilio, 120), concepto, cantidad, fechas: txt(l.fechas, 80), precio, importe: null as number | null };
    linea.importe = importeDe(linea);
    out.push(linea);
  }
  return out;
}

/** Tarifas propias que se cargan para cada empresa (precios + IVA). */
export const ITEMS_TARIFA = [
  { item: "volquete", titulo: "Volquete", unidad: "volquete" },
  { item: "obrador", titulo: "Obrador (por mes)", unidad: "mes" },
  { item: "bano", titulo: "Baño químico (por mes)", unidad: "mes" },
  { item: "combo_obrador_bano", titulo: "Combo obrador + baño (por mes)", unidad: "mes" },
] as const;
