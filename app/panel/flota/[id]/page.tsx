import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { supabaseAdmin } from "@/lib/supabaseServer";
import { exigirSesion } from "@/lib/sesion";
import { hoyArgentina } from "@/lib/guardarPedido";
import { NOMBRE_ITEM, fechaCorta, pesos } from "@/lib/panel";
import { ACCION } from "@/lib/rutas";
import { cargasEntre, mesValido, mesVecino, nombreMes, rangoMes, resumenGasoil, viajesEntre } from "@/lib/flota";
import { FormGasoil, TablaCargas } from "../Gasoil";
import EditarCamion from "./EditarCamion";

export default function CamionPage({ params, searchParams }: PageProps<"/panel/flota/[id]">) {
  return (
    <Suspense fallback={<p className="text-suave">Cargando camión…</p>}>
      <Contenido params={params} searchParams={searchParams} />
    </Suspense>
  );
}

const PESTAÑAS = [
  { id: "resumen", titulo: "Resumen" },
  { id: "viajes", titulo: "Viajes" },
  { id: "gasoil", titulo: "Gasoil" },
  { id: "mantenimiento", titulo: "Mantenimiento" },
] as const;
type Pestaña = (typeof PESTAÑAS)[number]["id"];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const caja = "rounded-2xl border border-borde bg-white";

