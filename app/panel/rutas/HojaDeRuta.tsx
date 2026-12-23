"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { NOMBRE_ITEM, fechaCorta, pesos, waCliente } from "@/lib/panel";
import { ACCION, cobraEfectivo, cobro, mapaParada, textoAgregado, textoHoja, type Parada } from "@/lib/rutas";
import { asignarPedido, cancelarRetiro, guardarDotacion, moverParada, pasarHoja, programarRetiro, quitarDeRuta } from "./actions";

/** `conApp`: ya tiene acceso a la app del chofer, así que ve su hoja ahí. */
type Chofer = { id: string; nombre: string; whatsapp: string; conApp: boolean };
export type CamionDia = { id: string; nombre: string; choferes: Chofer[]; paradas: Parada[] };
export type Pendiente = Parada & { fecha: string; loAntesPosible: boolean; atrasado: boolean; sinEntregar: { fecha: string; camion: string | null } | null };

/** Volquetes entregados que siguen en una obra, sin retiro ni recambio en curso. */
export type EnObra = { id: string; codigo: string; direccion: string; localidad: string | null; enLaCalle: boolean; nombre: string; volquetes: number; dias: number | null };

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

export default function HojaDeRuta({ fecha, hoy, camiones, pendientes, enObra, resaltar, choferes }: { fecha: string; hoy: string; camiones: CamionDia[]; pendientes: Pendiente[]; enObra: EnObra[]; resaltar: string | null; choferes: Chofer[] }) {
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
  // Mirar una sola hoja: por chofer o por camión es lo mismo, porque los que van juntos comparten la hoja.
  const [ver, setVer] = useState("");
  const conAlgo = camiones.filter((c) => c.choferes.length || c.paradas.length);
  const elegido = conAlgo.find((c) => c.id === ver);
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

  const comun = { camiones, fecha, hoy, resaltar, pendiente, correr };

  return (
    <div className={`space-y-5 ${pendiente ? "opacity-70" : ""}`}>
      {/* Día */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="mr-1 text-sm font-semibold">Hoja del día</span>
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
        <div className="space-y-6">
          <p className="rounded-xl bg-aviso px-4 py-3 text-sm">
            {fecha < hoy ? "Estás viendo un día que ya pasó. Para asignar, elegí hoy o un día que viene." : <>Acá está todo lo pendiente. El camión que toques lo suma a la hoja del <strong>{fechaCorta(fecha)}</strong>.</>}
          </p>
          <PorAsignar titulo="Entregas para asignar" vacio="No quedan entregas sin asignar." lista={pendientes.filter((p) => p.tipo !== "retiro")} {...comun} />
          <PorAsignar titulo="Retiros para asignar" lista={pendientes.filter((p) => p.tipo === "retiro")} {...comun} />
          {fecha >= hoy && <VolquetesEnObra lista={enObra} {...comun} />}
        </div>

        {/* Camiones */}
        <section className={`grid content-start gap-4 lg:sticky lg:top-4 lg:max-h-[calc(100dvh-2rem)] lg:self-start lg:overflow-y-auto ${elegido ? "" : "xl:grid-cols-2"}`}>
          {conAlgo.length > 1 && (
            <div role="group" aria-label="Qué hoja ver" className="flex flex-wrap gap-2 xl:col-span-full">
              {[null, ...conAlgo].map((c) => (
                <button key={c?.id ?? ""} type="button" aria-pressed={elegido === (c ?? undefined)} onClick={() => setVer(c?.id ?? "")} className={`rounded-full border px-3.5 py-2 text-sm font-semibold ${elegido === (c ?? undefined) ? "border-verde bg-verde text-white" : "border-borde bg-white"}`}>
                  {c ? <>{c.choferes.length ? c.choferes.map((x) => x.nombre.split(" ")[0]).join(" y ") : "Sin chofer"} <span className="font-normal opacity-80">· {c.nombre}</span></> : "Todos"}
                </button>
              ))}
            </div>
          )}
          {(elegido ? [elegido] : camiones).map((c) => (
            <Camion key={c.id} c={c} otros={fecha >= hoy ? camiones.filter((x) => x.id !== c.id) : []} fecha={fecha} choferes={choferes} pendiente={pendiente} correr={correr} />
          ))}
        </section>
      </div>
    </div>
  );
}

type Comun = { camiones: CamionDia[]; fecha: string; hoy: string; resaltar: string | null; pendiente: boolean; correr: (f: () => Promise<{ ok: boolean; error?: string }>) => void };
const tarjeta = (resaltada: boolean) => `rounded-2xl border bg-white p-4 ${resaltada ? "border-verde ring-2 ring-verde" : "border-borde"}`;
const tituloLista = "text-xs font-extrabold uppercase tracking-widest text-verde";

function BotonesCamion({ camiones, pendiente, onElegir }: { camiones: CamionDia[]; pendiente: boolean; onElegir: (camionId: string) => void }) {
  return (
    <div className="mt-3 flex flex-wrap gap-2">
      {camiones.map((c) => (
        <button key={c.id} type="button" disabled={pendiente} onClick={() => onElegir(c.id)} className="rounded-lg border border-verde px-3 py-1.5 text-sm font-semibold text-verde hover:bg-emerald-50">
          → {c.nombre}
        </button>
      ))}
    </div>
  );
}

function PorAsignar({ titulo, vacio, lista, ...comun }: Comun & { titulo: string; vacio?: string; lista: Pendiente[] }) {
  if (!lista.length && !vacio) return null;
  // Primero lo que ya toca para el día elegido; lo que es para después queda a la vista, más abajo.
  const despues = lista.filter((p) => !p.loAntesPosible && !p.sinEntregar && p.fecha > comun.fecha);
  const ahora = lista.filter((p) => !despues.includes(p));
  return (
    <section className="space-y-3">
      <h2 className={tituloLista}>{titulo} · {lista.length}</h2>
      {!lista.length && <p className="rounded-2xl border border-dashed border-borde p-4 text-sm text-suave">{vacio}</p>}
      {ahora.map((p) => <PendienteTarjeta key={p.id} p={p} {...comun} />)}
      {despues.length > 0 && <h3 className="pt-1 text-sm font-semibold text-suave">Para después del {fechaCorta(comun.fecha)} · {despues.length}</h3>}
      {despues.map((p) => <PendienteTarjeta key={p.id} p={p} {...comun} />)}
    </section>
  );
}

function PendienteTarjeta({ p, camiones, fecha, hoy, resaltar, pendiente, correr }: Comun & { p: Pendiente }) {
  const retiro = p.tipo === "retiro";
  // Adelantar una entrega puede estar bien, pero que no pase sin querer.
  const asignar = (camionId: string) => {
    if (!p.loAntesPosible && p.fecha > fecha && !confirm(`Es para el ${fechaCorta(p.fecha)}. ¿Lo sumás igual a la hoja del ${fechaCorta(fecha)}?`)) return;
    correr(() => asignarPedido(p.id, camionId, fecha));
  };
  return (
    <article className={tarjeta(p.id === resaltar)}>
      <Encabezado p={p} />
      <p className="mt-1 text-xs font-semibold">
        {p.sinEntregar ? <span className="text-red-700">Quedó sin {retiro ? "retirar" : "entregar"} el {fechaCorta(p.sinEntregar.fecha)}{p.sinEntregar.camion && ` · ${p.sinEntregar.camion}`}</span> : p.loAntesPosible ? <span className="text-red-700">{retiro ? `Listo para retirar · avisó el ${fechaCorta(p.fecha)}` : "Lo antes posible"}</span> : p.atrasado ? <span className="text-red-700">Atrasado · era para el {fechaCorta(p.fecha)}</span> : <span className="text-suave">Para el {fechaCorta(p.fecha)}{p.fecha === hoy && " (hoy)"}</span>}
      </p>
      {fecha >= hoy && <BotonesCamion camiones={camiones} pendiente={pendiente} onElegir={asignar} />}
      {retiro && (
        <button type="button" disabled={pendiente} onClick={() => confirm("¿Cancelar este retiro? El volquete sigue en obra.") && correr(() => cancelarRetiro(p.id))} className="mt-3 text-xs font-semibold text-red-700">
          Cancelar retiro
        </button>
      )}
    </article>
  );
}

const A_LA_VISTA = 8;

function VolquetesEnObra({ lista, ...comun }: Comun & { lista: EnObra[] }) {
  const [todos, setTodos] = useState(false);
  const [busca, setBusca] = useState("");
  const llano = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const q = llano(busca.trim());
  const encontrados = q ? lista.filter((o) => llano(`${o.codigo} ${o.nombre} ${o.direccion} ${o.localidad ?? ""}`).includes(q)) : lista;
  return (
    <section className="space-y-3">
      <div>
        <h2 className={tituloLista}>Volquetes en obra · {lista.reduce((n, o) => n + o.volquetes, 0)}</h2>
        <p className="mt-1 text-xs text-suave">Tocá un camión cuando quieras retirarlo el {fechaCorta(comun.fecha)}, aunque el cliente no haya avisado. Arriba, los que hace más que están.</p>
      </div>
      {!lista.length && <p className="rounded-2xl border border-dashed border-borde p-4 text-sm text-suave">No hay volquetes en obra sin retiro programado.</p>}
      {lista.length > A_LA_VISTA && (
        <input type="search" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar cliente o dirección" aria-label="Buscar cliente o dirección" className="w-full rounded-xl border border-borde bg-white px-3 py-2.5" />
      )}
      {q && !encontrados.length && <p className="text-sm text-suave">No hay volquetes en obra con «{busca.trim()}».</p>}
      {(todos || q ? encontrados : lista.slice(0, A_LA_VISTA)).map((o) => <EnObraTarjeta key={o.id} o={o} {...comun} />)}
      {!todos && !q && lista.length > A_LA_VISTA && (
        <button type="button" onClick={() => setTodos(true)} className="w-full rounded-xl border border-borde bg-white px-4 py-2.5 text-sm font-semibold">
          Ver los {lista.length - A_LA_VISTA} que faltan
        </button>
      )}
    </section>
  );
}

function EnObraTarjeta({ o, camiones, fecha, resaltar, pendiente, correr }: Comun & { o: EnObra }) {
  const [cantidad, setCantidad] = useState(o.volquetes);
  return (
    <article className={tarjeta(o.id === resaltar)}>
      <div className="flex flex-wrap items-center gap-2">
        <Link href={`/panel/${o.id}`} className="text-sm font-bold text-verde">{o.codigo}</Link>
        <span className="text-sm font-semibold">{o.volquetes === 1 ? "1 volquete" : `${o.volquetes} volquetes`}</span>
        {o.dias != null && (
          <span className={`rounded-md px-2 py-0.5 text-[11px] font-extrabold ${o.dias >= 7 ? "bg-amber-100 text-amber-900" : "bg-[#f5f8f5] text-suave"}`}>
            {o.dias === 0 ? "desde hoy" : o.dias === 1 ? "hace 1 día" : `hace ${o.dias} días`}
          </span>
        )}
      </div>
      <p className="mt-1 text-sm">
        {o.direccion}{o.localidad ? `, ${o.localidad}` : ""}
        <span className="text-suave"> · {o.nombre}{o.enLaCalle && " · en la calle"}</span>
      </p>
      {o.volquetes > 1 && (
        <label className="mt-2 flex items-center gap-2 text-sm">
          Retirar
          <select value={cantidad} onChange={(e) => setCantidad(Number(e.target.value))} className="rounded-lg border border-borde bg-white px-2 py-1.5">
            {Array.from({ length: o.volquetes }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n === o.volquetes ? `${n} (todos)` : n}</option>)}
          </select>
        </label>
      )}
      <BotonesCamion camiones={camiones} pendiente={pendiente} onElegir={(c) => correr(() => programarRetiro(o.id, c, fecha, Math.min(cantidad, o.volquetes)))} />
      <button type="button" disabled={pendiente} onClick={() => correr(() => programarRetiro(o.id, null, fecha, Math.min(cantidad, o.volquetes)))} className="mt-3 text-left text-sm font-semibold text-suave underline underline-offset-2">
        El cliente avisó que está listo (asignar después)
      </button>
    </article>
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
          {cobraEfectivo(p) ? (p.cobrado != null ? ` · cobró ${pesos(p.cobrado)}` : " · no cobró") : ""}
        </p>
      ) : (
        <p className="mt-0.5 text-xs text-suave">{cobro(p)}</p>
      )}
      {p.problema && !hecha(p) && <p className="mt-1 rounded-md bg-red-50 px-2 py-1 text-xs font-semibold text-red-800">⚠ No se pudo — {p.problema}</p>}
    </div>
  );
}

