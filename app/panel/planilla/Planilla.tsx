"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import Imprimir from "@/components/Imprimir";
import { type FilaPlanilla, leerMensaje, MOVIMIENTO, type Movimiento, numeroVolquete } from "@/lib/volquetes";
import { agregarRenglones, borrarRenglon, corregirRenglon } from "./actions";

export type Renglon = FilaPlanilla & { id: string; pedidoId: string | null; cliente: string | null };

const caja = "rounded-2xl border border-borde bg-white";
const campo = "w-full rounded-lg border border-borde bg-white px-3 py-2.5";
const verde = "rounded-xl bg-verde px-4 py-3 font-bold text-white disabled:opacity-50";
const textoNumero = (f: { numero: string | null; sinNumero: boolean }) => f.numero ?? (f.sinNumero ? "S/N" : "Falta");
const falta = (f: { numero: string | null; sinNumero: boolean }) => !f.numero && !f.sinNumero;

export default function Planilla({ fecha, renglones }: { fecha: string; renglones: Renglon[] }) {
  const [editando, setEditando] = useState<string | null>(null);
  const [agregar, setAgregar] = useState<"" | "mensaje" | "mano">("");
  const faltan = renglones.filter(falta).length;

  return (
    <div className="space-y-4">
      {faltan > 0 && (
        <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-950 print:hidden">
          {faltan === 1 ? "Falta el número en 1 renglón." : `Falta el número en ${faltan} renglones.`} Tocalo para completarlo.
        </p>
      )}

      <section className={`${caja} overflow-hidden print:rounded-none print:border-0`}>
        {!renglones.length ? (
          <p className="px-4 py-8 text-center text-suave">Todavía no hay volquetes cargados este día.</p>
        ) : (
          <table className="w-full text-left text-sm sm:text-base">
            <thead>
              <tr className="border-b border-borde text-xs uppercase tracking-wide text-suave print:border-black print:text-black">
                <th className="px-3 py-2 sm:px-4">Nº</th>
                <th className="w-full px-3 py-2 sm:px-4">Domicilio</th>
                <th className="px-3 py-2 sm:px-4">Movimiento</th>
                <th className="print:hidden"><span className="sr-only">Corregir</span></th>
              </tr>
            </thead>
            <tbody>
              {renglones.map((r) =>
                editando === r.id ? (
                  <tr key={r.id} className="border-b border-borde last:border-0">
                    <td colSpan={4} className="bg-fondo p-3 sm:p-4">
                      <Editar r={r} onListo={() => setEditando(null)} />
                    </td>
                  </tr>
                ) : (
                  <tr key={r.id} className="border-b border-borde align-top last:border-0 print:border-gray-400">
                    <td className={`whitespace-nowrap px-3 py-3 font-display font-extrabold tabular-nums sm:px-4 print:py-1.5 ${falta(r) ? "text-red-700" : ""}`}>{textoNumero(r)}</td>
                    <td className="px-3 py-3 sm:px-4 print:py-1.5">
                      <span className="font-semibold">{r.domicilio}</span>
                      {(r.cliente || r.chofer) && <span className="block text-xs text-suave print:hidden">{[r.cliente, r.chofer].filter(Boolean).join(" · ")}</span>}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 sm:px-4 print:py-1.5">{r.movimiento ? MOVIMIENTO[r.movimiento] : "—"}</td>
                    <td className="px-1 py-1.5 print:hidden">
                      <button type="button" onClick={() => setEditando(r.id)} className="rounded-lg px-2 py-2 text-sm font-semibold text-verde" aria-label={`Corregir ${r.domicilio}`}>
                        {falta(r) ? "Completar" : "Corregir"}
                      </button>
                    </td>
                  </tr>
                ),
              )}
            </tbody>
          </table>
        )}
      </section>

      <div className="grid gap-3 sm:grid-cols-3 print:hidden">
        <button type="button" onClick={() => setAgregar(agregar === "mensaje" ? "" : "mensaje")} aria-expanded={agregar === "mensaje"} className={`${verde} w-full`}>
          Pegar mensaje de WhatsApp
        </button>
        <button type="button" onClick={() => setAgregar(agregar === "mano" ? "" : "mano")} aria-expanded={agregar === "mano"} className="w-full rounded-xl border border-borde bg-white px-4 py-3 font-semibold">
          Agregar uno a mano
        </button>
        {renglones.length > 0 && <Imprimir />}
      </div>

      {agregar === "mensaje" && <PegarMensaje fecha={fecha} cargados={renglones} onListo={() => setAgregar("")} />}
      {agregar === "mano" && <AMano fecha={fecha} />}
    </div>
  );
}

