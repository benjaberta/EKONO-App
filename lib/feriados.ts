// Feriados nacionales (Ley 27.399): sin entregas para los pedidos que hace el cliente.
// Se calculan solos para cualquier año. No incluye los "días no laborables con fines turísticos",
// que se fijan por decreto y en los que se puede trabajar. Se usa en cliente y servidor.

const iso = (d: Date) => d.toISOString().slice(0, 10);
const utc = (y: number, m: number, d: number) => new Date(Date.UTC(y, m - 1, d));
const correr = (d: Date, n: number) => new Date(d.getTime() + n * 86_400_000);

/** Domingo de Pascua (cálculo gregoriano). */
function pascua(y: number) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100;
  const d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  return utc(y, Math.floor((h + l - 7 * m + 114) / 31), ((h + l - 7 * m + 114) % 31) + 1);
}

/** Trasladables: martes y miércoles pasan al lunes anterior; jueves y viernes, al siguiente. */
function trasladar(d: Date) {
  const dia = d.getUTCDay();
  if (dia === 2 || dia === 3) return correr(d, 1 - dia);
  if (dia === 4 || dia === 5) return correr(d, 8 - dia);
  return d;
}

const porAnio = new Map<number, Map<string, string>>();

function feriadosDe(y: number) {
  const listo = porAnio.get(y);
  if (listo) return listo;
  const p = pascua(y);
  const m = new Map<string, string>([
    [iso(utc(y, 1, 1)), "Año Nuevo"],
    [iso(correr(p, -48)), "Carnaval"],
    [iso(correr(p, -47)), "Carnaval"],
    [iso(utc(y, 3, 24)), "Día de la Memoria"],
    [iso(utc(y, 4, 2)), "Día de Malvinas"],
    [iso(correr(p, -2)), "Viernes Santo"],
    [iso(utc(y, 5, 1)), "Día del Trabajador"],
    [iso(utc(y, 5, 25)), "Revolución de Mayo"],
    [iso(trasladar(utc(y, 6, 17))), "Día de Güemes"],
    [iso(utc(y, 6, 20)), "Día de la Bandera"],
    [iso(utc(y, 7, 9)), "Día de la Independencia"],
    [iso(trasladar(utc(y, 8, 17))), "Día de San Martín"],
    [iso(trasladar(utc(y, 10, 12))), "Diversidad Cultural"],
    [iso(trasladar(utc(y, 11, 20))), "Soberanía Nacional"],
    [iso(utc(y, 12, 8)), "Inmaculada Concepción"],
    [iso(utc(y, 12, 25)), "Navidad"],
  ]);
  porAnio.set(y, m);
  return m;
}

/** Nombre del feriado de una fecha yyyy-mm-dd, o null si no es feriado. */
export const feriado = (f: string): string | null => (/^\d{4}-\d{2}-\d{2}$/.test(f) ? feriadosDe(Number(f.slice(0, 4))).get(f) ?? null : null);

/** Feriados de un mes "yyyy-mm", para avisarlos en el calendario. */
export const feriadosDelMes = (mes: string) =>
  [...feriadosDe(Number(mes.slice(0, 4)))].filter(([f]) => f.startsWith(mes)).sort(([a], [b]) => a.localeCompare(b)).map(([f, nombre]) => `${Number(f.slice(8))}, ${nombre}`);
