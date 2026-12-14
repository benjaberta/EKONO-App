import { Suspense } from "react";
import Link from "next/link";
import { supabaseAdmin } from "@/lib/supabaseServer";
import { exigirSesion } from "@/lib/sesion";
import { hoyArgentina } from "@/lib/guardarPedido";
import { pesos } from "@/lib/panel";
import { cargasEntre, mesValido, mesVecino, nombreMes, rangoMes, resumenGasoil, viajesEntre } from "@/lib/flota";
import { FormGasoil, TablaCargas } from "./Gasoil";

export default function FlotaPage({ searchParams }: PageProps<"/panel/flota">) {
  return (
    <Suspense fallback={<p className="text-suave">Cargando flota…</p>}>
      <Contenido searchParams={searchParams} />
    </Suspense>
  );
}

const VISTAS = [
  { id: "camiones", titulo: "Camiones" },
  { id: "viajes", titulo: "Viajes por chofer" },
  { id: "gasoil", titulo: "Gasoil" },
] as const;
type Vista = (typeof VISTAS)[number]["id"];

const caja = "rounded-2xl border border-borde bg-white";
const titulo = "text-xs font-extrabold uppercase tracking-widest text-verde";
const litros = (n: number) => `${n.toLocaleString("es-AR", { maximumFractionDigits: 0 })} L`;

