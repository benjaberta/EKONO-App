import "server-only";
import { supabaseAdmin } from "@/lib/supabaseServer";
import { codigoPublico } from "@/lib/codigo";
import { letrasPedido } from "@/lib/cliente";
import { SEGUIMIENTO_ABIERTO, type TipoSeguimiento, volquetesDe } from "@/lib/recambio";

// Recambios y retiros: pedidos enlazados al original, con su misma dirección y cliente.
// Los pide el cliente desde su enlace o los programa la oficina desde Hojas de ruta.

type Item = { servicio: string; cantidad: number };
export type Seguimiento = { id: string; codigo_publico: string; codigo_corto?: string; tipo: string; estado: string; pedido_items: Item[] };

export const estaAbierto = (s: { estado: string }) => SEGUIMIENTO_ABIERTO.includes(s.estado);

/** Volquetes que ya se levantaron con recambios o retiros hechos. */
export const volquetesLevantados = (seguimientos: Seguimiento[]) =>
  seguimientos
    .filter((s) => (s.tipo === "retiro" ? s.estado === "retirado" : s.estado === "entregado" || s.estado === "retirado"))
    .flatMap((s) => s.pedido_items)
    .filter((i) => i.servicio === "volquete" || i.servicio === "retiro_volquete")
    .reduce((n, i) => n + i.cantidad, 0);

/** Volquetes del pedido que siguen en la obra. */
export const volquetesQueQuedan = (items: Item[], seguimientos: Seguimiento[]) => Math.max(0, volquetesDe(items) - volquetesLevantados(seguimientos));

export async function seguimientosDe(origenId: string) {
  const { data, error } = await supabaseAdmin()
    .from("pedidos")
    .select("id, codigo_publico, codigo_corto, tipo, estado, pedido_items(servicio, cantidad)")
    .eq("pedido_origen_id", origenId);
  if (error) throw new Error(error.message);
  return (data ?? []) as Seguimiento[];
}

/** Recambios y retiros de varios pedidos, agrupados por pedido original. */
export async function seguimientosPorPedido(ids: string[]) {
  const mapa = new Map<string, Seguimiento[]>();
  if (!ids.length) return mapa;
  const { data, error } = await supabaseAdmin()
    .from("pedidos")
    .select("id, codigo_publico, tipo, estado, pedido_origen_id, pedido_items(servicio, cantidad)")
    .in("pedido_origen_id", ids);
  if (error) throw new Error(error.message);
  for (const s of data ?? []) mapa.set(s.pedido_origen_id, [...(mapa.get(s.pedido_origen_id) ?? []), s as Seguimiento]);
  return mapa;
}

type Origen = {
  id: string; tipo_cliente: string; razon_social: string | null; cuit: string | null; empresa_id: string | null; direccion: string; indicaciones: string | null;
  es_en_san_francisco: boolean; localidad: string | null; ubicacion_volquete: string | null; latitud: number | null; longitud: number | null;
  nombre_recibe: string; whatsapp: string; forma_pago: string;
};

/** Crea el pedido de recambio o retiro con su renglón. `extra` agrega columnas (estado, camión, etc.). */
export async function crearSeguimiento(
  o: Origen,
  s: { tipo: TipoSeguimiento; cantidad: number; fecha: string; loAntesPosible: boolean; descripcion: string; precio?: number },
  extra: Record<string, unknown> = {},
) {
  const db = supabaseAdmin();
  for (let intento = 0; intento < 3; intento++) {
    const codigo = codigoPublico();
    const { data, error } = await db
      .from("pedidos")
      .insert({
        codigo_publico: codigo,
        letras: letrasPedido(s.tipo, []),
        tipo: s.tipo,
        pedido_origen_id: o.id,
        tipo_cliente: o.tipo_cliente,
        razon_social: o.razon_social,
        cuit: o.cuit,
        empresa_id: o.empresa_id,
        direccion: o.direccion,
        indicaciones: o.indicaciones,
        es_en_san_francisco: o.es_en_san_francisco,
        localidad: o.localidad,
        ubicacion_volquete: o.ubicacion_volquete,
        latitud: o.latitud,
        longitud: o.longitud,
        fecha_solicitada: s.fecha,
        lo_antes_posible: s.loAntesPosible,
        horario: "todo",
        nombre_recibe: o.nombre_recibe,
        whatsapp: o.whatsapp,
        forma_pago: o.forma_pago,
        tiene_tierra: false,
        tiene_a_confirmar: false,
        ...(s.precio != null ? { total_estimado: s.precio * s.cantidad } : {}),
        ...extra,
      })
      .select("id, codigo_corto")
      .single();
    if (error?.code === "23505") continue; // código repetido: se prueba con otro
    if (error) throw new Error(error.message);

    const { error: errItem } = await db.from("pedido_items").insert({
      pedido_id: data.id,
      servicio: s.tipo === "recambio" ? "volquete" : "retiro_volquete",
      descripcion: s.descripcion,
      cantidad: s.cantidad,
      meses: null,
      es_evento: false,
      ...(s.precio != null ? { precio_unitario: s.precio, subtotal: s.precio * s.cantidad } : {}),
    });
    if (errItem) {
      await db.from("pedidos").delete().eq("id", data.id);
      throw new Error(errItem.message);
    }
    return { id: data.id as string, codigo, corto: data.codigo_corto as string };
  }
  throw new Error("No se pudo generar un código único");
}
