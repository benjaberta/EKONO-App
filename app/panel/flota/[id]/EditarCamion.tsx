"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { guardarDatosCamion } from "../actions";

type Datos = { nombre: string; patente: string; marcaModelo: string; anio: string; notas: string };
const input = "w-full rounded-lg border border-borde bg-white px-3 py-2.5 text-base";

export default function EditarCamion({ id, datos }: { id: string; datos: Datos }) {
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const [d, setD] = useState(datos);
  const [error, setError] = useState("");
  const [pendiente, empezar] = useTransition();
  const set = (k: keyof Datos) => (e: { target: { value: string } }) => setD({ ...d, [k]: e.target.value });

  if (!abierto)
    return (
      <button type="button" onClick={() => { setD(datos); setAbierto(true); }} className="rounded-lg border border-borde bg-white px-3 py-2 text-sm font-semibold">
        ✎ Editar datos
      </button>
    );

  return (
    <form
      className="mt-4 grid w-full gap-3 rounded-2xl border border-borde bg-white p-4 sm:grid-cols-2"
      onSubmit={(e) => {
        e.preventDefault();
        empezar(async () => {
          setError("");
          const r = await guardarDatosCamion(id, d);
          if (r.ok) { setAbierto(false); router.refresh(); } else setError(r.error);
        });
      }}
    >
      <label className="text-sm font-semibold">Nombre<input className={`${input} mt-1`} value={d.nombre} onChange={set("nombre")} maxLength={60} required /></label>
      <label className="text-sm font-semibold">Patente<input className={`${input} mt-1 uppercase`} value={d.patente} onChange={set("patente")} maxLength={12} placeholder="Ej.: AB 123 CD" /></label>
      <label className="text-sm font-semibold">Marca y modelo<input className={`${input} mt-1`} value={d.marcaModelo} onChange={set("marcaModelo")} maxLength={80} placeholder="Ej.: Ford Cargo 1722" /></label>
      <label className="text-sm font-semibold">Año<input inputMode="numeric" className={`${input} mt-1`} value={d.anio} onChange={set("anio")} maxLength={4} placeholder="Ej.: 2015" /></label>
      <label className="text-sm font-semibold sm:col-span-2">Notas<textarea className={`${input} mt-1`} rows={2} value={d.notas} onChange={set("notas")} maxLength={500} placeholder="Ej.: seguro, VTV, detalles del equipo" /></label>
      {error && <p role="alert" className="text-sm font-semibold text-red-700 sm:col-span-2">{error}</p>}
      <div className="flex gap-3 sm:col-span-2">
        <button disabled={pendiente} className="rounded-xl bg-verde px-5 py-2.5 font-display text-sm font-extrabold uppercase tracking-wide text-white disabled:opacity-50">Guardar</button>
        <button type="button" onClick={() => setAbierto(false)} className="text-sm font-semibold text-suave">Cancelar</button>
      </div>
    </form>
  );
}
