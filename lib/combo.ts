// Combo obrador + baño químico: pedidos juntos tienen un precio por mes menor que sueltos.

export const TITULO_COMBO = "Combo obrador + baño químico";

/**
 * Ahorro del combo (cada obrador con un baño): por mes y por par, la diferencia entre sueltos y el combo;
 * vale por los meses en que están los dos. null si falta algún precio o no hay ahorro.
 */
export function ahorroCombo(precios: { obrador: number | null; bano: number | null; combo: number | null }, mesesObrador: number, mesesBano: number, pares = 1) {
  const { obrador, bano, combo } = precios;
  if (!obrador || !bano || !combo) return null;
  const porMes = (obrador + bano - combo) * Math.max(0, pares);
  if (porMes <= 0) return null;
  const meses = Math.max(0, Math.min(mesesObrador, mesesBano));
  return { porMes, meses, total: porMes * meses };
}
