import "server-only";
import { supabaseAdmin } from "@/lib/supabaseServer";
import { codigoPublico } from "@/lib/codigo";
import { letrasPedido } from "@/lib/cliente";
import { etapaInfo, type EtapaSuelo } from "@/lib/suelo";
import { type Pedido, type Servicio, avisoFinde, soloSuelo, soloDigitos, nombreCarga, nombreTierra, serviciosOrdenados, M3_POR_VOLQUETE, nombreTrabajoSuelo } from "@/lib/pedido";

// Todos los renglones llevan las mismas columnas: en un insert de varias filas,
// supabase-js completa con null las que falten.
export type Item = { servicio: string; descripcion: string; cantidad: number; meses: number | null; es_evento: boolean };

const meses = (n: number) => `${n} ${n === 1 ? "mes" : "meses"}`;

/** Arma los renglones de `pedido_items`: uno por cada servicio elegido. */
export function armarItems(p: Pedido): Item[] {
  return serviciosOrdenados(p.servicios).map((s): Item => {
    switch (s) {
      case "volquete":
        return { servicio: "volquete", descripcion: `Volquete — ${p.carga === "otro" ? `Otro: ${p.cargaOtro.trim().slice(0, 200)}` : nombreCarga(p.carga)}`, cantidad: p.volquetesCantidad, meses: null, es_evento: false };
      case "obrador":
        return { servicio: "obrador", descripcion: `Obrador — ${meses(p.obradorMeses)}`, cantidad: p.obradorCantidad, meses: p.obradorMeses, es_evento: false };
      case "bano":
        return {
          servicio: "bano",
          descripcion: `Baño químico para ${p.esEvento ? "evento" : "obra"} — ${meses(p.banosMeses)}`,
          cantidad: p.banosCantidad,
          meses: p.banosMeses,
          es_evento: p.esEvento,
        };
      case "movimiento":
        return {
          servicio: "movimiento_suelo",
          descripcion: [
            `Movimiento de suelo — ${nombreTrabajoSuelo(p.sueloTrabajo)}`,
            p.sueloM2 ? `${p.sueloM2} m² aprox.` : "superficie a confirmar",
            p.sueloDetalle.trim().slice(0, 500),
          ].filter(Boolean).join(" · "),
          cantidad: 1, // se presupuesta el trabajo completo, después de hablar con el cliente
          meses: null,
          es_evento: false,
        };
      case "tierra":
        return { servicio: `tierra_${p.tierraTipo}`, descripcion: `${nombreTierra(p.tierraTipo)} — ${p.tierraCantidad * M3_POR_VOLQUETE} m³`, cantidad: p.tierraCantidad, meses: null, es_evento: false };
    }
  });
}

/** Fecha de hoy en Argentina, yyyy-mm-dd. */
export const hoyArgentina = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires" }).format(new Date());

export type OpcionesGuardado = {
  origen?: "web" | "whatsapp" | "telefono" | "presencial";
  estado?: "pendiente_de_aprobacion" | "aprobado_pago_anticipado" | "entrega_confirmada";
  visto?: boolean; // cargado en el panel: ya lo vio EKONO
  precios?: Partial<Record<Servicio, number>>; // precio unitario por servicio (por mes en obrador y baño)
  conexion?: string | null; // huella de la conexión (pedidos web), para el límite por hora
};

/**
 * Guarda el pedido y sus renglones. Devuelve id, código público (el del enlace) y código corto (el que se muestra).
 * Lo usan el pedido de la app y la carga manual del panel. Lanza error si falla.
 */
