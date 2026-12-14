"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { fechaCorta, pesos } from "@/lib/panel";
import { borrarCarga, cargarGasoil } from "./actions";

type Opcion = { id: string; nombre: string };
export type FilaCarga = { id: string; camion: string; fecha: string; litros: number; importe: number | null; km: number | null; chofer: string | null; estacion: string | null; nota: string | null };

const input = "w-full rounded-lg border border-borde bg-white px-3 py-2.5 text-base";
const litrosFmt = (n: number) => `${n.toLocaleString("es-AR", { maximumFractionDigits: 1 })} L`;

/** Formulario para anotar una carga de gasoil (con el ticket a mano). */
export function FormGasoil({ camiones, choferes, hoy, camionFijo }: { camiones: Opcion[]; choferes: Opcion[]; hoy: string; camionFijo?: string }) {
  const router = useRouter();
  const vacio = { camionId: camionFijo ?? (camiones.length === 1 ? camiones[0].id : ""), fecha: hoy, litros: "", importe: "", km: "", choferId: "", estacion: "", nota: "" };
  const [c, setC] = useState(vacio);
  const [msg, setMsg] = useState<{ ok: boolean; texto: string } | null>(null);
  const [pendiente, empezar] = useTransition();
  const set = (k: keyof typeof c) => (e: { target: { value: string } }) => setC({ ...c, [k]: e.target.value });

  return (
    <form
      className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
      onSubmit={(e) => {
        e.preventDefault();
        empezar(async () => {
          const r = await cargarGasoil(c);
          if (r.ok) {
            setMsg({ ok: true, texto: "✓ Carga guardada." });
            setC({ ...vacio, camionId: c.camionId, fecha: c.fecha });
            router.refresh();
          } else setMsg({ ok: false, texto: r.error });
        });
      }}
    >
      {!camionFijo && (
        <label className="text-sm font-semibold">
          Camión
          <select className={`${input} mt-1`} value={c.camionId} onChange={set("camionId")} required>
            <option value="">Elegí…</option>
            {camiones.map((k) => <option key={k.id} value={k.id}>{k.nombre}</option>)}
          </select>
        </label>
      )}
      <label className="text-sm font-semibold">
        Fecha
        <input type="date" className={`${input} mt-1`} value={c.fecha} max={hoy} onChange={set("fecha")} required />
      </label>
      <label className="text-sm font-semibold">
        Litros
        <input inputMode="decimal" className={`${input} mt-1`} placeholder="Ej.: 120" value={c.litros} onChange={set("litros")} required />
      </label>
      <label className="text-sm font-semibold">
        Importe $ <span className="font-normal text-suave">(opcional)</span>
        <input inputMode="numeric" className={`${input} mt-1`} placeholder="Ej.: 180000" value={c.importe} onChange={set("importe")} />
      </label>
      <label className="text-sm font-semibold">
        Km del tablero <span className="font-normal text-suave">(para el consumo)</span>
        <input inputMode="numeric" className={`${input} mt-1`} placeholder="Ej.: 245300" value={c.km} onChange={set("km")} />
      </label>
      <label className="text-sm font-semibold">
        Cargó <span className="font-normal text-suave">(opcional)</span>
        <select className={`${input} mt-1`} value={c.choferId} onChange={set("choferId")}>
          <option value="">—</option>
          {choferes.map((k) => <option key={k.id} value={k.id}>{k.nombre}</option>)}
        </select>
      </label>
      <label className="text-sm font-semibold">
        Estación <span className="font-normal text-suave">(opcional)</span>
        <input className={`${input} mt-1`} placeholder="Ej.: YPF Ruta 19" maxLength={80} value={c.estacion} onChange={set("estacion")} />
      </label>
      <div className="flex items-end gap-3">
        <button disabled={pendiente} className="w-full rounded-xl bg-verde px-4 py-3 font-display text-sm font-extrabold uppercase tracking-wide text-white disabled:opacity-50">
          Guardar carga
        </button>
      </div>
      {msg && <p role={msg.ok ? "status" : "alert"} className={`text-sm font-semibold sm:col-span-2 lg:col-span-4 ${msg.ok ? "text-emerald-800" : "text-red-700"}`}>{msg.texto}</p>}
    </form>
  );
}

export function TablaCargas({ cargas, mostrarCamion = true }: { cargas: FilaCarga[]; mostrarCamion?: boolean }) {
  const router = useRouter();
  const [pendiente, empezar] = useTransition();
  if (!cargas.length) return <p className="p-4 text-sm text-suave">No hay cargas en este período.</p>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[560px] text-sm">
        <thead className="bg-[#f5f8f5] text-left text-xs uppercase tracking-wide text-suave">
          <tr>
            <th className="px-4 py-2">Fecha</th>
            {mostrarCamion && <th className="px-4 py-2">Camión</th>}
            <th className="px-4 py-2 text-right">Litros</th>
            <th className="px-4 py-2 text-right">Importe</th>
            <th className="px-4 py-2 text-right">$/L</th>
            <th className="px-4 py-2 text-right">Km</th>
            <th className="px-4 py-2">Cargó · estación</th>
            <th className="px-4 py-2" />
          </tr>
        </thead>
        <tbody className="divide-y divide-borde">
          {cargas.map((c) => (
            <tr key={c.id}>
              <td className="whitespace-nowrap px-4 py-2 capitalize">{fechaCorta(c.fecha)}</td>
              {mostrarCamion && <td className="px-4 py-2 font-semibold">{c.camion}</td>}
              <td className="px-4 py-2 text-right font-semibold">{litrosFmt(c.litros)}</td>
              <td className="px-4 py-2 text-right">{pesos(c.importe)}</td>
              <td className="px-4 py-2 text-right text-suave">{c.importe ? pesos(c.importe / c.litros) : "—"}</td>
              <td className="px-4 py-2 text-right">{c.km != null ? c.km.toLocaleString("es-AR") : "—"}</td>
              <td className="px-4 py-2 text-suave">{[c.chofer, c.estacion].filter(Boolean).join(" · ") || "—"}</td>
              <td className="px-4 py-2 text-right">
                <button
                  type="button"
                  disabled={pendiente}
                  onClick={() => confirm("¿Borrar esta carga?") && empezar(async () => { await borrarCarga(c.id); router.refresh(); })}
                  className="text-xs font-semibold text-red-700"
                >
                  Borrar
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
