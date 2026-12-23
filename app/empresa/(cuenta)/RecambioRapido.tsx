"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { pedirRecambio } from "@/app/pedido/recambio";

/** Recambio desde el portal: tocar "Recambio", confirmar y listo. Va para lo antes posible y a la misma dirección. */
export default function RecambioRapido({ codigo, volquetes, direccion }: { codigo: string; volquetes: number; direccion: string }) {
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const [cantidad, setCantidad] = useState(volquetes);
  const [hecho, setHecho] = useState("");
  const [error, setError] = useState("");
  const [enviando, startTransition] = useTransition();

  const pedir = () => {
    setError("");
    startTransition(async () => {
      const r = await pedirRecambio(codigo, { tipo: "recambio", cantidad, loAntesPosible: true, fecha: "", comentario: "" });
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
        ¿Pedimos el recambio en <strong>{direccion}</strong>, lo antes posible?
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
      {error && <p role="alert" className="text-sm font-semibold text-error">{error}</p>}
      <div className="grid grid-cols-[auto_1fr] gap-2">
        <button type="button" disabled={enviando} onClick={() => setAbierto(false)} className="rounded-xl border border-borde bg-white px-4 font-semibold">No</button>
        <button type="button" disabled={enviando} onClick={pedir} className={`${btn} bg-verde text-white`}>{enviando ? "Enviando…" : "Sí, pedir"}</button>
      </div>
      <Link href={`/pedido/${codigo}`} className="block text-center text-sm font-semibold text-verde">Otro día, o solo retirarlo ›</Link>
    </div>
  );
}
