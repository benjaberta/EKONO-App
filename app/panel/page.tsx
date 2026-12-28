import { Suspense } from "react";
import Link from "next/link";
import { supabaseAdmin } from "@/lib/supabaseServer";
import { exigirSesion } from "@/lib/sesion";
import { connection } from "next/server";
import { agruparPorDia, COLOR_ACCION, detalleItems, diaAR, diasDesde, ESTADOS, NOMBRE_ORIGEN, esDia, esEstado, estadoInfo, fechaCorta, hoyAR, pesos, sumarDias, tituloDia, tituloItems } from "@/lib/panel";
import { nombreTipoPedido, volquetesDe } from "@/lib/recambio";
import { esEtapaSuelo, ETAPAS_SUELO, etapaInfo, SUELO_ABIERTAS } from "@/lib/suelo";
import { salir } from "./actions";
import ListaSuelo from "./ListaSuelo";
import ActualizarSolo from "./ActualizarSolo";
import { estadoObradores } from "@/lib/inventario";

export default function PanelPage({ searchParams }: PageProps<"/panel">) {
  return (
    <Suspense fallback={<p className="text-suave">Cargando pedidos…</p>}>
      <ListaPedidos searchParams={searchParams} />
    </Suspense>
  );
}

type Fila = {
  id: string;
  codigo_publico: string;
  estado: string;
  tipo_cliente: string;
  razon_social: string | null;
  nombre_recibe: string;
  direccion: string;
  localidad: string | null;
  horario: string;
  fecha_propuesta: string | null;
  propuesta_respuesta: string | null;
  lugar_finde: string | null;
  fecha_solicitada: string;
  total_estimado: number | null;
  creado_en: string;
  comprobante_subido_en: string | null;
  lo_antes_posible: boolean;
  tipo: string;
  entregado_en: string | null;
  visto_en: string | null;
  origen: string;
  suelo_etapa: string | null;
  pedido_items: { servicio: string; descripcion: string | null; cantidad: number }[];
};

const SELECT =
  "id, codigo_publico, estado, tipo_cliente, razon_social, nombre_recibe, direccion, localidad, horario, fecha_solicitada, total_estimado, creado_en, comprobante_subido_en, fecha_propuesta, propuesta_respuesta, lugar_finde, lo_antes_posible, tipo, entregado_en, visto_en, origen, suelo_etapa, pedido_items(servicio, descripcion, cantidad)";

/** Historial: los días ya pasados quedan arriba en estos estados (lo más reciente primero). */
const HISTORIAL = new Set(["retirado", "rechazado"]);
const PASO = 200;

