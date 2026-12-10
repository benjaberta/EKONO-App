import { Suspense } from "react";
import Link from "next/link";
import { exigirSesion } from "@/lib/sesion";
import { preciosPublicos } from "@/lib/tarifas";
import { supabaseAdmin } from "@/lib/supabaseServer";
import type { ClienteAnterior } from "../actions";
import NuevoPedido from "./NuevoPedido";

export default function NuevoPedidoPage({ searchParams }: PageProps<"/panel/nuevo">) {
  return (
    <>
      <Link href="/panel" className="text-sm font-semibold text-verde">← Volver a la lista</Link>
      <h1 className="mt-3 font-display text-2xl font-extrabold uppercase">Cargar pedido</h1>
      <p className="mt-1 text-sm text-suave">Para pedidos que entran por WhatsApp, teléfono o en persona.</p>
      <Suspense fallback={<p className="mt-6 text-suave">Cargando…</p>}>
        <Formulario searchParams={searchParams} />
      </Suspense>
    </>
  );
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function Formulario({ searchParams }: { searchParams: PageProps<"/panel/nuevo">["searchParams"] }) {
  await exigirSesion();
  const { desde } = await searchParams;
  const { volquete } = await preciosPublicos();

  // "Nuevo pedido para este cliente" desde el detalle de un pedido: se arranca con sus datos.
  let cliente: ClienteAnterior | null = null;
  if (typeof desde === "string" && UUID.test(desde)) {
    const { data: r } = await supabaseAdmin()
      .from("pedidos")
      .select("nombre_recibe, whatsapp, tipo_cliente, razon_social, cuit, direccion, es_en_san_francisco, localidad, indicaciones, forma_pago, ubicacion_volquete, creado_en")
      .eq("id", desde)
      .maybeSingle();
    if (r)
      cliente = {
        nombre: r.nombre_recibe,
        whatsapp: r.whatsapp,
        tipoCliente: r.tipo_cliente === "industrial" ? "empresa" : "particular",
        razonSocial: r.razon_social ?? "",
        cuit: r.cuit?.trim() ?? "",
        calle: r.direccion,
        esSanFrancisco: r.es_en_san_francisco,
        localidad: r.es_en_san_francisco ? "" : r.localidad ?? "",
        indicaciones: r.indicaciones ?? "",
        pago: r.forma_pago,
        ubicacionVolquete: r.ubicacion_volquete,
        ultimo: r.creado_en,
      };
  }
  return <NuevoPedido precioVolquete={volquete} cliente={cliente} />;
}
