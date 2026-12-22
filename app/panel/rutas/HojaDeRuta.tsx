"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { NOMBRE_ITEM, fechaCorta, pesos, waCliente } from "@/lib/panel";
import { ACCION, cobro, mapaParada, textoAgregado, textoHoja, type Parada } from "@/lib/rutas";
import { asignarPedido, guardarDotacion, moverParada, quitarDeRuta } from "./actions";

type Chofer = { id: string; nombre: string; whatsapp: string };
export type CamionDia = { id: string; nombre: string; choferes: Chofer[]; paradas: Parada[] };
export type Pendiente = Parada & { fecha: string; loAntesPosible: boolean; atrasado: boolean; sinEntregar: { fecha: string; camion: string | null } | null };

const COLOR_ACCION: Record<string, string> = {
  nuevo: "bg-emerald-100 text-emerald-900",
  recambio: "bg-sky-100 text-sky-900",
  retiro: "bg-amber-100 text-amber-900",
};
const hecha = (p: Parada) => p.estado === "entregado" || p.estado === "retirado";
const wa = (numero: string, texto: string) => `https://wa.me/${waCliente(numero)}?text=${encodeURIComponent(texto)}`;

const sumarDias = (iso: string, n: number) => {
  const [y, m, d] = iso.split("-").map(Number);
  const f = new Date(Date.UTC(y, m - 1, d + n));
  return f.toISOString().slice(0, 10);
};

export default function HojaDeRuta({ fecha, hoy, camiones, pendientes, choferes }: { fecha: string; hoy: string; camiones: CamionDia[]; pendientes: Pendiente[]; choferes: Chofer[] }) {
  const router = useRouter();
  const [pendiente, empezar] = useTransition();
  const [error, setError] = useState("");
  const correr = (f: () => Promise<{ ok: boolean; error?: string }>) =>
    empezar(async () => {
      setError("");
      const r = await f();
      if (!r.ok) setError(r.error ?? "No se pudo guardar.");
      router.refresh();
    });
  const irA = (f: string) => router.push(f === hoy ? "/panel/rutas" : `/panel/rutas?fecha=${f}`);

  const chip = (f: string, texto: string) => (
    <button
      type="button"
      onClick={() => irA(f)}
      className={`rounded-full border px-4 py-2 text-sm font-semibold ${fecha === f ? "border-verde bg-verde text-white" : "border-borde bg-white"}`}
    >
      {texto}
    </button>
  );

  return (
    <div className={`space-y-5 ${pendiente ? "opacity-70" : ""}`}>
      {/* Día */}
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => irA(sumarDias(fecha, -1))} className="rounded-full border border-borde bg-white px-3 py-2 text-sm font-semibold" aria-label="Día anterior">←</button>
        {chip(hoy, "Hoy")}
        {chip(sumarDias(hoy, 1), "Mañana")}
        <button type="button" onClick={() => irA(sumarDias(fecha, 1))} className="rounded-full border border-borde bg-white px-3 py-2 text-sm font-semibold" aria-label="Día siguiente">→</button>
        <input
          type="date"
          value={fecha}
          onChange={(e) => e.target.value && irA(e.target.value)}
          className="rounded-lg border border-borde bg-white px-3 py-2 text-sm"
          aria-label="Elegir día"
        />
        <span className="font-display text-lg font-extrabold capitalize">{fechaCorta(fecha)}</span>
      </div>

      {error && <p role="alert" className="text-sm font-semibold text-red-700">{error}</p>}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        {/* Sin asignar */}
        <section className="space-y-3">
          <h2 className="text-xs font-extrabold uppercase tracking-widest text-verde">Para asignar · {pendientes.length}</h2>
          {!pendientes.length && <p className="rounded-2xl border border-dashed border-borde p-4 text-sm text-suave">No queda nada confirmado sin asignar para este día.</p>}
          {pendientes.map((p) => (
            <article key={p.id} className="rounded-2xl border border-borde bg-white p-4">
              <Encabezado p={p} />
              <p className="mt-1 text-xs font-semibold">
                {p.sinEntregar ? <span className="text-red-700">Quedó sin entregar el {fechaCorta(p.sinEntregar.fecha)}{p.sinEntregar.camion && ` · ${p.sinEntregar.camion}`}</span> : p.loAntesPosible ? <span className="text-red-700">Lo antes posible</span> : p.atrasado ? <span className="text-red-700">Atrasado · era para el {fechaCorta(p.fecha)}</span> : <span className="text-suave">Para el {fechaCorta(p.fecha)}</span>}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {camiones.map((c) => (
                  <button key={c.id} type="button" disabled={pendiente} onClick={() => correr(() => asignarPedido(p.id, c.id, fecha))} className="rounded-lg border border-verde px-3 py-1.5 text-sm font-semibold text-verde hover:bg-emerald-50">
                    → {c.nombre}
                  </button>
                ))}
              </div>
            </article>
          ))}
        </section>

        {/* Camiones */}
        <section className="grid gap-4 xl:grid-cols-2">
          {camiones.map((c) => (
            <Camion key={c.id} c={c} fecha={fecha} choferes={choferes} pendiente={pendiente} correr={correr} />
          ))}
        </section>
      </div>
    </div>
  );
}

