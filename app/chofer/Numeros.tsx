"use client";

import { SIN_NUMERO } from "@/lib/volquetes";

/** El número pintado de cada volquete, o "Sin número". Va a la planilla de la municipalidad. */
export default function Numeros({ titulo, valores, conocidos = [], onCambio }: { titulo: string; valores: string[]; conocidos?: string[]; onCambio: (v: string[]) => void }) {
  if (!valores.length) return null;
  const cambiar = (i: number, x: string) => onCambio(valores.map((v, j) => (j === i ? x : v)));
  return (
    <div className="space-y-2">
      <p className="font-bold">{titulo}</p>
      {conocidos.length > 0 && conocidos.length !== valores.length && <p className="text-sm text-suave">Ahí están: {conocidos.join(", ")}</p>}
      {valores.map((v, i) => {
        const sin = v === SIN_NUMERO;
        return (
          <div key={i} className="flex gap-2">
            <input
              inputMode="numeric"
              autoComplete="off"
              maxLength={4}
              value={sin ? "" : v}
              disabled={sin}
              onChange={(e) => cambiar(i, e.target.value.replace(/\D/g, ""))}
              placeholder={sin ? "Sin número" : "Ej.: 064"}
              aria-label={valores.length > 1 ? `${titulo} (${i + 1} de ${valores.length})` : titulo}
              className="min-w-0 flex-1 rounded-lg border border-borde bg-white px-3 py-3 text-lg font-bold tracking-widest placeholder:font-normal placeholder:tracking-normal disabled:bg-sel"
            />
            <button
              type="button"
              aria-pressed={sin}
              onClick={() => cambiar(i, sin ? "" : SIN_NUMERO)}
              className={`shrink-0 rounded-lg border px-3 text-sm font-bold ${sin ? "border-verde bg-verde text-white" : "border-borde bg-white text-suave"}`}
            >
              Sin número
            </button>
          </div>
        );
      })}
    </div>
  );
}
