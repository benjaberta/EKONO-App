import { Suspense } from "react";
import Link from "next/link";
import { supabaseAdmin } from "@/lib/supabaseServer";
import { exigirSesion } from "@/lib/sesion";
import { cantidadItem, diasDesde, ESTADOS, NOMBRE_ORIGEN, esEstado, estadoInfo, fechaCorta, NOMBRE_ITEM, pesos } from "@/lib/panel";
import { nombreTipoPedido, volquetesDe } from "@/lib/recambio";
import { salir } from "./actions";
import ActualizarSolo from "./ActualizarSolo";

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
  localidad: string | null;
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
  pedido_items: { servicio: string; cantidad: number }[];
};

async function ListaPedidos({ searchParams }: { searchParams: PageProps<"/panel">["searchParams"] }) {
  await exigirSesion();
  const sp = await searchParams;
  const filtro = typeof sp.estado === "string" && esEstado(sp.estado) ? sp.estado : "pendiente_de_aprobacion";

  const db = supabaseAdmin();
  const [{ data, error }, conteos, { count: nuevos }] = await Promise.all([
    db
      .from("pedidos")
      .select("id, codigo_publico, estado, tipo_cliente, razon_social, nombre_recibe, localidad, fecha_solicitada, total_estimado, creado_en, comprobante_subido_en, fecha_propuesta, propuesta_respuesta, lugar_finde, lo_antes_posible, tipo, entregado_en, visto_en, origen, pedido_items(servicio, cantidad)")
      .eq("estado", filtro)
      // A entregar: por fecha. Entregados: los que llevan más días primero. El resto: lo último arriba.
      .order(filtro === "entrega_confirmada" ? "fecha_solicitada" : filtro === "entregado" ? "entregado_en" : "creado_en", {
        ascending: filtro === "entrega_confirmada" || filtro === "entregado",
        nullsFirst: true,
      })
      .limit(200),
    Promise.all(
      ESTADOS.map(async (e) => {
        const { count } = await db.from("pedidos").select("id", { count: "exact", head: true }).eq("estado", e.id);
        return [e.id, count ?? 0] as const;
      }),
    ),
    db.from("pedidos").select("id", { count: "exact", head: true }).is("visto_en", null),
  ]);
  const cuenta = Object.fromEntries(conteos);
  const pedidos = (data ?? []) as Fila[];
  const volquetesEnObra = filtro === "entregado" ? pedidos.reduce((n, p) => n + volquetesDe(p.pedido_items), 0) : 0;
  const dias = diasDesde;

  return (
    <>
      <ActualizarSolo nuevos={nuevos ?? 0} />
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
          const activo = e.id === filtro;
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
      </nav>

      {!!nuevos && filtro !== "pendiente_de_aprobacion" && (
        <Link href="/panel?estado=pendiente_de_aprobacion" className="mt-3 block rounded-xl bg-verde px-4 py-3 font-semibold text-white">
          {nuevos === 1 ? "Hay 1 pedido nuevo" : `Hay ${nuevos} pedidos nuevos`} → ver pendientes
        </Link>
      )}

      {error && <p role="alert" className="mt-6 text-error">No se pudieron cargar los pedidos.</p>}

      {!error && pedidos.length === 0 && (
        <p className="mt-10 rounded-2xl border border-dashed border-borde bg-white p-8 text-center text-suave">
          No hay pedidos en «{estadoInfo(filtro).titulo}».
        </p>
      )}

      {volquetesEnObra > 0 && (
        <p className="mt-4 rounded-xl bg-white px-4 py-3 font-semibold">
          {volquetesEnObra} {volquetesEnObra === 1 ? "volquete" : "volquetes"} en obra
        </p>
      )}

      <ul className="mt-4 space-y-3">
        {pedidos.map((p) => (
          <li key={p.id}>
            <Link
              href={`/panel/${p.id}`}
              className={`block rounded-2xl border bg-white p-4 transition hover:border-verde/60 hover:shadow-sm ${p.visto_en ? "border-borde" : "border-verde ring-1 ring-verde"}`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="flex items-center gap-2">
                  <span className="font-display font-extrabold tracking-wide">{p.codigo_publico}</span>
                  {!p.visto_en && <span className="rounded bg-verde px-1.5 py-0.5 text-xs font-bold uppercase text-white">Nuevo</span>}
                  {p.estado === "pendiente_de_aprobacion" && p.fecha_propuesta && (
                    <span className={`rounded px-1.5 py-0.5 text-xs font-bold uppercase ${p.propuesta_respuesta === "aceptada" ? "bg-emerald-100 text-emerald-900" : "bg-amber-100 text-amber-900"}`}>
                      {p.propuesta_respuesta === "aceptada" ? "Aceptó nueva fecha" : p.propuesta_respuesta === "otra" ? "Pide otra fecha" : "Fecha propuesta"}
                    </span>
                  )}
                  {p.lugar_finde && p.lugar_finde !== "no_finde" && (
                    <span className="rounded bg-amber-100 px-1.5 py-0.5 text-xs font-bold uppercase text-amber-900">Fin de semana</span>
                  )}
                  {p.localidad && p.localidad !== "San Francisco" && (
                    <span className="rounded bg-amber-100 px-1.5 py-0.5 text-xs font-bold uppercase text-amber-900">Fuera de SF · traslado</span>
                  )}
                  {p.tipo !== "nuevo" && (
                    <span className="rounded bg-violet-100 px-1.5 py-0.5 text-xs font-bold uppercase text-violet-900">{nombreTipoPedido(p.tipo)}</span>
                  )}
                </span>
                <span className="flex items-center gap-2 text-sm text-suave">
                  {p.estado === "aprobado_pago_anticipado" && p.comprobante_subido_en && (
                    <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-900">Comprobante ✓</span>
                  )}
                  {p.estado === "entregado" && p.entregado_en ? (
                    <span className={(dias(p.entregado_en) ?? 0) >= 7 ? "font-semibold text-amber-800" : ""}>
                      {dias(p.entregado_en) === 0 ? "Entregado hoy" : `Entregado hace ${dias(p.entregado_en) === 1 ? "1 día" : `${dias(p.entregado_en)} días`}`}
                    </span>
                  ) : p.lo_antes_posible && p.estado === "pendiente_de_aprobacion" ? (
                    <span className="font-semibold text-red-800">Lo antes posible</span>
                  ) : (
                    <>{p.tipo === "retiro" ? "Retiro" : "Entrega"} {fechaCorta(p.fecha_solicitada)}</>
                  )}
                </span>
              </div>
              <p className="mt-1 font-semibold">
                {p.pedido_items.map((i) => `${cantidadItem(i.cantidad)}${NOMBRE_ITEM[i.servicio] ?? i.servicio}`).join(" + ")}
              </p>
              <div className="mt-1 flex flex-wrap items-center justify-between gap-2 text-sm text-suave">
                <span>
                  {p.tipo_cliente === "industrial" ? `🏭 ${p.razon_social}` : p.nombre_recibe} · {p.localidad ?? "San Francisco"}
                  {p.origen !== "web" && <> · por {NOMBRE_ORIGEN[p.origen]?.toLowerCase()}</>}
                </span>
                <span className="font-semibold text-texto">{pesos(p.total_estimado)}</span>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