async function ListaPedidos({ searchParams }: { searchParams: PageProps<"/panel">["searchParams"] }) {
  await exigirSesion();
  const sp = await searchParams;
  await connection();
  const hoy = hoyAR();
  // Vista "Por día": todos los pedidos de una fecha de entrega, sea cual sea el estado.
  const dia = sp.vista === "dia" || esDia(sp.dia as string | undefined) ? (esDia(sp.dia as string | undefined) ? (sp.dia as string) : hoy) : null;
  // Pestaña de movimiento de suelo: gestión aparte, con sus etapas.
  const etapaSuelo = sp.vista === "suelo" ? (esEtapaSuelo(sp.etapa) ? sp.etapa : "para_llamar") : null;
  const filtro = typeof sp.estado === "string" && esEstado(sp.estado) ? sp.estado : "pendiente_de_aprobacion";
  const limite = Math.min(Math.max(Number(sp.limite) || PASO, PASO), 5000);
  // Pendientes es la bandeja de entrada: se ordena y agrupa por cuándo entró, lo nuevo arriba.
  const porIngreso = !dia && filtro === "pendiente_de_aprobacion";
  const ascendente = !HISTORIAL.has(filtro) && !porIngreso;

  const db = supabaseAdmin();
  const consulta = dia
    ? db.from("pedidos").select(SELECT).eq("fecha_solicitada", dia).or("suelo_etapa.is.null,suelo_etapa.in.(agendado,terminado)").order("creado_en", { ascending: true }).limit(500)
    : db
        .from("pedidos")
        .select(SELECT)
        .eq("estado", filtro)
        .is("suelo_etapa", null)
        // Se agrupa por fecha de entrega. A entregar: lo más próximo arriba. Retirados / rechazados: lo último arriba.
        .order(porIngreso ? "creado_en" : "fecha_solicitada", { ascending: ascendente })
        // Dentro del día: entregados, los que llevan más tiempo en obra primero; el resto, lo último que entró arriba.
        .order(filtro === "entregado" ? "entregado_en" : "creado_en", { ascending: filtro === "entregado", nullsFirst: true })
        .limit(limite);
  const [{ data, error }, conteos, { count: nuevos }, obradores, conteosSuelo, { count: nuevasSuelo }] = await Promise.all([
    consulta,
    Promise.all(
      ESTADOS.map(async (e) => {
        const { count } = await db.from("pedidos").select("id", { count: "exact", head: true }).eq("estado", e.id).is("suelo_etapa", null);
        return [e.id, count ?? 0] as const;
      }),
    ),
    db.from("pedidos").select("id", { count: "exact", head: true }).is("visto_en", null).is("suelo_etapa", null),
    estadoObradores(),
    Promise.all(
      ETAPAS_SUELO.map(async (e) => {
        const { count } = await db.from("pedidos").select("id", { count: "exact", head: true }).eq("suelo_etapa", e.id);
        return [e.id, count ?? 0] as const;
      }),
    ),
    db.from("pedidos").select("id", { count: "exact", head: true }).is("visto_en", null).not("suelo_etapa", "is", null),
  ]);
  const cuenta = Object.fromEntries(conteos);
  const cuentaSuelo: Record<string, number> = Object.fromEntries(conteosSuelo);
  const sueloAbiertas = SUELO_ABIERTAS.reduce((n, e) => n + (cuentaSuelo[e] ?? 0), 0);
  const pedidos = (etapaSuelo ? [] : (data ?? [])) as Fila[];
  const volquetesEnObra = !dia && filtro === "entregado" ? pedidos.reduce((n, p) => n + volquetesDe(p.pedido_items), 0) : 0;
  const grupos = agruparPorDia(pedidos, (p) => (porIngreso ? diaAR(p.creado_en) : p.fecha_solicitada.slice(0, 10)), dia ? true : ascendente);
  const hayMas = !dia && !etapaSuelo && pedidos.length >= limite;

  return (
    <>
      <ActualizarSolo nuevos={(nuevos ?? 0) + (nuevasSuelo ?? 0)} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-2xl font-extrabold uppercase">Pedidos</h1>
        <div className="flex w-full items-center gap-4 sm:w-auto">
          <Link href="/panel/nuevo" className="flex-1 rounded-xl bg-verde px-4 py-3 text-center font-display text-sm font-extrabold uppercase tracking-wide text-white sm:flex-none sm:py-2.5">
            + Cargar pedido
          </Link>
          <form action={salir}>
            <button className="text-sm font-semibold text-suave hover:text-texto">Salir</button>
          </form>
        </div>
      </div>

      {/* En el celular las pestañas van en grilla, todas a la vista; en la compu, en fila. */}
      <nav aria-label="Filtrar por estado" className="mt-4 grid grid-cols-3 gap-2 pb-2 sm:flex sm:flex-wrap">
        {ESTADOS.map((e) => {
          const activo = !dia && !etapaSuelo && e.id === filtro;
          return (
            <Link
              key={e.id}
              href={`/panel?estado=${e.id}`}
              aria-current={activo ? "page" : undefined}
              className={`rounded-xl border px-1 py-2 text-center text-[13px] font-semibold leading-tight transition sm:rounded-full sm:px-4 sm:text-sm ${
                activo ? "border-verde bg-verde text-white" : "border-borde bg-white hover:border-verde/50"
              }`}
            >
              <span className="block whitespace-nowrap sm:inline">{e.corto}</span>{" "}
              <span className={`text-base sm:text-sm ${activo ? "text-white/80" : "text-suave"}`}>{cuenta[e.id]}</span>
            </Link>
          );
        })}
        <Link
          href="/panel?vista=suelo"
          aria-current={etapaSuelo ? "page" : undefined}
          className={`col-span-2 rounded-xl border px-1 py-2 text-center text-[13px] font-semibold leading-tight transition sm:rounded-full sm:px-4 sm:text-sm ${
            etapaSuelo ? "border-tierra bg-tierra text-white" : "border-tierra/40 bg-white text-tierra hover:border-tierra"
          }`}
        >
          🚜 Movimiento de suelo <span className={`text-base sm:text-sm ${etapaSuelo ? "text-white/80" : ""}`}>{sueloAbiertas}</span>
        </Link>
        <Link
          href="/panel?vista=dia"
          aria-current={dia ? "page" : undefined}
          className={`flex items-center justify-center rounded-xl border px-1 py-2 text-center text-[13px] font-semibold leading-tight transition sm:rounded-full sm:px-4 sm:text-sm ${
            dia ? "border-verde bg-verde text-white" : "border-borde bg-white hover:border-verde/50"
          }`}
        >
          📅 Por día
        </Link>
      </nav>

      <Link
        href="/panel/obradores"
        className={`mt-3 flex items-center justify-between gap-3 rounded-xl border px-4 py-2.5 text-sm ${obradores.libres <= 0 ? "border-red-200 bg-red-50" : "border-borde bg-white hover:border-verde/50"}`}
      >
        <span className="font-semibold">Obradores</span>
        <span>
          <strong className={`font-display text-lg ${obradores.libres <= 0 ? "text-red-700" : "text-verde"}`}>{obradores.libres}</strong>{" "}
          <span className="text-suave">{obradores.libres === 1 ? "libre" : "libres"} · {obradores.previos + obradores.enObraApp} en obra ›</span>
        </span>
      </Link>

      {!!nuevasSuelo && !etapaSuelo && (
        <Link href="/panel?vista=suelo" className="mt-3 block rounded-xl bg-tierra px-4 py-3 font-semibold text-white">
          🚜 {nuevasSuelo === 1 ? "1 consulta nueva" : `${nuevasSuelo} consultas nuevas`} de movimiento de suelo → ver
        </Link>
      )}

      {!!nuevos && (dia || etapaSuelo || filtro !== "pendiente_de_aprobacion") && (
        <Link href="/panel?estado=pendiente_de_aprobacion" className="mt-3 block rounded-xl bg-verde px-4 py-3 font-semibold text-white">
          {nuevos === 1 ? "Hay 1 pedido nuevo" : `Hay ${nuevos} pedidos nuevos`} → ver pendientes
        </Link>
      )}

      {dia && (
        <div className="mt-4 rounded-2xl border border-borde bg-white p-3">
          <div className="flex items-center justify-between gap-2">
            <Link href={`/panel?dia=${sumarDias(dia, -1)}`} className="rounded-lg px-3 py-2 text-sm font-semibold text-suave hover:bg-fondo hover:text-texto" aria-label="Día anterior">
              ‹ {tituloDia(sumarDias(dia, -1), hoy)}
            </Link>
            <p className="text-center font-display text-lg font-extrabold uppercase">{tituloDia(dia, hoy)}</p>
            <Link href={`/panel?dia=${sumarDias(dia, 1)}`} className="rounded-lg px-3 py-2 text-sm font-semibold text-suave hover:bg-fondo hover:text-texto" aria-label="Día siguiente">
              {tituloDia(sumarDias(dia, 1), hoy)} ›
            </Link>
          </div>
          <form action="/panel" className="mt-2 flex flex-wrap items-center justify-center gap-2 text-sm">
            <label htmlFor="dia" className="text-suave">Ir a la fecha</label>
            <input id="dia" type="date" name="dia" defaultValue={dia} className="rounded-lg border border-borde px-2 py-1.5" />
            <button className="rounded-lg bg-verde px-3 py-1.5 font-semibold text-white">Ver</button>
            {dia !== hoy && (
              <Link href="/panel?vista=dia" className="font-semibold text-verde">Volver a hoy</Link>
            )}
          </form>
        </div>
      )}

      {etapaSuelo && <ListaSuelo etapa={etapaSuelo} cuenta={cuentaSuelo} />}

      {error && !etapaSuelo && <p role="alert" className="mt-6 text-error">No se pudieron cargar los pedidos.</p>}

      {!error && !etapaSuelo && pedidos.length === 0 && (
        <p className="mt-10 rounded-2xl border border-dashed border-borde bg-white p-8 text-center text-suave">
          {dia ? `No hay pedidos para entregar o retirar el ${fechaCorta(dia)}.` : <>No hay pedidos en «{estadoInfo(filtro).titulo}».</>}
        </p>
      )}

      {volquetesEnObra > 0 && (
        <p className="mt-4 rounded-xl bg-white px-4 py-3 font-semibold">
          {volquetesEnObra} {volquetesEnObra === 1 ? "volquete" : "volquetes"} en obra
        </p>
      )}

      {grupos.map(([fecha, lista]) => (
        <section key={fecha} className="mt-6" aria-label={tituloDia(fecha, hoy)}>
          {!dia && (
            <h2 className="mb-2 flex items-baseline justify-between gap-2 border-b border-borde pb-1">
              <span className="font-display text-lg font-extrabold uppercase">
                {tituloDia(fecha, hoy)}
                {["Hoy", "Ayer", "Mañana"].includes(tituloDia(fecha, hoy)) && (
                  <span className="ml-2 text-sm font-semibold normal-case text-suave">{fechaCorta(fecha)}</span>
                )}
              </span>
              {porIngreso ? (
                <span className="text-sm font-semibold text-suave">
                  {lista.length === 1 ? "entró 1 pedido" : `entraron ${lista.length} pedidos`}
                </span>
              ) : (
                <Link href={`/panel?dia=${fecha}`} className="text-sm font-semibold text-suave hover:text-verde">
                  {lista.length} {lista.length === 1 ? "pedido" : "pedidos"} · ver el día ›
                </Link>
              )}
            </h2>
          )}
          <ul className="space-y-3">
            {lista.map((p) => (
              <li key={p.id}>
                <Tarjeta p={p} conEstado={!!dia} />
              </li>
            ))}
          </ul>
        </section>
      ))}

      {hayMas && (
        <Link
          href={`/panel?estado=${filtro}&limite=${limite + PASO}`}
          className="mt-6 block rounded-xl border border-borde bg-white px-4 py-3 text-center font-semibold hover:border-verde/50"
        >
          {ascendente ? "Ver más días" : "Ver días anteriores"}
        </Link>
      )}
    </>
  );
}