function Camion({ c, otros, fecha, choferes, pendiente, correr }: { c: CamionDia; otros: CamionDia[]; fecha: string; choferes: Chofer[]; pendiente: boolean; correr: (f: () => Promise<{ ok: boolean; error?: string }>) => void }) {
  const [editando, setEditando] = useState(false);
  const [elegidos, setElegidos] = useState<string[]>(c.choferes.map((x) => x.id));
  const hechas = c.paradas.filter(hecha).length;
  const faltan = c.paradas.length - hechas;
  const texto = textoHoja(c.nombre, fecha, c.paradas);
  const rendir = c.paradas.reduce((n, p) => n + (hecha(p) ? (p.cobrado ?? 0) : 0), 0);

  return (
    <article className="flex flex-col rounded-2xl border border-borde bg-white p-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="font-display text-lg font-extrabold uppercase">{c.nombre}</h3>
          <p className="text-sm text-suave">{c.choferes.length ? c.choferes.map((x, i) => (
            <span key={x.id}>{i > 0 && " y "}<Link href={`/panel/rutas/choferes/${x.id}`} title={`Ver las hojas de ${x.nombre}`} className="underline decoration-borde underline-offset-2 hover:text-verde">{x.nombre}</Link></span>
          )) : "Sin chofer"}</p>
        </div>
        <div className="text-right">
          <p className="text-sm font-bold">{c.paradas.length ? `${hechas} de ${c.paradas.length}` : "Sin paradas"}</p>
          {rendir > 0 && <p className="text-sm font-semibold">A rendir {pesos(rendir)}</p>}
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
        {!c.paradas.length && <li className="rounded-xl border border-dashed border-borde p-4 text-center text-sm text-suave">Asigná entregas y retiros desde la izquierda.</li>}
      </ol>

      {c.paradas.length > 0 && (
        <div className="mt-3 space-y-2 border-t border-borde pt-3">
          {c.choferes.map((ch) => ch.conApp ? (
            <p key={ch.id} className="text-sm text-suave">
              <strong className="text-texto">{ch.nombre}</strong> ve esta hoja en su app.{" "}
              <a href={wa(ch.whatsapp, texto)} target="_blank" rel="noreferrer" className="underline underline-offset-2">Mandarla igual por WhatsApp</a>
            </p>
          ) : (
            <a key={ch.id} href={wa(ch.whatsapp, texto)} target="_blank" rel="noreferrer" className="block rounded-xl bg-verde px-4 py-2.5 text-center font-display text-sm font-extrabold uppercase tracking-wide text-white">
              Mandar hoja a {ch.nombre}
            </a>
          ))}
          {faltan > 0 && otros.length > 0 && <PasarTodo key={fecha} c={c} otros={otros} fecha={fecha} faltan={faltan} pendiente={pendiente} correr={correr} />}
          {!c.choferes.length && <p className="text-sm text-suave">Elegí quién va en este camión para mandarle la hoja.</p>}
        </div>
      )}
    </article>
  );
}