function Encabezado({ p }: { p: Parada }) {
  const que = p.items.map((i) => `${i.cantidad > 1 ? `${i.cantidad}× ` : ""}${NOMBRE_ITEM[i.servicio] ?? i.servicio}`).join(" + ");
  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <span className={`rounded-md px-2 py-0.5 text-[11px] font-extrabold tracking-wide ${COLOR_ACCION[p.tipo] ?? COLOR_ACCION.nuevo}`}>{ACCION[p.tipo] ?? "ENTREGA"}</span>
        <Link href={`/panel/${p.id}`} className="text-sm font-bold text-verde">{p.codigo}</Link>
        <span className="text-sm font-semibold">{que}</span>
      </div>
      <p className="mt-1 text-sm">
        <a href={mapaParada(p)} target="_blank" rel="noreferrer" className="underline decoration-borde underline-offset-2">{p.direccion}{p.localidad ? `, ${p.localidad}` : ""}</a>
        <span className="text-suave"> · {p.nombre}</span>
      </p>
      {hecha(p) ? (
        <p className="mt-0.5 text-xs font-semibold text-emerald-800">
          {p.tipo === "retiro" ? "Retirado" : "Entregado"}
          {p.formaPago === "efectivo" ? (p.cobrado != null ? ` · cobró ${pesos(p.cobrado)}` : " · no cobró") : ""}
        </p>
      ) : (
        <p className="mt-0.5 text-xs text-suave">{cobro(p)}</p>
      )}
      {p.problema && !hecha(p) && <p className="mt-1 rounded-md bg-red-50 px-2 py-1 text-xs font-semibold text-red-800">⚠ No se pudo — {p.problema}</p>}
    </div>
  );
}

function Camion({ c, fecha, choferes, pendiente, correr }: { c: CamionDia; fecha: string; choferes: Chofer[]; pendiente: boolean; correr: (f: () => Promise<{ ok: boolean; error?: string }>) => void }) {
  const [editando, setEditando] = useState(false);
  const [elegidos, setElegidos] = useState<string[]>(c.choferes.map((x) => x.id));
  const hechas = c.paradas.filter(hecha).length;
  const texto = textoHoja(c.nombre, fecha, c.paradas);

  return (
    <article className="flex flex-col rounded-2xl border border-borde bg-white p-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="font-display text-lg font-extrabold uppercase">{c.nombre}</h3>
          <p className="text-sm text-suave">{c.choferes.length ? c.choferes.map((x) => x.nombre).join(" y ") : "Sin chofer"}</p>
        </div>
        <div className="text-right">
          <p className="text-sm font-bold">{c.paradas.length ? `${hechas} de ${c.paradas.length}` : "0 entregas"}</p>
          <button type="button" onClick={() => { setElegidos(c.choferes.map((x) => x.id)); setEditando(!editando); }} className="text-xs font-semibold text-verde">{editando ? "Cerrar" : "¿Quién va?"}</button>
        </div>
      </div>

      {editando && (
        <div className="mt-3 rounded-xl bg-[#f5f8f5] p-3">
          <p className="text-xs text-suave">Choferes en este camión el {fechaCorta(fecha)}. Si se rompe un camión, poné a los dos en el mismo.</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {choferes.map((ch) => {
              const si = elegidos.includes(ch.id);
              return (
                <button key={ch.id} type="button" onClick={() => setElegidos(si ? elegidos.filter((x) => x !== ch.id) : [...elegidos, ch.id])} className={`rounded-full border px-3 py-1.5 text-sm font-semibold ${si ? "border-verde bg-verde text-white" : "border-borde bg-white"}`} aria-pressed={si}>
                  {ch.nombre}
                </button>
              );
            })}
          </div>
          <button type="button" disabled={pendiente} onClick={() => { correr(() => guardarDotacion(fecha, c.id, elegidos)); setEditando(false); }} className="mt-3 rounded-lg bg-verde px-4 py-2 text-sm font-bold text-white">
            Guardar
          </button>
        </div>
      )}

      <ol className="mt-3 flex-1 space-y-2">
        {c.paradas.map((p, i) => (
          <li key={p.id} className={`rounded-xl border p-3 ${hecha(p) ? "border-emerald-200 bg-emerald-50/60" : "border-borde"}`}>
            <div className="flex gap-3">
              <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-bold ${hecha(p) ? "bg-verde text-white" : "bg-[#f5f8f5]"}`}>{hecha(p) ? "✓" : i + 1}</span>
              <div className="min-w-0 flex-1"><Encabezado p={p} /></div>
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 pl-10 text-sm font-semibold">
              <button type="button" disabled={pendiente || i === 0} onClick={() => correr(() => moverParada(p.id, -1))} className="text-suave disabled:opacity-30" aria-label="Subir">↑</button>
              <button type="button" disabled={pendiente || i === c.paradas.length - 1} onClick={() => correr(() => moverParada(p.id, 1))} className="text-suave disabled:opacity-30" aria-label="Bajar">↓</button>
              {c.choferes.map((ch) => (
                <a key={ch.id} href={wa(ch.whatsapp, textoAgregado(c.nombre, p))} target="_blank" rel="noreferrer" className="text-verde">
                  Avisar a {ch.nombre.split(" ")[0]}
                </a>
              ))}
              {!hecha(p) && (
                <button type="button" disabled={pendiente} onClick={() => correr(() => quitarDeRuta(p.id))} className="text-red-700">Quitar</button>
              )}
            </div>
          </li>
        ))}
        {!c.paradas.length && <li className="rounded-xl border border-dashed border-borde p-4 text-center text-sm text-suave">Asigná pedidos desde la izquierda.</li>}
      </ol>

      {c.paradas.length > 0 && (
        <div className="mt-3 space-y-2 border-t border-borde pt-3">
          {c.choferes.map((ch) => (
            <a key={ch.id} href={wa(ch.whatsapp, texto)} target="_blank" rel="noreferrer" className="block rounded-xl bg-verde px-4 py-2.5 text-center font-display text-sm font-extrabold uppercase tracking-wide text-white">
              Mandar hoja a {ch.nombre}
            </a>
          ))}
          {!c.choferes.length && <p className="text-sm text-suave">Elegí quién va en este camión para mandarle la hoja.</p>}
        </div>
      )}
    </article>
  );
}
