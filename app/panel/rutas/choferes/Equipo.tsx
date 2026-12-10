"use client";

import { useState, useTransition } from "react";
import { guardarCamion, guardarChofer } from "../actions";

type Camion = { id: string; nombre: string; activo: boolean };
type Chofer = { id: string; nombre: string; whatsapp: string; camionHabitualId: string | null; activo: boolean };

const input = "w-full rounded-lg border border-borde bg-white px-3 py-2.5 text-base";
const caja = "rounded-2xl border border-borde bg-white p-4 sm:p-5";
const boton = "rounded-xl bg-verde px-4 py-2.5 font-display text-sm font-extrabold uppercase tracking-wide text-white disabled:opacity-50";

export default function Equipo({ camiones, choferes }: { camiones: Camion[]; choferes: Chofer[] }) {
  const [error, setError] = useState("");
  const [pendiente, empezar] = useTransition();
  const correr = (f: () => Promise<{ ok: boolean; error?: string }>, despues?: () => void) =>
    empezar(async () => {
      setError("");
      const r = await f();
      if (!r.ok) setError(r.error ?? "No se pudo guardar.");
      else despues?.();
    });

  const [camionNuevo, setCamionNuevo] = useState("");
  const [nuevo, setNuevo] = useState({ nombre: "", whatsapp: "", camionHabitualId: "" });

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <section className={caja}>
        <h2 className="text-xs font-extrabold uppercase tracking-widest text-verde">Camiones</h2>
        <ul className="mt-3 divide-y divide-borde">
          {camiones.map((c) => (
            <FilaCamion key={c.id} c={c} onGuardar={(x) => correr(() => guardarCamion(x))} pendiente={pendiente} />
          ))}
          {!camiones.length && <li className="py-2 text-sm text-suave">Todavía no hay camiones.</li>}
        </ul>
        <form
          className="mt-4 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            correr(() => guardarCamion({ nombre: camionNuevo, activo: true }), () => setCamionNuevo(""));
          }}
        >
          <input className={input} placeholder="Ej.: Camión 1 o la patente" value={camionNuevo} onChange={(e) => setCamionNuevo(e.target.value)} aria-label="Nombre del camión nuevo" />
          <button className={boton} disabled={pendiente || !camionNuevo.trim()}>Agregar</button>
        </form>
      </section>

      <section className={caja}>
        <h2 className="text-xs font-extrabold uppercase tracking-widest text-verde">Choferes</h2>
        <ul className="mt-3 divide-y divide-borde">
          {choferes.map((c) => (
            <FilaChofer key={c.id} c={c} camiones={camiones} onGuardar={(x) => correr(() => guardarChofer(x))} pendiente={pendiente} />
          ))}
          {!choferes.length && <li className="py-2 text-sm text-suave">Todavía no hay choferes.</li>}
        </ul>
        <form
          className="mt-4 grid gap-2 sm:grid-cols-2"
          onSubmit={(e) => {
            e.preventDefault();
            correr(
              () => guardarChofer({ ...nuevo, camionHabitualId: nuevo.camionHabitualId || null, activo: true }),
              () => setNuevo({ nombre: "", whatsapp: "", camionHabitualId: "" }),
            );
          }}
        >
          <input className={input} placeholder="Nombre" value={nuevo.nombre} onChange={(e) => setNuevo({ ...nuevo, nombre: e.target.value })} aria-label="Nombre del chofer nuevo" />
          <input className={input} placeholder="WhatsApp (3564 15-123456)" inputMode="tel" value={nuevo.whatsapp} onChange={(e) => setNuevo({ ...nuevo, whatsapp: e.target.value })} aria-label="WhatsApp del chofer nuevo" />
          <select className={input} value={nuevo.camionHabitualId} onChange={(e) => setNuevo({ ...nuevo, camionHabitualId: e.target.value })} aria-label="Camión de siempre">
            <option value="">Camión de siempre…</option>
            {camiones.filter((c) => c.activo).map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
          </select>
          <button className={boton} disabled={pendiente || !nuevo.nombre.trim() || !nuevo.whatsapp.trim()}>Agregar chofer</button>
        </form>
      </section>

      {error && <p role="alert" className="text-sm font-semibold text-red-700 lg:col-span-2">{error}</p>}
    </div>
  );
}

function FilaCamion({ c, onGuardar, pendiente }: { c: Camion; onGuardar: (c: Camion) => void; pendiente: boolean }) {
  const [nombre, setNombre] = useState(c.nombre);
  return (
    <li className="flex items-center gap-2 py-2">
      <input className={`${input} ${c.activo ? "" : "text-suave line-through"}`} value={nombre} onChange={(e) => setNombre(e.target.value)} onBlur={() => nombre.trim() && nombre !== c.nombre && onGuardar({ ...c, nombre })} aria-label="Nombre del camión" />
      <button type="button" disabled={pendiente} onClick={() => onGuardar({ ...c, nombre, activo: !c.activo })} className="shrink-0 text-sm font-semibold text-suave hover:text-texto">
        {c.activo ? "Dar de baja" : "Reactivar"}
      </button>
    </li>
  );
}

function FilaChofer({ c, camiones, onGuardar, pendiente }: { c: Chofer; camiones: Camion[]; onGuardar: (c: Chofer) => void; pendiente: boolean }) {
  const [x, setX] = useState(c);
  const cambio = x.nombre !== c.nombre || x.whatsapp !== c.whatsapp || x.camionHabitualId !== c.camionHabitualId;
  return (
    <li className={`grid gap-2 py-3 sm:grid-cols-2 ${c.activo ? "" : "opacity-60"}`}>
      <input className={input} value={x.nombre} onChange={(e) => setX({ ...x, nombre: e.target.value })} aria-label="Nombre" />
      <input className={input} value={x.whatsapp} inputMode="tel" onChange={(e) => setX({ ...x, whatsapp: e.target.value })} aria-label="WhatsApp" />
      <select className={input} value={x.camionHabitualId ?? ""} onChange={(e) => setX({ ...x, camionHabitualId: e.target.value || null })} aria-label="Camión de siempre">
        <option value="">Sin camión fijo</option>
        {camiones.map((k) => <option key={k.id} value={k.id}>{k.nombre}</option>)}
      </select>
      <div className="flex items-center justify-end gap-4">
        <button type="button" disabled={pendiente} onClick={() => onGuardar({ ...x, activo: !c.activo })} className="text-sm font-semibold text-suave hover:text-texto">
          {c.activo ? "Dar de baja" : "Reactivar"}
        </button>
        {cambio && <button type="button" disabled={pendiente} onClick={() => onGuardar(x)} className={boton}>Guardar</button>}
      </div>
    </li>
  );
}
