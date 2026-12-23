"use client";

import { useState, useTransition } from "react";
import { ITEMS_TARIFA } from "@/lib/cuenta";
import { pesos } from "@/lib/panel";
import { guardarPrecios } from "./actions";

const conPuntos = (s: string) => {
  const d = s.replace(/\D/g, "").slice(0, 9);
  return d ? new Intl.NumberFormat("es-AR").format(Number(d)) : "";
};
const numero = (s: string) => Number(s.replace(/\D/g, "")) || 0;

export default function FormPrecios({ actuales }: { actuales: Record<string, number> }) {
  const [p, setP] = useState<Record<string, string>>(() =>
    Object.fromEntries(ITEMS_TARIFA.map((t) => [t.item, conPuntos(String(actuales[t.item] ?? ""))])),
  );
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");
  const [pendiente, empezar] = useTransition();
  const cambios = ITEMS_TARIFA.filter((t) => numero(p[t.item]) !== (actuales[t.item] ?? 0));
  const sueltos = numero(p.obrador) + numero(p.bano);
  const combo = numero(p.combo_obrador_bano);
  const comboCaro = combo > 0 && numero(p.obrador) > 0 && numero(p.bano) > 0 && combo >= sueltos;
  // Cambió el obrador o el baño y el combo quedó como estaba: se avisa y se ofrece el mismo descuento de hoy.
  const cambio = (item: string) => cambios.some((t) => t.item === item);
  const olvidoCombo = (cambio("obrador") || cambio("bano")) && !cambio("combo_obrador_bano") && combo > 0 && numero(p.obrador) > 0 && numero(p.bano) > 0;
  const descuento = (actuales.obrador ?? 0) + (actuales.bano ?? 0) - (actuales.combo_obrador_bano ?? 0);
  const sugerido = descuento > 0 && sueltos - descuento > 0 && sueltos - descuento !== combo ? sueltos - descuento : null;

  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (!cambios.length) return;
        const lista = cambios.map((t) => `${t.titulo}: ${pesos(actuales[t.item])} → ${pesos(numero(p[t.item]))}`).join("\n");
        const aviso = olvidoCombo ? `\n\nOJO: el combo obrador + baño no cambió, sigue en ${pesos(combo)}.` : "";
        if (!confirm(`${lista}${aviso}\n\nLos clientes lo ven enseguida en la web. ¿Guardar?`)) return;
        empezar(async () => {
          setError("");
          setMsg("");
          const r = await guardarPrecios(p);
          if (r.ok) setMsg("Precios guardados. Ya se ven en la web.");
          else setError(r.error);
        });
      }}
    >
      {ITEMS_TARIFA.map((t) => {
        const cambiado = cambios.includes(t);
        return (
          <label key={t.item} className="flex items-center justify-between gap-3">
            <span>
              <span className="block font-semibold">{t.titulo}</span>
              {cambiado && <span className="block text-xs text-suave">Ahora: {pesos(actuales[t.item])}</span>}
            </span>
            <span className="flex shrink-0 items-center gap-1.5 text-lg">
              $
              <input
                inputMode="numeric"
                autoComplete="off"
                value={p[t.item]}
                disabled={pendiente}
                onChange={(e) => {
                  setMsg("");
                  setP((x) => ({ ...x, [t.item]: conPuntos(e.target.value) }));
                }}
                className={`w-32 rounded-lg border px-3 py-2 text-right font-semibold outline-none focus:border-verde ${olvidoCombo && t.item === "combo_obrador_bano" ? "border-amber-400 bg-amber-50" : cambiado ? "border-verde bg-sel" : "border-borde"}`}
              />
            </span>
          </label>
        );
      })}
      {(olvidoCombo || comboCaro) && (
        <div role="status" className="rounded-xl border-2 border-amber-400 bg-amber-50 px-4 py-3 text-sm text-amber-950">
          <p className="text-base font-bold">⚠️ {olvidoCombo ? "Revisá también el combo" : "Ojo con el combo"}</p>
          <p className="mt-1">
            Obrador + baño por separado suman {pesos(sueltos)} y el combo {olvidoCombo ? "sigue" : "queda"} en {pesos(combo)}.{" "}
            {comboCaro ? "Así no hay descuento y la web deja de ofrecerlo." : `Es un descuento de ${pesos(sueltos - combo)}${descuento > 0 ? ` (hoy es de ${pesos(descuento)})` : ""}.`}
          </p>
          {sugerido != null && (
            <button
              type="button"
              disabled={pendiente}
              onClick={() => setP((x) => ({ ...x, combo_obrador_bano: conPuntos(String(sugerido)) }))}
              className="mt-3 rounded-lg bg-amber-400 px-4 py-2.5 font-bold text-amber-950 disabled:opacity-50"
            >
              Poner el combo a {pesos(sugerido)}
            </button>
          )}
          {sugerido != null && <p className="mt-1.5 text-xs">Mantiene el descuento de hoy: {pesos(descuento)}.</p>}
        </div>
      )}
      {cambios.length > 0 && (
        <button disabled={pendiente} className="w-full rounded-xl bg-verde px-4 py-3 font-bold text-white disabled:opacity-50 sm:w-auto">
          {pendiente ? "Guardando…" : "Guardar precios"}
        </button>
      )}
      {msg && <p role="status" className="text-sm font-semibold text-verde">{msg}</p>}
      {error && <p role="alert" className="text-sm font-semibold text-red-700">{error}</p>}
    </form>
  );
}