export async function insertarPedido(p: Pedido, o: OpcionesGuardado = {}) {
  const items = armarItems(p);
  if (!items.length) throw new Error("Sin servicios");
  const empresa = p.tipoCliente === "empresa";
  const fecha = p.loAntesPosible ? hoyArgentina() : p.fecha;
  // Solo movimiento de suelo: gestión aparte. Cargado a mano ya acordado: agendado si tiene día; si no, presupuestado.
  const suelo = soloSuelo(p.servicios);
  const sueloEtapa: EtapaSuelo | null = !suelo ? null : (o.estado ?? "pendiente_de_aprobacion") === "pendiente_de_aprobacion" ? "para_llamar" : p.loAntesPosible ? "presupuestado" : "agendado";
  const hayPunto = p.latitud != null && p.longitud != null;

  // Precios (carga manual): subtotal = precio × cantidad × meses, como en el panel.
  const servicioDe = (it: Item): Servicio => (it.servicio.startsWith("tierra_") ? "tierra" : it.servicio === "movimiento_suelo" ? "movimiento" : (it.servicio as Servicio));
  const conPrecio = items.map((it) => {
    const precio = o.precios?.[servicioDe(it)];
    return precio == null ? { ...it, precio_unitario: null, subtotal: null } : { ...it, precio_unitario: precio, subtotal: precio * it.cantidad * (it.meses ?? 1) };
  });
  const total = conPrecio.every((it) => it.subtotal != null) ? conPrecio.reduce((n, it) => n + (it.subtotal ?? 0), 0) : null;

  const db = supabaseAdmin();
  let id: string | null = null;
  let codigo = "";
  let corto = "";
  for (let intento = 0; intento < 3 && !id; intento++) {
    codigo = codigoPublico();
    const { data, error } = await db
      .from("pedidos")
      .insert({
        codigo_publico: codigo,
        letras: letrasPedido("nuevo", items.map((i) => i.servicio)),
        tipo_cliente: empresa ? "industrial" : "particular",
        razon_social: empresa ? p.razonSocial.trim().slice(0, 200) : null,
        cuit: empresa ? soloDigitos(p.cuit) : null,
        direccion: p.calle.trim().slice(0, 200),
        indicaciones: p.indicaciones.trim().slice(0, 1000) || null,
        es_en_san_francisco: p.esSanFrancisco,
        localidad: p.esSanFrancisco ? "San Francisco" : p.localidad.trim().slice(0, 120),
        fecha_solicitada: fecha,
        lo_antes_posible: p.loAntesPosible,
        ubicacion_volquete: p.servicios.includes("volquete") ? p.ubicacionVolquete : null,
        latitud: hayPunto ? p.latitud : null,
        longitud: hayPunto ? p.longitud : null,
        horario: p.horario,
        nombre_recibe: p.nombre.trim().slice(0, 120),
        whatsapp: soloDigitos(p.whatsapp),
        forma_pago: p.pago,
        tiene_tierra: p.servicios.includes("tierra"),
        // Carga "otro" o movimiento de suelo: EKONO tiene que consultar antes de presupuestar.
        tiene_a_confirmar: (p.servicios.includes("volquete") && p.carga === "otro") || p.servicios.includes("movimiento"),
        origen: o.origen ?? "web",
        estado: sueloEtapa ? etapaInfo(sueloEtapa).estado : (o.estado ?? "pendiente_de_aprobacion"),
        suelo_etapa: sueloEtapa,
        visto_en: o.visto ? new Date().toISOString() : null,
        total_estimado: o.precios ? total : null,
        conexion_hash: o.conexion ?? null,
        // Volquete en la calle entregado un sábado: dónde dejarlo el finde (ordenanza municipal), si lo eligió.
        lugar_finde: avisoFinde(p) ? p.lugarFinde : null,
      })
      .select("id, codigo_corto")
      .single();
    if (!error) {
      id = data.id as string;
      corto = data.codigo_corto as string;
    } else if (error.code !== "23505") throw new Error(error.message); // 23505 = código repetido, reintenta
  }
  if (!id) throw new Error("No se pudo generar un código único");

  const { error: errItems } = await db
    .from("pedido_items")
    .insert((o.precios ? conPrecio : items).map((it) => ({ ...it, pedido_id: id })));
  if (errItems) {
    // Sin renglones el pedido queda incompleto: lo borramos para no dejar basura.
    await db.from("pedidos").delete().eq("id", id);
    throw new Error(errItems.message);
  }
  return { id, codigo, corto, fecha };
}
