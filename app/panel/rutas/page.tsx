import { Suspense } from "react";
import Link from "next/link";
import { supabaseAdmin } from "@/lib/supabaseServer";
import { exigirSesion } from "@/lib/sesion";
import { hoyArgentina } from "@/lib/guardarPedido";
import type { Parada } from "@/lib/rutas";
import { estaAbierto, type Seguimiento, volquetesQueQuedan } from "@/lib/seguimiento";
import { diasDesde } from "@/lib/panel";
import HojaDeRuta, { type CamionDia, type EnObra, type Pendiente } from "./HojaDeRuta";
import ActualizarSolo from "../ActualizarSolo";

export default function RutasPage({ searchParams }: PageProps<"/panel/rutas">) {
  return (
    <Suspense fallback={<p className="text-suave">Cargando hojas de ruta…</p>}>
      <Contenido searchParams={searchParams} />
    </Suspense>
  );
}

const CAMPOS =
  "id, codigo_publico, codigo_corto, tipo, estado, direccion, localidad, indicaciones, ubicacion_volquete, latitud, longitud, nombre_recibe, razon_social, whatsapp, forma_pago, total_estimado, horario, fecha_solicitada, lo_antes_posible, camion_id, ruta_fecha, ruta_orden, cobrado_monto, problema, pedido_items(servicio, descripcion, cantidad)";

type Fila = {
  id: string;
  codigo_publico: string;
  codigo_corto: string;
  tipo: string;
  estado: string;
  direccion: string;
  localidad: string | null;
  indicaciones: string | null;
  ubicacion_volquete: string | null;
  latitud: number | null;
  longitud: number | null;
  nombre_recibe: string;
  razon_social: string | null;
  whatsapp: string;
  forma_pago: string;
  total_estimado: number | null;
  horario: string;
  fecha_solicitada: string;
  lo_antes_posible: boolean;
  camion_id: string | null;
  ruta_fecha: string | null;
  ruta_orden: number | null;
  cobrado_monto: number | null;
  problema: string | null;
  pedido_items: { servicio: string; descripcion: string | null; cantidad: number }[];
};

type FilaObra = Pick<Fila, "id" | "codigo_corto" | "direccion" | "localidad" | "ubicacion_volquete" | "nombre_recibe" | "razon_social"> & {
  entregado_en: string | null;
  pedido_items: { servicio: string; cantidad: number }[];
  seguimientos: Seguimiento[];
};

const aParada = (f: Fila): Parada => ({
  id: f.id,
  codigo: f.codigo_publico,
  corto: f.codigo_corto,
  tipo: f.tipo,
  estado: f.estado,
  direccion: f.direccion,
  localidad: f.localidad,
  indicaciones: f.indicaciones,
  ubicacionVolquete: f.ubicacion_volquete,
  latitud: f.latitud,
  longitud: f.longitud,
  nombre: f.razon_social ? `${f.razon_social} (${f.nombre_recibe})` : f.nombre_recibe,
  whatsapp: f.whatsapp,
  formaPago: f.forma_pago,
  total: f.total_estimado,
  horario: f.horario,
  items: f.pedido_items.map((i) => ({ servicio: i.servicio, descripcion: i.descripcion ?? "", cantidad: i.cantidad })),
  cobrado: f.cobrado_monto == null ? null : Number(f.cobrado_monto),
  problema: f.problema,
});

