"use server";

import { revalidatePath } from "next/cache";
import { supabaseAdmin } from "@/lib/supabaseServer";
import { avisarPedidoNuevo } from "@/lib/aviso";
import { NOMBRE_HORARIO, NOMBRE_PAGO } from "@/lib/panel";
import { cargaDe, nombreTipoPedido, type SolicitudRecambio, validarRecambio } from "@/lib/recambio";
import { crearSeguimiento, estaAbierto, seguimientosDe, volquetesQueQuedan } from "@/lib/seguimiento";
import { CODIGO_VALIDO } from "@/lib/url";

type Resultado = { ok: true; codigo: string } | { ok: false; error: string };

const ERROR_GENERICO = "No pudimos guardar el pedido. Probá de nuevo o escribinos por WhatsApp.";
const hoyAR = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires" }).format(new Date());

/**
 * Pide un recambio o retiro sobre un pedido con volquetes entregados.
 * Crea un pedido nuevo (tipo recambio/retiro) con la misma dirección y cliente,
 * enlazado al original, que EKONO aprueba como cualquier otro.
 */
export async function pedirRecambio(codigoOrigen: string, s: SolicitudRecambio): Promise<Resultado> {
  if (!CODIGO_VALIDO.test(codigoOrigen)) return { ok: false, error: "Pedido no encontrado." };
  const db = supabaseAdmin();

  const { data: o } = await db
    .from("pedidos")
    .select("*, pedido_items(servicio, descripcion, cantidad)")
    .eq("codigo_publico", codigoOrigen)
    .maybeSingle();
  if (!o || o.estado !== "entregado") return { ok: false, error: "Este pedido no tiene volquetes para recambiar o retirar." };

  const items = o.pedido_items as { servicio: string; descripcion: string; cantidad: number }[];
  const seguimientos = await seguimientosDe(o.id);
  const max = volquetesQueQuedan(items, seguimientos);
  if (max < 1) return { ok: false, error: "Este pedido no tiene volquetes para recambiar o retirar." };

  const solicitud: SolicitudRecambio = {
    tipo: s?.tipo,
    cantidad: Number(s?.cantidad),
    loAntesPosible: !!s?.loAntesPosible,
    fecha: String(s?.fecha ?? ""),
    comentario: String(s?.comentario ?? "").trim(),
  };
  const error = validarRecambio(solicitud, max, hoyAR());
  if (error) return { ok: false, error };

  // Uno a la vez: si ya hay un recambio o retiro pendiente de este pedido, no se duplica.
  const abierto = seguimientos.find(estaAbierto);
  if (abierto) return { ok: false, error: `Ya hay un recambio o retiro en curso de este pedido (${abierto.codigo_publico}).` };

  const recambio = solicitud.tipo === "recambio";
  const carga = cargaDe(items.find((i) => i.servicio === "volquete")?.descripcion ?? "");
  const fecha = solicitud.loAntesPosible ? hoyAR() : solicitud.fecha;
  const descripcion = [recambio ? `Recambio de volquete${carga ? ` — ${carga}` : ""}` : "Retiro de volquete", solicitud.comentario.slice(0, 500)]
    .filter(Boolean)
    .join(" · ");

  try {
    const { id, codigo } = await crearSeguimiento(o, { tipo: solicitud.tipo, cantidad: solicitud.cantidad, fecha, loAntesPosible: solicitud.loAntesPosible, descripcion });

    const empresa = o.tipo_cliente === "industrial";
    const [y, m, d] = fecha.split("-").map(Number);
    const tipo = nombreTipoPedido(solicitud.tipo);
    await avisarPedidoNuevo({
      id,
      codigo,
      tipo,
      origen: o.codigo_publico,
      servicio: `${tipo} de ${solicitud.cantidad === 1 ? "1 volquete" : `${solicitud.cantidad} volquetes`}`,
      lineas: [{ titulo: `${solicitud.cantidad}× ${recambio ? "Recambio de volquete" : "Retiro de volquete"}`, detalle: [carga, solicitud.comentario].filter(Boolean).join(" · ") }],
      cliente: empresa ? o.razon_social ?? "" : o.nombre_recibe,
      empresa,
      cuit: empresa ? o.cuit ?? undefined : undefined,
      direccion: `${o.direccion}, ${o.localidad ?? "San Francisco"}`,
      indicaciones: o.indicaciones ?? undefined,
      fecha: solicitud.loAntesPosible
        ? "Lo antes posible"
        : new Date(y, m - 1, d).toLocaleDateString("es-AR", { weekday: "long", day: "numeric", month: "long" }),
      mapa: o.latitud != null && o.longitud != null ? `https://www.google.com/maps/search/?api=1&query=${o.latitud},${o.longitud}` : undefined,
      horario: (NOMBRE_HORARIO.todo ?? "").toLowerCase(),
      recibe: o.nombre_recibe,
      whatsapp: o.whatsapp,
      pago: recambio ? (NOMBRE_PAGO[o.forma_pago] ?? o.forma_pago) : "Sin cargo",
      fueraDeSF: o.es_en_san_francisco ? undefined : o.localidad ?? "otra localidad",
    });

    revalidatePath(`/pedido/${o.codigo_publico}`);
    return { ok: true, codigo };
  } catch (e) {
    console.error("pedirRecambio:", e instanceof Error ? e.message : e);
    return { ok: false, error: ERROR_GENERICO };
  }
}