async function Contenido({ searchParams }: { searchParams: PageProps<"/panel/flota">["searchParams"] }) {
  await exigirSesion();
  const sp = await searchParams;
  const vista: Vista = VISTAS.some((v) => v.id === sp.vista) ? (sp.vista as Vista) : "camiones";
  const hoy = hoyArgentina();
  const mes = mesValido(sp.mes) ? sp.mes : hoy.slice(0, 7);
  const { desde, hasta, dias } = rangoMes(mes);
  const db = supabaseAdmin();

  const [{ data: camiones }, { data: choferes }, viajes, cargas] = await Promise.all([
    db.from("camiones").select("id, nombre, patente, marca_modelo, anio, activo").order("activo", { ascending: false }).order("orden").order("creado_en"),
    db.from("choferes").select("id, nombre, camion_habitual_id, activo").order("creado_en"),
    viajesEntre(desde, hasta),
    cargasEntre(desde, hasta),
  ]);
  const listaCamiones = camiones ?? [];
  const listaChoferes = choferes ?? [];
  const nombreCamion = (id: string | null) => listaCamiones.find((c) => c.id === id)?.nombre ?? "—";
  const nombreChofer = (id: string | null) => listaChoferes.find((c) => c.id === id)?.nombre ?? null;

  const url = (v: Vista, m = mes) => `/panel/flota?vista=${v}${m !== hoy.slice(0, 7) ? `&mes=${m}` : ""}`;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold uppercase">Flota</h1>
          <p className="mt-1 text-sm text-suave">Camiones, viajes de cada chofer y cargas de gasoil.</p>
        </div>
        <div className="flex items-center gap-2 text-sm font-semibold">
          <Link href={url(vista, mesVecino(mes, -1))} className="rounded-full border border-borde bg-white px-3 py-2" aria-label="Mes anterior">←</Link>
          <span className="min-w-36 text-center">{nombreMes(mes)}</span>
          <Link href={url(vista, mesVecino(mes, 1))} className="rounded-full border border-borde bg-white px-3 py-2" aria-label="Mes siguiente">→</Link>
        </div>
      </div>

      <nav aria-label="Secciones de flota" className="flex gap-1 overflow-x-auto border-b border-borde">
        {VISTAS.map((v) => (
          <Link
            key={v.id}
            href={url(v.id)}
            aria-current={vista === v.id ? "page" : undefined}
            className={`whitespace-nowrap border-b-2 px-3 py-2.5 text-sm font-semibold ${vista === v.id ? "border-verde text-texto" : "border-transparent text-suave hover:text-texto"}`}
          >
            {v.titulo}
          </Link>
        ))}
      </nav>

      {!listaCamiones.length ? (
        <p className={`${caja} p-5`}>
          Todavía no hay camiones. Cargalos en <Link href="/panel/rutas/choferes" className="font-semibold text-verde">Hojas de ruta → Choferes y camiones</Link>.
        </p>
      ) : vista === "camiones" ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {listaCamiones.map((c) => {
            const v = viajes.filter((x) => x.camionId === c.id);
            const g = resumenGasoil(cargas.filter((x) => x.camionId === c.id));
            const habituales = listaChoferes.filter((ch) => ch.camion_habitual_id === c.id && ch.activo).map((ch) => ch.nombre);
            return (
              <Link key={c.id} href={`/panel/flota/${c.id}${mes !== hoy.slice(0, 7) ? `?mes=${mes}` : ""}`} className={`${caja} block p-5 transition hover:border-verde ${c.activo ? "" : "opacity-60"}`}>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="font-display text-lg font-extrabold uppercase">{c.nombre}</h2>
                    <p className="text-sm text-suave">{[c.patente, c.marca_modelo, c.anio].filter(Boolean).join(" · ") || "Sin datos cargados"}</p>
                  </div>
                  <span className={`rounded-full px-2 py-0.5 text-[11px] font-extrabold ${c.activo ? "bg-emerald-100 text-emerald-900" : "bg-zinc-200 text-zinc-700"}`}>{c.activo ? "ACTIVO" : "DE BAJA"}</span>
                </div>
                <p className="mt-1 text-sm">Chofer: <strong>{habituales.join(" y ") || "—"}</strong></p>
                <dl className="mt-4 grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-xl bg-[#f5f8f5] p-2"><dt className="text-[11px] text-suave">Viajes hoy</dt><dd className="text-xl font-extrabold">{v.filter((x) => x.fecha === hoy).length}</dd></div>
                  <div className="rounded-xl bg-[#f5f8f5] p-2"><dt className="text-[11px] text-suave">Viajes del mes</dt><dd className="text-xl font-extrabold">{v.length}</dd></div>
                  <div className="rounded-xl bg-[#f5f8f5] p-2"><dt className="text-[11px] text-suave">Gasoil del mes</dt><dd className="text-xl font-extrabold">{litros(g.litros)}</dd></div>
                </dl>
                <p className="mt-2 text-xs text-suave">
                  {g.importe ? `${pesos(g.importe)} en gasoil` : "Sin importes de gasoil"}
                  {g.consumo ? ` · ${g.consumo.toFixed(1)} L/100 km` : ""}
                </p>
              </Link>
            );
          })}
        </div>
      ) : vista === "viajes" ? (
        <ViajesPorChofer viajes={viajes} choferes={listaChoferes} dias={dias} mes={mes} hoy={hoy} />
      ) : (
        <div className="space-y-5">
          <section className={`${caja} p-5`}>
            <h2 className={titulo}>Anotar carga</h2>
            <div className="mt-3">
              <FormGasoil
                camiones={listaCamiones.filter((c) => c.activo).map((c) => ({ id: c.id, nombre: c.nombre }))}
                choferes={listaChoferes.filter((c) => c.activo).map((c) => ({ id: c.id, nombre: c.nombre }))}
                hoy={hoy}
              />
            </div>
          </section>
          <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {listaCamiones.map((c) => {
              const g = resumenGasoil(cargas.filter((x) => x.camionId === c.id));
              if (!g.cargas && !c.activo) return null;
              return (
                <div key={c.id} className={`${caja} p-4`}>
                  <p className="font-display font-extrabold uppercase">{c.nombre}</p>
                  <p className="mt-1 text-2xl font-extrabold">{litros(g.litros)}</p>
                  <p className="text-sm text-suave">{pesos(g.importe || null)} · {g.cargas} {g.cargas === 1 ? "carga" : "cargas"}</p>
                  <p className="mt-1 text-xs text-suave">{g.consumo ? `${g.km?.toLocaleString("es-AR")} km · ${g.consumo.toFixed(1)} L/100 km` : "Cargá los km para ver el consumo"}</p>
                </div>
              );
            })}
          </section>
          <section className={caja}>
            <h2 className={`${titulo} px-4 pt-4`}>Cargas de {nombreMes(mes)}</h2>
            <div className="mt-2">
              <TablaCargas
                cargas={cargas.map((c) => ({ ...c, camion: nombreCamion(c.camionId), chofer: nombreChofer(c.choferId) }))}
              />
            </div>
          </section>
        </div>
      )}
    </div>
  );
}

