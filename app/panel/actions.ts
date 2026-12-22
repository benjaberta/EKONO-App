"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { supabaseAdmin } from "@/lib/supabaseServer";
import { abrirSesion, cerrarSesion, credencialesValidas, exigirSesion } from "@/lib/sesion";
import { type Estado, fechaCorta, NOMBRE_ORIGEN, pesos } from "@/lib/panel";
import { type Pedido, type Servicio, serviciosOrdenados, validarPaso } from "@/lib/pedido";
import { insertarPedido } from "@/lib/guardarPedido";
import { aplicarEstado } from "@/lib/estados";
import { hoyArgentina } from "@/lib/guardarPedido";
import { esEtapaSuelo, etapaInfo, type EtapaSuelo } from "@/lib/suelo";
import { errorFechaPropuesta, textoPropuesta } from "@/lib/propuesta";

/* ---------- Ingreso ---------- */

export async function ingresar(_prev: string | null, form: FormData): Promise<string | null> {
  const usuario = String(form.get("usuario") ?? "");
  const password = String(form.get("password") ?? "");
  if (!process.env.PANEL_USER || !process.env.PANEL_PASSWORD) return "El panel no está configurado (faltan PANEL_USER y PANEL_PASSWORD).";
  if (!credencialesValidas(usuario, password)) {
    await new Promise((r) => setTimeout(r, 800)); // frena intentos repetidos
    return "Usuario o contraseña incorrectos.";
  }
  await abrirSesion();
  redirect("/panel");
}

export async function salir() {
  await cerrarSesion();
  redirect("/panel/ingresar");
}

/* ---------- Pedidos ---------- */

export type ResultadoPanel = { ok: boolean; error?: string };

/** Guarda el precio unitario de cada renglón y recalcula el total. */
export async function guardarPrecios(pedidoId: string, precios: Record<string, number | null>): Promise<ResultadoPanel> {
  await exigirSesion();
  const db = supabaseAdmin();
  const { data: items, error } = await db.from("pedido_items").select("id, cantidad, meses").eq("pedido_id", pedidoId);
  if (error || !items) return { ok: false, error: "No se encontró el pedido." };

  let total = 0;
  let completo = true;
  for (const it of items) {
    const precio = precios[it.id];
    if (precio != null && (!Number.isFinite(precio) || precio < 0)) return { ok: false, error: "Hay un precio inválido." };
    const subtotal = precio == null ? null : precio * it.cantidad * (it.meses ?? 1);
    if (subtotal == null) completo = false;
    else total += subtotal;
    const { error: e } = await db
      .from("pedido_items")
      .update({ precio_unitario: precio, subtotal, actualizado_en: new Date().toISOString() })
      .eq("id", it.id);
    if (e) return { ok: false, error: "No se pudo guardar un precio." };
  }

  const { error: e2 } = await db
    .from("pedidos")
    .update({ total_estimado: completo ? total : null, actualizado_en: new Date().toISOString() })
    .eq("id", pedidoId);
  if (e2) return { ok: false, error: "No se pudo guardar el total." };

  revalidatePath("/panel");
  revalidatePath(`/panel/${pedidoId}`);
  return { ok: true };
}

/** Cambia el estado y deja registro en `cambios_estado_pedido`. */
/**
 * Sin disponibilidad para la fecha pedida: EKONO propone otra. El pedido sigue pendiente
 * hasta que el cliente la acepta (desde su página) o pide otra.
 */
export async function proponerFecha(pedidoId: string, fecha: string, horario: string): Promise<ResultadoPanel> {
  await exigirSesion();
  const error = errorFechaPropuesta(fecha, horario, hoyArgentina());
  if (error) return { ok: false, error };
  const db = supabaseAdmin();
  const { data: p } = await db.from("pedidos").select("estado").eq("id", pedidoId).maybeSingle();
  if (!p) return { ok: false, error: "No se encontró el pedido." };
  if (p.estado !== "pendiente_de_aprobacion") return { ok: false, error: "Solo se propone otra fecha en pedidos pendientes." };

  const { error: e } = await db
    .from("pedidos")
    .update({ fecha_propuesta: fecha, horario_propuesto: horario, propuesta_en: new Date().toISOString(), propuesta_respuesta: null, propuesta_respondida_en: null })
    .eq("id", pedidoId);
  if (e) return { ok: false, error: "No se pudo guardar la propuesta." };
  await db.from("cambios_estado_pedido").insert({
    pedido_id: pedidoId,
    estado_anterior: p.estado,
    estado_nuevo: p.estado,
    motivo: `Se propuso otra fecha: ${textoPropuesta(fecha, horario)}`,
  });
  revalidatePath("/panel");
  revalidatePath(`/panel/${pedidoId}`);
  return { ok: true };
}

