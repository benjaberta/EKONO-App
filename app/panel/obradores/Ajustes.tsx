"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { guardarInventario, moverPrevios } from "./actions";

export function AjustePrevios({ previos }: { previos: number }) {
  const router = useRouter();
  const [pendiente, empezar] = useTransition();
  const [error, setError] = useState("");
  const mover = (d: 1 | -1) =>
    empezar(async () => {
      setError("");
      const r = await moverPrevios(d);
      if (!r.ok) setError(r.error);
      router.refresh();
    });
  return (
    <div className="mt-3">
      <div className="grid grid-cols-2 gap-2 sm:flex">
        <button type="button" disabled={pendiente || previos <= 0} onClick={() => mover(-1)} className="whitespace-nowrap rounded-xl bg-verde px-3 py-3 font-bold text-white disabled:opacity-50 sm:flex-none">
          ↩ Volvió uno
        </button>
        <button type="button" disabled={pendiente} onClick={() => mover(1)} className="whitespace-nowrap rounded-xl border-2 border-borde px-3 py-3 font-semibold text-suave disabled:opacity-50">
          + Salió uno
        </button>
      </div>
      {error && <p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}
    </div>
  );
}

export function EditarInventario({ total, previos }: { total: number; previos: number }) {
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const [t, setT] = useState(String(total));
  const [p, setP] = useState(String(previos));
  const [error, setError] = useState("");
  const [pendiente, empezar] = useTransition();
  if (!abierto)
    return (
      <button type="button" onClick={() => setAbierto(true)} className="mt-4 text-sm font-semibold text-verde">
        Corregir los números
      </button>
    );
  const input = "w-24 rounded-lg border border-borde px-3 py-2 text-right";
  return (
    <form
      className="mt-4 space-y-3 rounded-xl bg-fondo p-3"
      onSubmit={(e) => {
        e.preventDefault();
        empezar(async () => {
          setError("");
          const r = await guardarInventario(Number(t), Number(p));
          if (!r.ok) return setError(r.error);
          setAbierto(false);
          router.refresh();
        });
      }}
    >
      <label className="flex items-center justify-between gap-3 text-sm">
        <span>Obradores que tiene EKONO (grandes + chicos)</span>
        <input inputMode="numeric" value={t} onChange={(e) => setT(e.target.value.replace(/\D/g, ""))} className={input} />
      </label>
      <label className="flex items-center justify-between gap-3 text-sm">
        <span>En obra desde antes de la app</span>
        <input inputMode="numeric" value={p} onChange={(e) => setP(e.target.value.replace(/\D/g, ""))} className={input} />
      </label>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      <div className="flex gap-2">
        <button disabled={pendiente} className="rounded-lg bg-verde px-4 py-2 text-sm font-bold text-white disabled:opacity-50">Guardar</button>
        <button type="button" onClick={() => setAbierto(false)} className="rounded-lg px-4 py-2 text-sm font-semibold text-suave">Cancelar</button>
      </div>
    </form>
  );
}