type Valores = { numero: string; sinNumero: boolean; domicilio: string; movimiento: string };

function Campos({ v, onCambio }: { v: Valores; onCambio: (v: Valores) => void }) {
  return (
    <div className="grid gap-2 sm:grid-cols-[8rem_1fr_9rem]">
      <div>
        <input value={v.numero} disabled={v.sinNumero} inputMode="numeric" maxLength={4} onChange={(e) => onCambio({ ...v, numero: e.target.value.replace(/\D/g, "") })} placeholder="Número" aria-label="Número del volquete" className={`${campo} disabled:bg-sel`} />
        <label className="mt-1 flex items-center gap-2 text-sm text-suave">
          <input type="checkbox" checked={v.sinNumero} onChange={(e) => onCambio({ ...v, sinNumero: e.target.checked, numero: "" })} /> Sin número
        </label>
      </div>
      <input value={v.domicilio} maxLength={200} onChange={(e) => onCambio({ ...v, domicilio: e.target.value })} placeholder="Domicilio" aria-label="Domicilio" className={`${campo} self-start`} />
      <select value={v.movimiento} onChange={(e) => onCambio({ ...v, movimiento: e.target.value })} aria-label="Movimiento" className={`${campo} self-start`}>
        <option value="">Sin aclarar</option>
        {Object.entries(MOVIMIENTO).map(([id, t]) => <option key={id} value={id}>{t}</option>)}
      </select>
    </div>
  );
}

function Editar({ r, onListo }: { r: Renglon; onListo: () => void }) {
  const [v, setV] = useState<Valores>({ numero: r.numero ?? "", sinNumero: r.sinNumero, domicilio: r.domicilio, movimiento: r.movimiento ?? "" });
  const [borrar, setBorrar] = useState(false);
  const [error, setError] = useState("");
  const [pendiente, empezar] = useTransition();
  const correr = (f: () => Promise<{ ok: boolean; error?: string }>) =>
    empezar(async () => {
      setError("");
      const res = await f().catch(() => ({ ok: false, error: "No se pudo guardar. Probá de nuevo." }));
      if (res.ok) onListo();
      else setError(res.error ?? "No se pudo guardar.");
    });
  return (
    <div className="space-y-3">
      <Campos v={v} onCambio={setV} />
      {error && <p role="alert" className="text-sm font-semibold text-red-700">{error}</p>}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm font-semibold">
        <button type="button" disabled={pendiente} onClick={() => correr(() => corregirRenglon(r.id, v))} className={verde}>Guardar</button>
        <button type="button" onClick={onListo} className="py-2 text-suave">Volver</button>
        <button type="button" disabled={pendiente} onClick={() => (borrar ? correr(() => borrarRenglon(r.id)) : setBorrar(true))} className="ml-auto py-2 text-red-700">
          {borrar ? "¿Seguro? Borrar" : "Borrar renglón"}
        </button>
      </div>
      {r.pedidoId && <Link href={`/panel/${r.pedidoId}`} className="text-sm font-semibold text-verde">Ver pedido →</Link>}
    </div>
  );
}

const VACIO: Valores = { numero: "", sinNumero: false, domicilio: "", movimiento: "deja" };

