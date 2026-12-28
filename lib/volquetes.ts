// Número pintado en cada volquete y planilla diaria para la municipalidad (número + domicilio).

/** Lo que carga el chofer por cada volquete: el número, o SIN_NUMERO si no tiene. */
export const SIN_NUMERO = "SN";
export type NumerosVolquete = { deja: string[]; lleva: string[] };

export type Movimiento = "deja" | "lleva" | "recambio";
export const MOVIMIENTO: Record<Movimiento, string> = { deja: "Entrega", lleva: "Retiro", recambio: "Recambio" };
export const esMovimiento = (x: unknown): x is Movimiento => typeof x === "string" && x in MOVIMIENTO;

/** "64" → "064", como está pintado. null si no es un número de volquete. */
export function numeroVolquete(texto: unknown): string | null {
  const n = String(texto ?? "").trim();
  return /^\d{1,4}$/.test(n) ? n.padStart(3, "0") : null;
}
export const numeroCargado = (x: string) => x === SIN_NUMERO || numeroVolquete(x) != null;

type Item = { servicio: string; cantidad: number };

/** Cuántos volquetes deja y cuántos se lleva el camión en cada tipo de parada. */
export function volquetesParada(tipo: string, items: Item[]) {
  const n = items.filter((i) => i.servicio === "volquete" || i.servicio === "retiro_volquete").reduce((s, i) => s + i.cantidad, 0);
  return { deja: tipo === "retiro" ? 0 : n, lleva: tipo === "nuevo" ? 0 : n };
}

export type FilaPlanilla = { numero: string | null; sinNumero: boolean; domicilio: string; movimiento: Movimiento | null; chofer: string | null };

/* ---------- Mensaje que mandan los choferes por WhatsApp ---------- */

const TITULOS: [RegExp, Movimiento][] = [
  [/^recambios?$/i, "recambio"],
  [/^retiros?$/i, "lleva"],
  [/^(entregas?|dejados?|puestos?)$/i, "deja"],
];

/**
 * Lee el mensaje tal cual lo escriben: "Belgrano 1057(011)", "Boero centro (063/004)", "Sport(Sn)",
 * "2_ Alfa", "1_ Clearpack (1 retiro)". Lo que no se entiende queda sin número, para completarlo a mano.
 */
export function leerMensaje(texto: string): FilaPlanilla[] {
  const filas: FilaPlanilla[] = [];
  let movimiento: Movimiento | null = null;
  let chofer: string | null = null;

  for (const cruda of texto.split(/\r?\n/)) {
    let linea = cruda.replace(/[\u200e\u200f\u202a-\u202e]/g, "").trim();
    // Copiado de WhatsApp: "[4:19 pm, 28/12/2026] Matias: Club cazadores"
    const cab = /^\[[^\]]*\d[^\]]*\]\s*([^:]*):\s*(.*)$/.exec(linea);
    if (cab) {
      const nombre = cab[1].replace(/^~\s*/, "").trim();
      chofer = /\p{L}{2}/u.test(nombre) ? nombre.slice(0, 80) : null;
      movimiento = null;
      linea = cab[2].trim();
    }
    if (!linea || /^(this message was deleted|se eliminó este mensaje|eliminaste este mensaje)/i.test(linea)) continue;

    const titulo = TITULOS.find(([re]) => re.test(linea.replace(/[:.*_\s]+$/g, "").replace(/^\*+/, "")));
    if (titulo) {
      movimiento = titulo[1];
      continue;
    }

    // "2_ Alfa": cantidad adelante. Solo con separador, para no confundirlo con "9 de julio".
    const cant = /^(\d{1,2})\s*[_\-).]\s*(?=\D)(.+)$/.exec(linea);
    const cantidad = cant ? Math.max(1, Number(cant[1])) : 1;
    if (cant) linea = cant[2].trim();

    let retiros = 0;
    let numeros: string[] = [];
    let sinNumero = 0;
    linea = linea.replace(/\(([^)]*)\)?/g, (todo, dentro: string) => {
      const r = /^\s*(\d{1,2})\s*retiros?\s*$/i.exec(dentro);
      if (r) {
        retiros += Number(r[1]);
        return "";
      }
      const partes = dentro.split(/[/,;y\s]+/i).filter(Boolean);
      if (partes.length && partes.every((p) => numeroVolquete(p) || /^s\.?n\.?$/i.test(p))) {
        numeros = [...numeros, ...partes.map(numeroVolquete).filter((n): n is string => n != null)];
        sinNumero += partes.filter((p) => !numeroVolquete(p)).length;
        return "";
      }
      return todo;
    });
    const domicilio = linea.replace(/(\p{L}{2,})(\d)/gu, "$1 $2").replace(/\s+/g, " ").trim().slice(0, 200);
    if (!domicilio) continue;

    const fila = (numero: string | null, sin: boolean, mov = movimiento) => filas.push({ numero, sinNumero: sin, domicilio, movimiento: mov, chofer });
    numeros.forEach((n) => fila(n, false));
    for (let i = 0; i < sinNumero; i++) fila(null, true);
    for (let i = numeros.length + sinNumero; i < Math.min(cantidad, 20); i++) fila(null, false);
    for (let i = 0; i < Math.min(retiros, 20); i++) fila(null, false, "lleva");
  }
  return filas.slice(0, 100);
}
