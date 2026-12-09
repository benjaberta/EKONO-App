"use server";

import { randomInt } from "node:crypto";
import { supabaseAdmin } from "@/lib/supabaseServer";
import { type Pedido, validarPaso, soloDigitos, necesitaDetalle, nombreCarga, nombreServicios, nombreHorario, nombrePago, nombreTierra, lineasPedido, serviciosOrdenados, M3_POR_VOLQUETE, textoTrabajoSuelo, nombreAcceso } from "@/lib/pedido";
import { avisarPedidoNuevo } from "@/lib/aviso";

export type ResultadoPedido = { ok: true; codigo: string } | { ok: false; error: string };

const PASOS = ["servicio", "detalle", "direccion", "fecha", "pago"];
const ERROR_GENERICO = "No pudimos guardar el pedido. Probá de nuevo o escribinos por WhatsApp.";

/** Código corto para que el cliente identifique su pedido, ej. EK-7KQ4MZ. */
function codigoPublico() {
  const abc = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // sin 0/O ni 1/I
  return "EK-" + Array.from({ length: 6 }, () => abc[randomInt(abc.length)]).join("");
}

// Todos los renglones llevan las mismas columnas: en un insert de varias filas,
// supabase-js completa con null las que falten.
type Item = { servicio: string; descripcion: string; cantidad: number; meses: number | null; es_evento: boolean };

const meses = (n: number) => `${n} ${n === 1 ? "mes" : "meses"}`;

/** Arma los renglones de `pedido_items`: uno por cada servicio elegido. */
function armarItems(p: Pedido): Item[] {
  return serviciosOrdenados(p.servicios).map((s): Item => {
    switch (s) {
      case "volquete":
        return { servicio: "volquete", descripcion: `Volquete — ${p.carga === "otro" ? `Otro: ${p.cargaOtro.trim().slice(0, 200)}` : nombreCarga(p.carga)}`, cantidad: 1, meses: null, es_evento: false };
      case "obrador":
        return { servicio: "obrador", descripcion: `Obrador — ${meses(p.obradorMeses)}`, cantidad: 1, meses: p.obradorMeses, es_evento: false };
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
            `Movimiento de suelo — ${textoTrabajoSuelo(p).slice(0, 200)}`,
            nombreAcceso(p.sueloAcceso),
            p.sueloRetirarTierra ? "Retirar la tierra que sobre" : "La tierra queda en el terreno",
            p.sueloDetalle.trim().slice(0, 1000),
          ].filter(Boolean).join(" · "),
          cantidad: p.sueloM2 ?? 1, // m² aproximados
          meses: null,
          es_evento: false,
        };
      case "tierra":
        return { servicio: `tierra_${p.tierraTipo}`, descripcion: `${nombreTierra(p.tierraTipo)} — ${p.tierraCantidad * M3_POR_VOLQUETE} m³`, cantidad: p.tierraCantidad, meses: null, es_evento: false };
    }
  });
}

export async function crearPedido(p: Pedido): Promise<ResultadoPedido> {
  // Validación en el servidor: nunca confiar solo en el navegador.
  for (const paso of PASOS) {
    if (paso === "detalle" && !necesitaDetalle(p.servicios)) continue;
    const errores = validarPaso(paso, p, "");
    if (Object.keys(errores).length) return { ok: false, error: Object.values(errores)[0] };
  }
  const items = armarItems(p);
  if (!items.length) return { ok: false, error: "Elegí un servicio." };

  const empresa = p.tipoCliente === "empresa";
  // "Lo antes posible": la fecha la pone el servidor (hoy en Argentina), no el navegador.
  const fecha = p.loAntesPosible
    ? new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires" }).format(new Date())
    : p.fecha;
  const hayPunto = p.latitud != null && p.longitud != null;
  const volquete = p.servicios.includes("volquete");

  try {
    const db = supabaseAdmin();

    let pedidoId: string | null = null;
    let codigo = "";
    for (let intento = 0; intento < 3 && !pedidoId; intento++) {
      codigo = codigoPublico();
      const { data, error } = await db
        .from("pedidos")
        .insert({
          codigo_publico: codigo,
          tipo_cliente: empresa ? "industrial" : "particular",
          razon_social: empresa ? p.razonSocial.trim().slice(0, 200) : null,
          cuit: empresa ? soloDigitos(p.cuit) : null,
          direccion: p.calle.trim().slice(0, 200),
          indicaciones: p.indicaciones.trim().slice(0, 1000) || null,
          es_en_san_francisco: p.esSanFrancisco,
          localidad: p.esSanFrancisco ? "San Francisco" : p.localidad.trim().slice(0, 120),
          fecha_solicitada: fecha,
          lo_antes_posible: p.loAntesPosible,
          ubicacion_volquete: volquete ? p.ubicacionVolquete : null,
          latitud: hayPunto ? p.latitud : null,
          longitud: hayPunto ? p.longitud : null,
          horario: p.horario,
          nombre_recibe: p.nombre.trim().slice(0, 120),
          whatsapp: soloDigitos(p.whatsapp),
          forma_pago: p.pago,
          tiene_tierra: p.servicios.includes("tierra"),
          // Carga "otro" o movimiento de suelo: EKONO tiene que consultar antes de presupuestar.
          tiene_a_confirmar: (p.servicios.includes("volquete") && p.carga === "otro") || p.servicios.includes("movimiento"),
        })
        .select("id")
        .single();
      if (!error) pedidoId = data.id as string;
      else if (error.code !== "23505") throw new Error(error.message); // 23505 = código repetido, reintenta
    }
    if (!pedidoId) throw new Error("No se pudo generar un código único");

    const { error: errItems } = await db
      .from("pedido_items")
      .insert(items.map((it) => ({ ...it, pedido_id: pedidoId })));
    if (errItems) {
      // Sin renglones el pedido queda incompleto: lo borramos para no dejar basura.
      await db.from("pedidos").delete().eq("id", pedidoId);
      throw new Error(errItems.message);
    }

    // Aviso por email a EKONO. Si falla, el pedido igual queda guardado.
    const [y, m, d] = fecha.split("-").map(Number);
    await avisarPedidoNuevo({
      id: pedidoId,
      codigo,
      servicio: nombreServicios(p.servicios),
      lineas: lineasPedido(p).map(({ titulo, detalle }) => ({ titulo, detalle })),
      cliente: empresa ? p.razonSocial.trim() : p.nombre.trim(),
      empresa,
      cuit: empresa ? soloDigitos(p.cuit) : undefined,
      direccion: `${p.calle.trim()}, ${p.esSanFrancisco ? "San Francisco" : p.localidad.trim()}`,
      indicaciones: p.indicaciones.trim() || undefined,
      fecha: p.loAntesPosible
        ? "Lo antes posible"
        : new Date(y, m - 1, d).toLocaleDateString("es-AR", { weekday: "long", day: "numeric", month: "long" }),
      mapa: hayPunto ? `https://www.google.com/maps/search/?api=1&query=${p.latitud},${p.longitud}` : undefined,
      horario: nombreHorario(p.horario).toLowerCase(),
      recibe: p.nombre.trim(),
      whatsapp: p.whatsapp.trim(),
      pago: nombrePago(p.pago),
    });

    return { ok: true, codigo };
  } catch (e) {
    console.error("crearPedido:", e instanceof Error ? e.message : e);
    return { ok: false, error: ERROR_GENERICO };
  }
}
