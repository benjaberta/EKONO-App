import { Suspense } from "react";
import Link from "next/link";
import { supabaseAdmin } from "@/lib/supabaseServer";
import { hoyArgentina } from "@/lib/guardarPedido";
import { camionDelDia, exigirChofer } from "@/lib/chofer";
import { fechaCorta } from "@/lib/panel";
import Paradas, { type ParadaChofer } from "./Paradas";
import PorEnviar from "./PorEnviar";
import RefrescarSolo from "./RefrescarSolo";
import { urlBase } from "@/lib/url";
import Salir from "./Salir";
import Avisos from "./avisos/Avisos";
import { claveAvisos } from "@/lib/avisosChofer";

export default function ChoferPage({ searchParams }: PageProps<"/chofer">) {
  return (
    <Suspense fallback={<p className="text-suave">Cargando tu hoja de ruta…</p>}>
      <Contenido searchParams={searchParams} />
    </Suspense>
  );
}

/** La relación con la orden llega como objeto o lista según cómo la infiera Supabase. */
const numeroDe = (o: unknown): number | null => {
  const x = Array.isArray(o) ? o[0] : o;
  return x && typeof x === "object" && "numero" in x ? Number((x as { numero: number }).numero) : null;
};

const sumarDia = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + 1)).toISOString().slice(0, 10);
};

async function Contenido({ searchParams }: { searchParams: PageProps<"/chofer">["searchParams"] }) {
  const ch = await exigirChofer();
  const sp = await searchParams;
  const hoy = hoyArgentina();
  const manana = sp.dia === "manana";
  const fecha = manana ? sumarDia(hoy) : hoy;
  const camion = await camionDelDia(ch, fecha);

  const { data } = camion
    ? await supabaseAdmin()
        .from("pedidos")
        .select("id, codigo_publico, tipo, estado, direccion, localidad, indicaciones, ubicacion_volquete, latitud, longitud, nombre_recibe, razon_social, whatsapp, forma_pago, total_estimado, horario, cobrado_monto, problema, pedido_items(servicio, descripcion, cantidad), ordenes_entrega(numero)")
        .eq("camion_id", camion.id)
        .eq("ruta_fecha", fecha)
        .order("ruta_orden")
    : { data: [] };

  const paradas: ParadaChofer[] = (data ?? []).map((f) => ({
    id: f.id,
    codigo: f.codigo_publico,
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
    total: f.total_estimado == null ? null : Number(f.total_estimado),
    horario: f.horario,
    items: (f.pedido_items ?? []).map((i: { servicio: string; descripcion: string | null; cantidad: number }) => ({ servicio: i.servicio, descripcion: i.descripcion ?? "", cantidad: i.cantidad })),
    cobrado: f.cobrado_monto == null ? null : Number(f.cobrado_monto),
    problema: f.problema,
    orden: numeroDe(f.ordenes_entrega),
  }));

  const pestaña = (activo: boolean, href: string, texto: string) => (
    <Link href={href} className={`flex-1 rounded-full border px-4 py-2 text-center text-sm font-semibold ${activo ? "border-verde bg-verde text-white" : "border-borde bg-white"}`}>
      {texto}
    </Link>
  );

  return (
    <div className="space-y-4">
      <RefrescarSolo />
      <PorEnviar enHoja={paradas.filter((p) => p.estado === "entrega_confirmada").map((p) => p.id)} />
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold uppercase">{ch.nombre}</h1>
          <p className="text-sm text-suave">
            {camion ? camion.nombre : "Sin camión asignado"} · <span className="capitalize">{fechaCorta(fecha)}</span>
          </p>
        </div>
        <Salir />
      </div>
      <Avisos clave={claveAvisos()} enHoja />
      <div className="flex gap-2">
        {pestaña(!manana, "/chofer", "Hoy")}
        {pestaña(manana, "/chofer?dia=manana", "Mañana")}
      </div>
      {!camion ? (
        <p className="rounded-2xl border border-borde bg-white p-5 text-suave">
          {manana ? "Todavía no te asignaron camión para mañana." : "Hoy no tenés camión asignado. Consultá con la oficina."}
        </p>
      ) : (
        <Paradas paradas={paradas} soloVer={manana} fecha={fecha} base={urlBase()} />
      )}
    </div>
  );
}