/** Para cuando se rompe un camión: lo que le falta pasa a otro, con o sin su gente. */
function PasarTodo({ c, otros, fecha, faltan, pendiente, correr }: { c: CamionDia; otros: CamionDia[]; fecha: string; faltan: number; pendiente: boolean; correr: Comun["correr"] }) {
  const [abierto, setAbierto] = useState(false);
  const [juntos, setJuntos] = useState(true);
  const quienes = c.choferes.map((x) => x.nombre.split(" ")[0]).join(" y ");
  if (!abierto) return <button type="button" onClick={() => setAbierto(true)} className="text-sm font-semibold text-suave underline underline-offset-2">Pasar todo a otro camión</button>;
  return (
    <div className="rounded-xl bg-[#f5f8f5] p-3 text-sm">
      <div className="flex items-start justify-between gap-3">
        <p className="font-bold">Pasar {faltan === 1 ? "la parada que falta" : `las ${faltan} paradas que faltan`} a:</p>
        <button type="button" onClick={() => setAbierto(false)} className="font-semibold text-suave">Cerrar</button>
      </div>
      {quienes && (
        <label className="mt-2 flex items-center gap-2">
          <input type="checkbox" checked={juntos} onChange={(e) => setJuntos(e.target.checked)} className="h-4 w-4 accent-[#14934b]" />
          {quienes} también {c.choferes.length === 1 ? "se sube" : "se suben"} a ese camión
        </label>
      )}
      <BotonesCamion
        camiones={otros}
        pendiente={pendiente}
        onElegir={(id) => {
          const d = otros.find((x) => x.id === id)!;
          if (!confirm(`¿Pasar ${faltan === 1 ? "1 parada" : `${faltan} paradas`} de ${c.nombre} a ${d.nombre}?`)) return;
          setAbierto(false);
          correr(() => pasarHoja(c.id, id, fecha, juntos && c.choferes.length > 0));
        }}
      />
    </div>
  );
}
