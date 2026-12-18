"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { type Linea, importeDe, totalDe } from "@/lib/cuenta";
import { pesos, waCliente } from "@/lib/panel";
import { armarResumen, borrarResumen, corregirResumen, guardarResumen } from "../../../actions";

const celda = "w-full rounded-md border border-borde px-2 py-1.5 text-sm outline-none focus:border-verde";

/** Editar las líneas del borrador, guardarlo y emitirlo (pasa al portal de la empresa). */
export default function Editor({
  id,
  empresaId,
  periodo,
  inicial,
  emitido,
  whatsapp,
  mensaje,
}: {
  id: string;
  empresaId: string;
  periodo: string;
  inicial: Linea[];
  emitido: boolean;
  whatsapp: string | null;
  mensaje: string;
}) {
  const router = useRouter();
  const [lineas, setLineas] = useState<Linea[]>(inicial);
  const [error, setError] = useState("");
  const [aviso, setAviso] = useState("");
  const [pendiente, empezar] = useTransition();
  const cambio = JSON.stringify(lineas) !== JSON.stringify(inicial);

  const set = (i: number, k: keyof Linea, v: string) =>
    setLineas((ls) =>
      ls.map((l, j) => {
        if (j !== i) return l;
        const n = { ...l, [k]: k === "cantidad" ? Number(v.replace(/[^\d.]/g, "")) || 0 : k === "precio" ? (v.replace(/\D/g, "") === "" ? null : Number(v.replace(/\D/g, ""))) : v };
        return { ...n, importe: importeDe(n) };
      }),
    );

  const correr = (f: () => Promise<{ ok: boolean; error?: string }>, ok = "") =>
    empezar(async () => {
      setError("");
      setAviso("");
      const r = await f();
      if (!r.ok) return setError(r.error ?? "No se pudo.");
      setAviso(ok);
      router.refresh();
    });

  if (emitido)
    return (
      <div className="flex flex-wrap items-center gap-3 print:hidden">
        {whatsapp && (
          <a href={`https://wa.me/${waCliente(whatsapp)}?text=${encodeURIComponent(mensaje)}`} target="_blank" rel="noreferrer" className="rounded-xl bg-verde px-4 py-2.5 font-bold text-white">
            Avisarle por WhatsApp
          </a>
        )}
        <button
          type="button"
          disabled={pendiente}
          onClick={() => confirm("El resumen deja de verse en el portal hasta que lo vuelvas a emitir. ¿Corregirlo?") && correr(() => corregirResumen(id))}
          className="rounded-xl border-2 border-borde px-4 py-2 font-semibold text-suave"
        >
          Corregir
        </button>
        {error && <p role="alert" className="text-sm font-semibold text-red-700">{error}</p>}
      </div>
    );

  return (
    <div className="space-y-3 rounded-2xl border border-borde bg-white p-4 print:hidden">
      <p className="text-sm text-suave">
        Borrador: la empresa todavía no lo ve. Revisá las líneas, corregí lo que haga falta y tocá <strong>Emitir</strong>.
      </p>
      <div className="space-y-3">
        {lineas.map((l, i) => (
          <div key={i} className="grid grid-cols-2 gap-2 rounded-xl bg-fondo p-2 sm:grid-cols-[1.2fr_1.6fr_.5fr_1.2fr_.9fr_auto]">
            <input className={celda} value={l.domicilio} onChange={(e) => set(i, "domicilio", e.target.value)} placeholder="Domicilio" aria-label="Domicilio" />
            <input className={celda} value={l.concepto} onChange={(e) => set(i, "concepto", e.target.value)} placeholder="Concepto" aria-label="Concepto" />
            <input className={`${celda} text-right`} inputMode="decimal" value={l.cantidad || ""} onChange={(e) => set(i, "cantidad", e.target.value)} placeholder="Cant." aria-label="Cantidad" />
            <input className={celda} value={l.fechas} onChange={(e) => set(i, "fechas", e.target.value)} placeholder="Fecha(s)" aria-label="Fechas" />
            <input
              className={`${celda} text-right ${l.precio == null ? "border-amber-400 bg-amber-50" : ""}`}
              inputMode="numeric"
              value={l.precio ?? ""}
              onChange={(e) => set(i, "precio", e.target.value)}
              placeholder="Precio $"
              aria-label="Precio unitario"
            />
            <div className="flex items-center justify-between gap-2">
              <strong className="text-sm whitespace-nowrap">{pesos(l.importe)}</strong>
              <button type="button" aria-label="Quitar línea" onClick={() => setLineas((ls) => ls.filter((_, j) => j !== i))} className="px-1 text-suave hover:text-red-700">✕</button>
            </div>
          </div>
        ))}
        {lineas.length === 0 && <p className="text-sm text-suave">No hubo entregas ni renovaciones este mes. Podés agregar líneas a mano.</p>}
      </div>
      <button
        type="button"
        onClick={() => setLineas((ls) => [...ls, { domicilio: ls.at(-1)?.domicilio ?? "", concepto: "", cantidad: 1, fechas: "", precio: null, importe: null }])}
        className="text-sm font-semibold text-verde"
      >
        + Agregar línea
      </button>
      <div className="flex items-center justify-between rounded-xl bg-aviso px-4 py-2">
        <span className="font-bold">Total</span>
        <strong className="font-display text-lg">{pesos(totalDe(lineas))}</strong>
      </div>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={pendiente}
          onClick={() => confirm("Va a quedar en el portal de la empresa. ¿Emitir?") && correr(() => guardarResumen(id, lineas, true), "Resumen emitido.")}
          className="rounded-xl bg-verde px-4 py-2.5 font-bold text-white disabled:opacity-50"
        >
          Emitir
        </button>
        {cambio && (
          <button type="button" disabled={pendiente} onClick={() => correr(() => guardarResumen(id, lineas, false), "Borrador guardado.")} className="rounded-xl border-2 border-verde px-4 py-2 font-semibold text-verde">
            Guardar borrador
          </button>
        )}
        <button
          type="button"
          disabled={pendiente}
          onClick={() => confirm("Se vuelve a armar con los pedidos y se pierden los cambios a mano. ¿Seguro?") && correr(() => armarResumen(empresaId, periodo), "Armado de nuevo.")}
          className="rounded-xl px-3 py-2 text-sm font-semibold text-suave"
        >
          Volver a armar
        </button>
        <button
          type="button"
          disabled={pendiente}
          onClick={() =>
            confirm("¿Borrar este borrador?") &&
            empezar(async () => {
              const r = await borrarResumen(id);
              if (!r.ok) return setError(r.error);
              router.push(`/panel/empresas/${empresaId}`);
            })
          }
          className="rounded-xl px-3 py-2 text-sm font-semibold text-suave"
        >
          Borrar
        </button>
      </div>
      {aviso && <p className="text-sm text-verde">{aviso}</p>}
      {error && <p role="alert" className="text-sm font-semibold text-red-700">{error}</p>}
    </div>
  );
}