function ViajesPorChofer({ viajes, choferes, dias, mes, hoy }: { viajes: Awaited<ReturnType<typeof viajesEntre>>; choferes: { id: string; nombre: string; activo: boolean }[]; dias: number; mes: string; hoy: string }) {
  // Columnas: cada chofer con viajes o activo, y "Desde el panel" si hubo paradas marcadas en la oficina.
  const columnas = choferes.filter((c) => c.activo || viajes.some((v) => v.choferId === c.id));
  const sinChofer = viajes.some((v) => !v.choferId || !columnas.some((c) => c.id === v.choferId));
  const hastaDia = mes === hoy.slice(0, 7) ? Number(hoy.slice(8, 10)) : mes < hoy.slice(0, 7) ? dias : 0;
  const filas = Array.from({ length: hastaDia }, (_, i) => `${mes}-${String(i + 1).padStart(2, "0")}`).reverse();
  const cuenta = (fecha: string | null, chofer: string | null | "sin") =>
    viajes.filter((v) => (fecha ? v.fecha === fecha : true) && (chofer === "sin" ? !v.choferId || !columnas.some((c) => c.id === v.choferId) : chofer ? v.choferId === chofer : true)).length;
  // Acumulado del mes hasta cada día (las filas van del día más nuevo al 1°).
  const acumuladoAl = (fecha: string) => viajes.filter((v) => v.fecha <= fecha).length;

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {columnas.map((c) => (
          <div key={c.id} className={`${caja} p-4`}>
            <p className="font-semibold">{c.nombre}</p>
            <p className="mt-1 text-3xl font-extrabold">{cuenta(null, c.id)}</p>
            <p className="text-sm text-suave">viajes en el mes{hastaDia && mes === hoy.slice(0, 7) ? ` · hoy ${cuenta(hoy, c.id)}` : ""}</p>
          </div>
        ))}
        <div className={`${caja} bg-emerald-50 p-4`}>
          <p className="font-semibold">Total</p>
          <p className="mt-1 text-3xl font-extrabold">{viajes.length}</p>
          <p className="text-sm text-suave">viajes en el mes</p>
        </div>
      </div>

      <section className={caja}>
        <div className="px-4 pt-4">
          <h2 className={titulo}>Día por día</h2>
          <p className="mt-1 text-xs text-suave">Cada entrega, recambio o retiro marcado como hecho cuenta como un viaje. El acumulado suma desde el 1° del mes.</p>
        </div>
        {!filas.length ? (
          <p className="p-4 text-sm text-suave">Este mes todavía no empezó.</p>
        ) : (
          <div className="mt-2 overflow-x-auto">
            <table className="w-full min-w-[480px] text-sm">
              <thead className="bg-[#f5f8f5] text-xs uppercase tracking-wide text-suave">
                <tr>
                  <th className="px-4 py-2 text-left">Día</th>
                  {columnas.map((c) => <th key={c.id} className="px-4 py-2 text-right">{c.nombre}</th>)}
                  {sinChofer && <th className="px-4 py-2 text-right">Desde el panel</th>}
                  <th className="px-4 py-2 text-right">Total</th>
                  <th className="px-4 py-2 text-right">Acumulado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-borde">
                {filas.map((f) => {
                  const total = cuenta(f, null);
                  return (
                    <tr key={f} className={total ? "" : "text-suave"}>
                      <td className="whitespace-nowrap px-4 py-2 capitalize">{new Date(`${f}T12:00:00`).toLocaleDateString("es-AR", { weekday: "short", day: "numeric" })}</td>
                      {columnas.map((c) => <td key={c.id} className="px-4 py-2 text-right">{cuenta(f, c.id) || "·"}</td>)}
                      {sinChofer && <td className="px-4 py-2 text-right">{cuenta(f, "sin") || "·"}</td>}
                      <td className="px-4 py-2 text-right font-bold">{total || "·"}</td>
                      <td className="px-4 py-2 text-right text-suave">{acumuladoAl(f)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