export async function cambiarEstado(pedidoId: string, nuevo: Estado, motivo?: string): Promise<ResultadoPanel> {
  await exigirSesion();
  const r = await aplicarEstado(pedidoId, nuevo, motivo);
  if (r.ok) {
    revalidatePath("/panel");
    revalidatePath(`/panel/${pedidoId}`);
  }
  return r;
}

export type CambioSuelo = { precio?: number | null; fecha?: string; motivo?: string };

/** Movimiento de suelo: pasa la consulta de etapa (con su precio y día) y deja registro en el historial. */
export async function cambiarEtapaSuelo(pedidoId: string, actual: EtapaSuelo, nueva: EtapaSuelo, datos: CambioSuelo = {}): Promise<ResultadoPanel> {
  await exigirSesion();
  if (!esEtapaSuelo(actual) || !esEtapaSuelo(nueva)) return { ok: false, error: "Etapa inválida." };
  const db = supabaseAdmin();
  const { data: p } = await db.from("pedidos").select("estado, suelo_etapa, fecha_solicitada, total_estimado, pedido_items(id)").eq("id", pedidoId).maybeSingle();
  if (!p?.suelo_etapa) return { ok: false, error: "No se encontró la consulta." };
  if (p.suelo_etapa !== actual) return { ok: false, error: "La consulta cambió mientras la mirabas. Actualizá la página." };

  const conPrecio = nueva === "presupuestado" || nueva === "agendado";
  const precio = datos.precio;
  if (conPrecio && (typeof precio !== "number" || !Number.isFinite(precio) || precio <= 0)) return { ok: false, error: "Cargá el precio del trabajo." };
  const fecha = String(datos.fecha ?? "");
  if (nueva === "agendado") {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha) || Number.isNaN(Date.parse(fecha))) return { ok: false, error: "Elegí el día del trabajo." };
    if (fecha < hoyArgentina() && fecha !== p.fecha_solicitada) return { ok: false, error: "Ese día ya pasó. Elegí otro." };
  }
  if (nueva === "terminado" && actual !== "agendado") return { ok: false, error: "Primero agendá el trabajo." };

  const ahora = new Date().toISOString();
  const { data: cambiado, error } = await db
    .from("pedidos")
    .update({
      suelo_etapa: nueva,
      estado: etapaInfo(nueva).estado,
      actualizado_en: ahora,
      entregado_en: nueva === "terminado" ? ahora : null,
      ...(conPrecio ? { total_estimado: precio } : {}),
      // Con día acordado deja de ser "a coordinar".
      ...(nueva === "agendado" ? { fecha_solicitada: fecha, lo_antes_posible: false } : nueva === "para_llamar" ? { lo_antes_posible: true } : {}),
    })
    .eq("id", pedidoId)
    .eq("suelo_etapa", actual)
    .select("id");
  if (error) return { ok: false, error: "No se pudo guardar el cambio." };
  if (!cambiado?.length) return { ok: false, error: "La consulta cambió mientras la mirabas. Actualizá la página." };

  if (conPrecio) {
    const { error: e } = await db.from("pedido_items").update({ precio_unitario: precio, subtotal: precio, actualizado_en: ahora }).eq("pedido_id", pedidoId);
    if (e) return { ok: false, error: "Se cambió la etapa, pero no se pudo guardar el precio. Probá de nuevo." };
  }

  const detalle = nueva === "agendado" ? `para el ${fechaCorta(fecha)} · ${pesos(precio)}` : nueva === "presupuestado" ? pesos(precio) : datos.motivo?.trim().slice(0, 500);
  await db.from("cambios_estado_pedido").insert({
    pedido_id: pedidoId,
    estado_anterior: p.estado,
    estado_nuevo: etapaInfo(nueva).estado,
    motivo: [etapaInfo(nueva).titulo, detalle].filter(Boolean).join(" · "),
  });
  revalidatePath("/panel");
  revalidatePath(`/panel/${pedidoId}`);
  return { ok: true };
}

/** Marca el pedido como visto (deja de figurar como "Nuevo"). Solo la primera vez. */
export async function marcarVisto(pedidoId: string): Promise<void> {
  await exigirSesion();
  const { error } = await supabaseAdmin()
    .from("pedidos")
    .update({ visto_en: new Date().toISOString() })
    .eq("id", pedidoId)
    .is("visto_en", null);
  if (!error) revalidatePath("/panel");
}

/* ---------- Carga manual ---------- */