function AMano({ fecha }: { fecha: string }) {
  const [v, setV] = useState(VACIO);
  const [error, setError] = useState("");
  const [pendiente, empezar] = useTransition();
  return (
    <section className={`${caja} space-y-3 p-4 print:hidden`}>
      <Campos v={v} onCambio={setV} />
      {error && <p role="alert" className="text-sm font-semibold text-red-700">{error}</p>}
      <button
        type="button"
        disabled={pendiente || !v.domicilio.trim() || (!v.sinNumero && !numeroVolquete(v.numero))}
        onClick={() =>
          empezar(async () => {
            setError("");
            const r = await agregarRenglones(fecha, [{ ...v, movimiento: (v.movimiento || null) as Movimiento | null, chofer: null }]).catch(() => null);
            if (r?.ok) setV(VACIO);
            else setError(r?.error ?? "No se pudo guardar. Probá de nuevo.");
          })
        }
        className={verde}
      >
        Agregar
      </button>
    </section>
  );
}

function PegarMensaje({ fecha, cargados, onListo }: { fecha: string; cargados: Renglon[]; onListo: () => void }) {
  const [texto, setTexto] = useState("");
  // Lo que ya está cargado con ese número arranca afuera, pero se puede poner: salió y volvió el mismo día.
  const [cambiadas, setCambiadas] = useState<number[]>([]);
  const [error, setError] = useState("");
  const [pendiente, empezar] = useTransition();
  const leidas = leerMensaje(texto);
  const yaEsta = (f: FilaPlanilla) => !!f.numero && cargados.some((c) => c.numero === f.numero);
  const afuera = (f: FilaPlanilla, i: number) => yaEsta(f) !== cambiadas.includes(i);
  const elegidas = leidas.filter((f, i) => !afuera(f, i));

  return (
    <section className={`${caja} space-y-3 p-4 print:hidden`}>
      <label className="block font-semibold" htmlFor="mensaje">Pegá el mensaje del chofer tal cual</label>
      <textarea
        id="mensaje"
        rows={6}
        value={texto}
        onChange={(e) => {
          setTexto(e.target.value);
          setCambiadas([]);
        }}
        placeholder={"Belgrano 1057(011)\nBoero centro (063/004)"}
        className={campo}
      />
      {leidas.length > 0 && (
        <ul className="divide-y divide-borde rounded-xl border border-borde">
          {leidas.map((f, i) => {
            const fuera = afuera(f, i);
            return (
              <li key={i} className={`flex items-center gap-3 px-3 py-2 ${fuera ? "opacity-50" : ""}`}>
                <span className={`w-12 shrink-0 font-display font-extrabold ${falta(f) ? "text-red-700" : ""}`}>{textoNumero(f)}</span>
                <span className="min-w-0 flex-1">
                  {f.domicilio}
                  {f.movimiento && <span className="text-suave"> · {MOVIMIENTO[f.movimiento]}</span>}
                </span>
                {yaEsta(f) && <span className="shrink-0 text-sm font-semibold">Ya está</span>}
                <button type="button" onClick={() => setCambiadas((s) => (s.includes(i) ? s.filter((x) => x !== i) : [...s, i]))} className="shrink-0 py-1 text-sm font-semibold text-verde">
                  {fuera ? "Poner" : "Sacar"}
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {error && <p role="alert" className="text-sm font-semibold text-red-700">{error}</p>}
      <button
        type="button"
        disabled={pendiente || !elegidas.length}
        onClick={() =>
          empezar(async () => {
            setError("");
            const r = await agregarRenglones(fecha, elegidas).catch(() => null);
            if (r?.ok) onListo();
            else setError(r?.error ?? "No se pudo guardar. Probá de nuevo.");
          })
        }
        className={verde}
      >
        {elegidas.length ? `Agregar ${elegidas.length} a la planilla` : "Agregar a la planilla"}
      </button>
    </section>
  );
}