async function Contenido({ params, searchParams }: { params: PageProps<"/panel/flota/[id]">["params"]; searchParams: PageProps<"/panel/flota/[id]">["searchParams"] }) {
  await exigirSesion();
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  if (!UUID.test(id)) notFound();
  const tab: Pestaña = PESTAÑAS.some((p) => p.id === sp.tab) ? (sp.tab as Pestaña) : "resumen";
  const hoy = hoyArgentina();
  const mes = mesValido(sp.mes) ? sp.mes : hoy.slice(0, 7);
  const { desde, hasta } = rangoMes(mes);
  const db = supabaseAdmin();

  const [{ data: c }, { data: choferes }, viajes, cargas, { data: ultimaCarga }] = await Promise.all([
    db.from("camiones").select("id, nombre, patente, marca_modelo, anio, notas, activo").eq("id", id).maybeSingle(),
    db.from("choferes").select("id, nombre, camion_habitual_id, activo").order("creado_en"),
    viajesEntre(desde, hasta, id),
    cargasEntre(desde, hasta, id),
    db.from("cargas_gasoil").select("km, fecha").eq("camion_id", id).not("km", "is", null).order("km", { ascending: false }).limit(1).maybeSingle(),
  ]);
  if (!c) notFound();
  const listaChoferes = choferes ?? [];
  const nombreChofer = (cid: string | null) => listaChoferes.find((x) => x.id === cid)?.nombre ?? null;
  const habituales = listaChoferes.filter((x) => x.camion_habitual_id === id && x.activo).map((x) => x.nombre);
  const g = resumenGasoil(cargas);
  const url = (t: Pestaña, m = mes) => `/panel/flota/${id}?tab=${t}${m !== hoy.slice(0, 7) ? `&mes=${m}` : ""}`;

  const tarjeta = (titulo: string, valor: string, detalle?: string) => (
    <div className={`${caja} p-5`}>
      <p className="text-sm text-suave">{titulo}</p>
      <p className="mt-1 text-3xl font-extrabold">{valor}</p>
      {detalle && <p className="mt-1 text-xs text-suave">{detalle}</p>}
    </div>
  );

  return (
    <div className="space-y-5">
      <Link href="/panel/flota" className="text-sm font-semibold text-verde">← Volver a la flota</Link>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-4">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-3xl" aria-hidden>🚛</span>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-2xl font-extrabold uppercase">{c.nombre}</h1>
              <span className={`rounded-full px-2 py-0.5 text-[11px] font-extrabold ${c.activo ? "bg-emerald-100 text-emerald-900" : "bg-zinc-200 text-zinc-700"}`}>{c.activo ? "● ACTIVO" : "DE BAJA"}</span>
            </div>
            <p className="text-sm text-suave">
              {[c.patente, c.marca_modelo, c.anio].filter(Boolean).join(" · ") || "Sin datos cargados"} · Chofer: <strong className="text-texto">{habituales.join(" y ") || "—"}</strong>
            </p>
          </div>
        </div>
        <EditarCamion id={id} datos={{ nombre: c.nombre, patente: c.patente ?? "", marcaModelo: c.marca_modelo ?? "", anio: c.anio ? String(c.anio) : "", notas: c.notas ?? "" }} />
      </div>
      {c.notas && <p className="rounded-xl bg-white px-4 py-3 text-sm text-suave">{c.notas}</p>}

      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-borde">
        <nav aria-label="Secciones del camión" className="flex gap-1 overflow-x-auto">
          {PESTAÑAS.map((p) => (
            <Link key={p.id} href={url(p.id)} aria-current={tab === p.id ? "page" : undefined} className={`whitespace-nowrap border-b-2 px-3 py-2.5 text-sm font-semibold ${tab === p.id ? "border-verde text-texto" : "border-transparent text-suave hover:text-texto"}`}>
              {p.titulo}
              {p.id === "viajes" ? ` (${viajes.length})` : p.id === "gasoil" ? ` (${cargas.length})` : ""}
            </Link>
          ))}
        </nav>
        {tab !== "mantenimiento" && (
          <div className="flex items-center gap-2 pb-2 text-sm font-semibold">
            <Link href={url(tab, mesVecino(mes, -1))} className="rounded-full border border-borde bg-white px-3 py-1.5" aria-label="Mes anterior">←</Link>
            <span className="min-w-32 text-center">{nombreMes(mes)}</span>
            <Link href={url(tab, mesVecino(mes, 1))} className="rounded-full border border-borde bg-white px-3 py-1.5" aria-label="Mes siguiente">→</Link>
          </div>
        )}
      </div>

      {tab === "resumen" && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {tarjeta("Viajes del mes", String(viajes.length), mes === hoy.slice(0, 7) ? `Hoy: ${viajes.filter((v) => v.fecha === hoy).length}` : undefined)}
          {tarjeta("Gasoil del mes", `${g.litros.toLocaleString("es-AR", { maximumFractionDigits: 0 })} L`, `${g.cargas} ${g.cargas === 1 ? "carga" : "cargas"}`)}
          {tarjeta("Gastado en gasoil", g.importe ? pesos(g.importe) : "$ 0")}
          {tarjeta("Consumo", g.consumo ? `${g.consumo.toFixed(1)} L/100 km` : "—", g.km ? `${g.km.toLocaleString("es-AR")} km en el mes` : "Cargá los km del tablero en cada carga")}
          {tarjeta("Último km registrado", ultimaCarga?.km != null ? ultimaCarga.km.toLocaleString("es-AR") : "—", ultimaCarga ? `Carga del ${fechaCorta(ultimaCarga.fecha)}` : undefined)}
          {tarjeta("Próximo service", "—", "Se va a ver cuando sumemos mantenimiento")}
        </div>
      )}

      {tab === "viajes" && (
        <section className={caja}>
          <div className="px-4 pt-4">
            <h2 className="font-semibold">Viajes de {c.nombre}</h2>
            <p className="text-xs text-suave">Entregas, recambios y retiros marcados como hechos. Se arman desde Hojas de ruta.</p>
          </div>
          {!viajes.length ? (
            <p className="p-4 text-sm text-suave">No hay viajes en {nombreMes(mes)}.</p>
          ) : (
            <div className="mt-2 overflow-x-auto">
              <table className="w-full min-w-[560px] text-sm">
                <thead className="bg-[#f5f8f5] text-left text-xs uppercase tracking-wide text-suave">
                  <tr><th className="px-4 py-2">Fecha</th><th className="px-4 py-2">Qué</th><th className="px-4 py-2">Dirección · cliente</th><th className="px-4 py-2">Chofer</th><th className="px-4 py-2">Pedido</th></tr>
                </thead>
                <tbody className="divide-y divide-borde">
                  {viajes.map((v) => (
                    <tr key={v.id}>
                      <td className="whitespace-nowrap px-4 py-2 capitalize">{fechaCorta(v.fecha)}</td>
                      <td className="px-4 py-2"><span className="text-xs font-extrabold">{ACCION[v.tipo] ?? "ENTREGA"}</span> · {v.items.map((i) => `${i.cantidad > 1 ? `${i.cantidad}× ` : ""}${NOMBRE_ITEM[i.servicio] ?? i.servicio}`).join(" + ")}</td>
                      <td className="px-4 py-2">{v.direccion} <span className="text-suave">· {v.cliente}</span></td>
                      <td className="px-4 py-2">{nombreChofer(v.choferId) ?? <span className="text-suave">Panel</span>}</td>
                      <td className="px-4 py-2"><Link href={`/panel/${v.id}`} className="font-semibold text-verde">{v.codigo}</Link></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {tab === "gasoil" && (
        <div className="space-y-4">
          {c.activo && (
            <section className={`${caja} p-5`}>
              <h2 className="text-xs font-extrabold uppercase tracking-widest text-verde">Anotar carga</h2>
              <div className="mt-3">
                <FormGasoil camiones={[{ id, nombre: c.nombre }]} choferes={listaChoferes.filter((x) => x.activo).map((x) => ({ id: x.id, nombre: x.nombre }))} hoy={hoy} camionFijo={id} />
              </div>
            </section>
          )}
          <section className={caja}>
            <TablaCargas mostrarCamion={false} cargas={cargas.map((x) => ({ ...x, camion: c.nombre, chofer: nombreChofer(x.choferId) }))} />
          </section>
        </div>
      )}

      {tab === "mantenimiento" && (
        <section className={`${caja} p-6`}>
          <h2 className="font-display text-lg font-extrabold uppercase">Mantenimiento</h2>
          <p className="mt-1 text-suave">Esta sección queda lista para sumar más adelante:</p>
          <ul className="mt-3 list-disc space-y-1 pl-5 text-sm">
            <li>Services y arreglos: fecha, km, taller, qué se hizo y cuánto costó.</li>
            <li>Aviso de próximo service por km o por fecha (con los km de las cargas de gasoil).</li>
            <li>Vencimientos: seguro, VTV, patente, matafuego.</li>
            <li>Cubiertas y gasto total de mantenimiento por mes.</li>
          </ul>
        </section>
      )}
    </div>
  );
}