export type Origen = "whatsapp" | "telefono" | "presencial";
export type EstadoInicial = "pendiente_de_aprobacion" | "aprobado_pago_anticipado" | "entrega_confirmada";
export type ResultadoManual = { ok: true; id: string } | { ok: false; error: string };

/**
 * Pedido tomado por WhatsApp, teléfono o en persona, cargado desde el panel.
 * Usa las mismas validaciones y renglones que el pedido de la app; no manda mail.
 */
export async function cargarPedidoManual(
  p: Pedido,
  origen: Origen,
  estado: EstadoInicial,
  precios: Partial<Record<Servicio, number>>,
): Promise<ResultadoManual> {
  await exigirSesion();
  if (!["whatsapp", "telefono", "presencial"].includes(origen)) return { ok: false, error: "Elegí por dónde entró el pedido." };
  if (!["pendiente_de_aprobacion", "aprobado_pago_anticipado", "entrega_confirmada"].includes(estado)) return { ok: false, error: "Estado inválido." };

  for (const paso of ["servicio", "detalle", "direccion", "fecha", "pago"]) {
    const errores = validarPaso(paso, p, "", true);
    if (Object.keys(errores).length) return { ok: false, error: Object.values(errores)[0] };
  }
  const elegidos = serviciosOrdenados(p.servicios);
  const limpios: Partial<Record<Servicio, number>> = {};
  for (const s of elegidos) {
    const v = precios?.[s];
    if (v == null) continue;
    if (!Number.isFinite(v) || v < 0) return { ok: false, error: "Hay un precio inválido." };
    limpios[s] = v;
  }
  if (estado !== "pendiente_de_aprobacion" && elegidos.some((s) => limpios[s] == null))
    return { ok: false, error: "Para aprobarlo, cargá el precio de cada servicio (o guardalo como pendiente)." };

  try {
    const { id } = await insertarPedido(p, { origen, estado, visto: true, precios: limpios });
    await supabaseAdmin().from("cambios_estado_pedido").insert({
      pedido_id: id,
      estado_anterior: null,
      estado_nuevo: estado,
      motivo: `Cargado a mano · entró por ${NOMBRE_ORIGEN[origen]}`,
    });
    revalidatePath("/panel");
    return { ok: true, id };
  } catch (e) {
    console.error("cargarPedidoManual:", e instanceof Error ? e.message : e);
    return { ok: false, error: "No se pudo guardar el pedido." };
  }
}

/* ---------- Clientes anteriores ---------- */

export type ClienteAnterior = {
  nombre: string;
  whatsapp: string;
  tipoCliente: "particular" | "empresa";
  razonSocial: string;
  cuit: string;
  calle: string;
  esSanFrancisco: boolean;
  localidad: string;
  indicaciones: string;
  pago: "efectivo" | "transferencia" | "cuenta_corriente";
  ubicacionVolquete: "calle" | "terreno" | null;
  ultimo: string; // fecha del último pedido con esos datos
};

/**
 * Busca clientes en los pedidos anteriores (nombre, razón social, teléfono, CUIT o dirección)
 * para no cargar todo de cero. Una fila por cliente y dirección, lo más reciente primero.
 */
export async function buscarClientes(texto: string): Promise<ClienteAnterior[]> {
  await exigirSesion();
  // Solo letras, números y espacios: el texto va dentro de un filtro de la base.
  const q = String(texto ?? "").normalize("NFC").replace(/[^\p{L}\p{N} ]/gu, " ").trim().slice(0, 60);
  if (q.length < 2) return [];
  const digitos = q.replace(/\D/g, "");
  const filtros = [`nombre_recibe.ilike.%${q}%`, `razon_social.ilike.%${q}%`, `direccion.ilike.%${q}%`];
  if (digitos.length >= 3) filtros.push(`whatsapp.ilike.%${digitos}%`, `cuit.ilike.%${digitos}%`);

  const { data } = await supabaseAdmin()
    .from("pedidos")
    .select("nombre_recibe, whatsapp, tipo_cliente, razon_social, cuit, direccion, es_en_san_francisco, localidad, indicaciones, forma_pago, ubicacion_volquete, creado_en")
    .or(filtros.join(","))
    .order("creado_en", { ascending: false })
    .limit(60);

  const vistos = new Set<string>();
  const res: ClienteAnterior[] = [];
  for (const r of data ?? []) {
    const clave = `${r.whatsapp}|${String(r.direccion).toLowerCase().trim()}`;
    if (vistos.has(clave)) continue;
    vistos.add(clave);
    res.push({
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
    });
    if (res.length >= 8) break;
  }
  return res;
}
