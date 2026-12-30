"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import ElegirDia from "@/components/ElegirDia";
import { irAlQueFalta } from "@/components/Formulario";
import { pedirRecambio } from "@/app/pedido/recambio";

/** Recambio desde el portal: tocar "Pedir recambio", elegir el día y listo. Va a la misma dirección. */
export default function RecambioRapido({ codigo, volquetes, direccion, wapp }: { codigo: string; volquetes: number; direccion: string; wapp: string }) {
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const [cantidad, setCantidad] = useState(volquetes);
  const [fecha, setFecha] = useState("");
  const [errorDia, setErrorDia] = useState("");
  const [hecho, setHecho] = useState("");
  const [error, setError] = useState("");
  const [enviando, startTransition] = useTransition();

  const pedir = () => {
    if (!fecha) {
      setErrorDia("Elegí el día.");
      return irAlQueFalta();
    }
    setError("");
    startTransition(async () => {
      const r = await pedirRecambio(codigo, { tipo: "recambio", cantidad, loAntesPosible: false, fecha, comentario: "" });
      if (!r.ok) return setError(r.error);
      setHecho(r.codigo);
      router.refresh();
    });
  };

  const btn = "rounded-xl px-4 py-3 text-center font-display text-sm font-extrabold uppercase tracking-wide disabled:opacity-50";

  if (hecho)
    return (
      <Link role="status" href={`/pedido/${hecho}`} className="block rounded-xl bg-sel px-4 py-3 text-sm font-semibold text-verde">
        ✓ Recambio pedido · ver cómo va ›
      </Link>
    );

  if (!abierto)
    return (
      <button type="button" onClick={() => setAbierto(true)} aria-label={`Pedir recambio en ${direccion}`} className={`${btn} w-full bg-verde text-white`}>
        Pedir recambio
      </button>
    );

  return (
    <div className="space-y-3 rounded-xl border-2 border-verde bg-aviso p-3">
      <p>
        ¿Qué día hacemos el recambio en <strong>{direccion}</strong>?
      </p>
      {volquetes > 1 && (
        <div className="flex flex-wrap items-center gap-2" role="radiogroup" aria-label="Cuántos volquetes">
          <span className="text-sm font-semibold">Volquetes:</span>
          {Array.from({ length: volquetes }, (_, i) => i + 1).map((n) => (
            <button key={n} type="button" role="radio" aria-checked={cantidad === n} onClick={() => setCantidad(n)}
              className={`h-11 min-w-11 rounded-xl border px-3 font-semibold ${cantidad === n ? "border-verde bg-sel ring-1 ring-verde" : "border-borde bg-white"}`}>
              {n === volquetes ? `${n} (todos)` : n}
            </button>
          ))}
        </div>
      )}
      <ElegirDia fecha={fecha} etiqueta="Día del recambio" error={errorDia} wapp={wapp} onChange={(v) => { setFecha(v); setErrorDia(""); }} />
      {error && <p role="alert" className="text-sm font-semibold text-error">{error}</p>}
      <div className="grid grid-cols-[auto_1fr] gap-2">
        <button type="button" disabled={enviando} onClick={() => setAbierto(false)} className="rounded-xl border border-borde bg-white px-4 font-semibold">Cancelar</button>
        <button type="button" disabled={enviando} onClick={pedir} className={`${btn} bg-verde text-white`}>{enviando ? "Enviando…" : "Pedir recambio"}</button>
      </div>
      <Link href={`/pedido/${codigo}#retiro`} className="block text-center text-sm font-semibold text-verde">Solo quiero que lo retiren (sin cargo) ›</Link>
    </div>
  );
}