/** Estado en singular para la etiqueta de cada pedido en la vista por día. */
const UNO: Record<string, string> = {
  pendiente_de_aprobacion: "Pendiente",
  aprobado_pago_anticipado: "Espera pago",
  entrega_confirmada: "A entregar",
  entregado: "Entregado",
  retirado: "Retirado",
  rechazado: "Rechazado",
};

/** Lo grande es lo que se necesita para trabajar: qué, cuándo, quién y dónde. El código va chico, abajo. */
function Tarjeta({ p, conEstado }: { p: Fila; conEstado: boolean }) {
  const etiqueta = "rounded px-1.5 py-0.5 text-xs font-bold uppercase";
  const dias = p.estado === "entregado" && p.entregado_en ? diasDesde(p.entregado_en) : null;
  const afuera = !!p.localidad && p.localidad !== "San Francisco";
  const detalle = detalleItems(p.pedido_items);
  return (
    <Link
      href={`/panel/${p.id}`}
      className={`block rounded-2xl border bg-white p-4 transition hover:border-verde/60 hover:shadow-sm ${p.visto_en ? "border-borde" : "border-verde ring-1 ring-verde"}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
            {p.tipo !== "nuevo" && <span className={`${etiqueta} ${COLOR_ACCION[p.tipo]}`}>{nombreTipoPedido(p.tipo)}</span>}
            <span className="font-display text-lg font-extrabold leading-tight">{tituloItems(p.pedido_items)}</span>
            {!p.visto_en && <span className={`${etiqueta} bg-verde text-white`}>Nuevo</span>}
          </p>
          {detalle && <p className="line-clamp-2 text-sm text-suave">{detalle}</p>}
        </div>
        <div className="shrink-0 text-right">
          {dias != null ? (
            <p className={`font-bold ${dias >= 7 ? "text-amber-800" : ""}`}>{dias === 0 ? "Entregado hoy" : `Hace ${dias === 1 ? "1 día" : `${dias} días`}`}</p>
          ) : p.lo_antes_posible && p.estado === "pendiente_de_aprobacion" ? (
            <p className="font-bold text-red-800">Lo antes posible</p>
          ) : (
            <p className="font-bold capitalize">{fechaCorta(p.fecha_solicitada)}</p>
          )}
          {dias == null && (p.horario === "manana" || p.horario === "tarde") && <p className="text-sm text-suave">{p.horario === "manana" ? "Por la mañana" : "Por la tarde"}</p>}
        </div>
      </div>

      <p className="mt-2 font-semibold">{p.tipo_cliente === "industrial" ? `🏭 ${p.razon_social ?? p.nombre_recibe}` : p.nombre_recibe}</p>
      <p>
        {p.direccion}, {afuera ? <strong className="text-amber-800">{p.localidad}</strong> : "San Francisco"}
      </p>

      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-sm">
        <span className="flex flex-wrap items-center gap-2">
          {conEstado && (
            <span className={`${etiqueta} ${p.suelo_etapa ? etapaInfo(p.suelo_etapa).color : estadoInfo(p.estado).color}`}>
              {p.suelo_etapa ? etapaInfo(p.suelo_etapa).titulo : (UNO[p.estado] ?? estadoInfo(p.estado).corto)}
            </span>
          )}
          {!p.suelo_etapa && p.pedido_items.some((i) => i.servicio === "movimiento_suelo") && <span className={`${etiqueta} bg-tierra/15 text-tierra`}>🚜 Coordinar suelo</span>}
          {p.estado === "pendiente_de_aprobacion" && p.fecha_propuesta && (
            <span className={`${etiqueta} ${p.propuesta_respuesta === "aceptada" ? "bg-emerald-100 text-emerald-900" : "bg-amber-100 text-amber-900"}`}>
              {p.propuesta_respuesta === "aceptada" ? "Aceptó nueva fecha" : p.propuesta_respuesta === "otra" ? "Pide otra fecha" : "Fecha propuesta"}
            </span>
          )}
          {p.lugar_finde && p.lugar_finde !== "no_finde" && <span className={`${etiqueta} bg-amber-100 text-amber-900`}>Fin de semana</span>}
          {afuera && <span className={`${etiqueta} bg-amber-100 text-amber-900`}>Fuera de SF · traslado</span>}
          {p.estado === "aprobado_pago_anticipado" && p.comprobante_subido_en && <span className={`${etiqueta} bg-emerald-100 text-emerald-900`}>Comprobante ✓</span>}
          <span className="text-xs text-suave">
            {p.codigo_publico}
            {p.origen !== "web" && ` · por ${NOMBRE_ORIGEN[p.origen]?.toLowerCase()}`}
          </span>
        </span>
        {p.total_estimado != null && <strong className="ml-auto">{p.tipo === "retiro" && !Number(p.total_estimado) ? "Sin cargo" : pesos(p.total_estimado)}</strong>}
      </div>
    </Link>
  );
}