async function Contenido({ searchParams }: { searchParams: PageProps<"/panel/rutas">["searchParams"] }) {
  await exigirSesion();
  const sp = await searchParams;
  const hoy = hoyArgentina();
  const fecha = typeof sp.fecha === "string" && /^\d{4}-\d{2}-\d{2}$/.test(sp.fecha) ? sp.fecha : hoy;
  const db = supabaseAdmin();

  const [{ data: camiones }, { data: choferes }, { data: dotaciones }, { data: delDia }, { data: sinAsignar }, { data: entregados }] = await Promise.all([
    db.from("camiones").select("id, nombre").eq("activo", true).order("orden").order("creado_en"),
    db.from("choferes").select("id, nombre, whatsapp, camion_habitual_id, acceso_hash").eq("activo", true).order("creado_en"),
    db.from("dotaciones").select("chofer_id, camion_id").eq("fecha", fecha),
    db.from("pedidos").select(CAMPOS).eq("ruta_fecha", fecha).order("ruta_orden").returns<Fila[]>(),
    // Todo lo que falta asignar (entregas, recambios y retiros), sea para el día que sea: muchas veces se
    // decide el día antes o en el mismo día, así que no depende del día elegido.
    db
      .from("pedidos")
      .select(CAMPOS)
      .eq("estado", "entrega_confirmada")
      .is("suelo_etapa", null) // movimiento de suelo no va en los camiones de reparto
      // También lo que quedó sin entregar en la hoja de un día anterior: vuelve para asignarlo de nuevo.
      .or(`ruta_fecha.is.null,ruta_fecha.lt.${hoy}`)
      .order("fecha_solicitada")
      .returns<Fila[]>(),
    // Volquetes en obra, para programar su retiro: los que hace más que están, primero.
    db
      .from("pedidos")
      .select("id, codigo_corto, direccion, localidad, ubicacion_volquete, nombre_recibe, razon_social, entregado_en, pedido_items(servicio, cantidad), seguimientos:pedidos!pedido_origen_id(id, codigo_publico, tipo, estado, pedido_items(servicio, cantidad))")
      .eq("estado", "entregado")
      .is("suelo_etapa", null)
      .neq("tipo", "retiro")
      .order("entregado_en")
      .limit(500)
      .returns<FilaObra[]>(),
  ]);
  const resaltar = typeof sp.pedido === "string" ? sp.pedido : null;
  const primero = <T extends { id: string }>(l: T[]) => [...l.filter((x) => x.id === resaltar), ...l.filter((x) => x.id !== resaltar)];
  const enObra: EnObra[] = (entregados ?? [])
    .filter((f) => !f.seguimientos.some(estaAbierto))
    .map((f) => ({
      id: f.id,
      codigo: f.codigo_corto,
      direccion: f.direccion,
      localidad: f.localidad,
      enLaCalle: f.ubicacion_volquete === "calle",
      nombre: f.razon_social ? `${f.razon_social} (${f.nombre_recibe})` : f.nombre_recibe,
      volquetes: volquetesQueQuedan(f.pedido_items, f.seguimientos),
      dias: diasDesde(f.entregado_en),
    }))
    .filter((o) => o.volquetes > 0);

  // Quién va en cada camión ese día: lo cargado para esa fecha; si para un camión no se cargó nada,
  // sus choferes de siempre que no estén ese día en otro camión.
  const dot = dotaciones ?? [];
  const ocupado = new Set(dot.map((d) => d.chofer_id));
  const equipo: CamionDia[] = (camiones ?? []).map((c) => ({
    id: c.id,
    nombre: c.nombre,
    choferes: (choferes ?? [])
      .filter((ch) =>
        dot.some((d) => d.camion_id === c.id)
          ? dot.some((d) => d.camion_id === c.id && d.chofer_id === ch.id)
          : ch.camion_habitual_id === c.id && !ocupado.has(ch.id),
      )
      .map((ch) => ({ id: ch.id, nombre: ch.nombre, whatsapp: ch.whatsapp, conApp: ch.acceso_hash != null })),
    paradas: (delDia ?? []).filter((p) => p.camion_id === c.id).map(aParada),
  }));
  const pendientes: Pendiente[] = (sinAsignar ?? []).map((f) => ({
    ...aParada(f),
    fecha: f.fecha_solicitada,
    loAntesPosible: f.lo_antes_posible,
    sinEntregar: f.ruta_fecha ? { fecha: f.ruta_fecha, camion: (camiones ?? []).find((c) => c.id === f.camion_id)?.nombre ?? null } : null,
    atrasado: !f.lo_antes_posible && f.fecha_solicitada < hoy,
  }));

  return (
    <div className="space-y-5">
      <ActualizarSolo nuevos={0} />
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold uppercase">Hojas de ruta</h1>
          <p className="mt-1 text-sm text-suave">Asigná las entregas y los retiros a cada camión y ordená la recorrida.</p>
        </div>
        <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm font-semibold text-verde">
          <Link href="/panel/planilla">Planilla municipal →</Link>
          <Link href="/panel/rutas/choferes">Choferes y camiones →</Link>
        </div>
      </div>
      {!(camiones ?? []).length ? (
        <p className="rounded-2xl border border-borde bg-white p-5">
          Primero cargá los camiones y los choferes en <Link href="/panel/rutas/choferes" className="font-semibold text-verde">Choferes y camiones</Link>.
        </p>
      ) : (
        <HojaDeRuta
          fecha={fecha}
          hoy={hoy}
          camiones={equipo}
          pendientes={primero(pendientes)}
          enObra={primero(enObra)}
          resaltar={resaltar}
          choferes={(choferes ?? []).map((c) => ({ id: c.id, nombre: c.nombre, whatsapp: c.whatsapp, conApp: c.acceso_hash != null }))}
        />
      )}
    </div>
  );
}
