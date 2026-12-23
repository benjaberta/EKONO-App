"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { litrosTexto } from "@/lib/gasoil";
import { fechaCorta, pesos } from "@/lib/panel";
import { borrarGasoilChofer, cargarGasoilChofer } from "../actions";

const input = "mt-1 w-full rounded-xl border border-borde bg-white px-3 py-3.5 text-lg font-semibold";
const SIN_SENAL = "No hay señal. No borres nada y tocá Guardar de nuevo en un rato.";

export default function FormGasoil({ camiones, fijo, ultimoKm }: { camiones: { id: string; nombre: string }[]; fijo: string | null; ultimoKm: number | null }) {
  const router = useRouter();
  const vacio = { litros: "", importe: "", km: "", estacion: "" };
  const [c, setC] = useState(vacio);
  const [camionId, setCamionId] = useState("");
  // Se repite en los reintentos: si la respuesta se perdió, la carga no queda dos veces.
  const [id, setId] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; texto: string } | null>(null);
  const [pendiente, empezar] = useTransition();
  const set = (k: keyof typeof vacio) => (e: { target: { value: string } }) => {
    setC({ ...c, [k]: e.target.value });
    setMsg(null);
  };

  return (
    <form
      className="space-y-3 rounded-2xl border border-borde bg-white p-4"
      onSubmit={(e) => {
        e.preventDefault();
        const envio = id || crypto.randomUUID();
        setId(envio);
        empezar(async () => {
          try {
            const r = await cargarGasoilChofer({ ...c, id: envio, camionId: fijo ?? camionId });
            if (!r.ok) return setMsg({ ok: false, texto: r.error });
            setMsg({ ok: true, texto: "✓ Guardado. Ya lo ve la oficina." });
            setC(vacio);
            setId("");
            router.refresh();
          } catch {
            setMsg({ ok: false, texto: SIN_SENAL });
          }
        });
      }}
    >
      {!fijo && (
        <label className="block text-sm font-semibold">
          Camión
          <select className={input} value={camionId} onChange={(e) => setCamionId(e.target.value)} required>
            <option value="">Elegí…</option>
            {camiones.map((k) => <option key={k.id} value={k.id}>{k.nombre}</option>)}
          </select>
        </label>
      )}
      <div className="grid grid-cols-2 gap-3">
        <label className="block text-sm font-semibold">
          Litros
          <input inputMode="decimal" className={input} value={c.litros} onChange={set("litros")} autoComplete="off" required />
        </label>
        <label className="block text-sm font-semibold">
          Importe $
          <input inputMode="numeric" className={input} value={c.importe} onChange={set("importe")} autoComplete="off" />
        </label>
      </div>
      <label className="block text-sm font-semibold">
        Km del tablero {ultimoKm != null && <span className="font-normal text-suave">· último {ultimoKm.toLocaleString("es-AR")}</span>}
        <input inputMode="numeric" className={input} value={c.km} onChange={set("km")} autoComplete="off" />
      </label>
      <label className="block text-sm font-semibold">
        Estación <span className="font-normal text-suave">(opcional)</span>
        <input className={input} maxLength={80} value={c.estacion} onChange={set("estacion")} />
      </label>
      <button disabled={pendiente} className="w-full rounded-xl bg-verde px-4 py-3.5 font-display font-extrabold uppercase tracking-wide text-white disabled:opacity-50">
        {pendiente ? "Guardando…" : "Guardar"}
      </button>
      {msg && <p role={msg.ok ? "status" : "alert"} className={`font-semibold ${msg.ok ? "text-emerald-800" : "text-red-700"}`}>{msg.texto}</p>}
    </form>
  );
}

type Fila = { id: string; fecha: string; litros: number; importe: number | null; camion: string; borrable: boolean };

export function MisCargas({ cargas }: { cargas: Fila[] }) {
  const router = useRouter();
  const [pendiente, empezar] = useTransition();
  const [error, setError] = useState("");
  if (!cargas.length) return null;
  const borrar = (id: string) =>
    confirm("¿Borrar esta carga?") &&
    empezar(async () => {
      try {
        const r = await borrarGasoilChofer(id);
        setError(r.ok ? "" : r.error);
        router.refresh();
      } catch {
        setError("No hay señal. Probá de nuevo en un rato.");
      }
    });
  return (
    <section>
      <h2 className="font-display text-xs font-extrabold uppercase tracking-widest text-verde">Mis últimas cargas</h2>
      <ul className="mt-2 divide-y divide-borde rounded-2xl border border-borde bg-white">
        {cargas.map((c) => (
          <li key={c.id} className="flex items-center justify-between gap-3 px-4 py-3">
            <div>
              <p className="font-bold">{litrosTexto(c.litros)}{c.importe != null && ` · ${pesos(c.importe)}`}</p>
              <p className="text-sm text-suave"><span className="capitalize">{fechaCorta(c.fecha)}</span> · {c.camion}</p>
            </div>
            {c.borrable && <button type="button" disabled={pendiente} onClick={() => borrar(c.id)} className="py-2 text-sm font-semibold text-red-700">Borrar</button>}
          </li>
        ))}
      </ul>
      {error && <p role="alert" className="mt-2 text-sm font-semibold text-red-700">{error}</p>}
    </section>
  );
}
