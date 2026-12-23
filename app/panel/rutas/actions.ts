"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { avisarHojaPasada, avisarParadaNueva } from "@/lib/avisosChofer";
import { supabaseAdmin } from "@/lib/supabaseServer";
import { exigirSesion } from "@/lib/sesion";
import { soloDigitos } from "@/lib/pedido";
import { camionSegun, codigoLegible, codigoNuevo, hashAcceso } from "@/lib/chofer";
import { urlBase } from "@/lib/url";
import { aplicarEstado } from "@/lib/estados";
import { hoyArgentina } from "@/lib/guardarPedido";
import { crearSeguimiento, estaAbierto, seguimientosDe, volquetesQueQuedan } from "@/lib/seguimiento";

type Resultado = { ok: true } | { ok: false; error: string };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const FECHA = /^\d{4}-\d{2}-\d{2}$/;

const listo = (): Resultado => {
  revalidatePath("/panel/rutas");
  revalidatePath("/panel");
  return { ok: true };
};

/* ---------- Camiones y choferes ---------- */

export async function guardarCamion(c: { id?: string; nombre: string; activo: boolean }): Promise<Resultado> {
  await exigirSesion();
  const nombre = String(c.nombre ?? "").trim().slice(0, 60);
  if (!nombre) return { ok: false, error: "Poné un nombre (ej.: Camión 1 o la patente)." };
  const db = supabaseAdmin();
  const { error } = c.id && UUID.test(c.id)
    ? await db.from("camiones").update({ nombre, activo: !!c.activo }).eq("id", c.id)
    : await db.from("camiones").insert({ nombre, activo: true });
  if (error) return { ok: false, error: "No se pudo guardar el camión." };
  revalidatePath("/panel/rutas/choferes");
  return listo();
}

export async function guardarChofer(c: { id?: string; nombre: string; whatsapp: string; camionHabitualId: string | null; activo: boolean }): Promise<Resultado> {
  await exigirSesion();
  const nombre = String(c.nombre ?? "").trim().slice(0, 80);
  let wa = soloDigitos(String(c.whatsapp ?? ""));
  if (wa.startsWith("549")) wa = wa.slice(3);
  else if (wa.startsWith("54")) wa = wa.slice(2);
  if (nombre.length < 2) return { ok: false, error: "Poné el nombre del chofer." };
  if (wa.length < 10 || wa.length > 13) return { ok: false, error: "El WhatsApp tiene que tener característica, ej. 3564 15-123456." };
  const camion = c.camionHabitualId && UUID.test(c.camionHabitualId) ? c.camionHabitualId : null;
  const fila = { nombre, whatsapp: wa, camion_habitual_id: camion, activo: c.id ? !!c.activo : true };
  const db = supabaseAdmin();
  const { error } = c.id && UUID.test(c.id) ? await db.from("choferes").update(fila).eq("id", c.id) : await db.from("choferes").insert(fila);
  if (error) return { ok: false, error: "No se pudo guardar el chofer." };
  revalidatePath("/panel/rutas/choferes");
  return listo();
}

/**
 * Acceso nuevo a la app del chofer. Devuelve el enlace y el código para mandárselo por WhatsApp;
 * el acceso anterior deja de funcionar (sirve si cambia o pierde el celular).
 */
export async function nuevoAcceso(choferId: string): Promise<{ ok: true; url: string; codigo: string } | { ok: false; error: string }> {
  await exigirSesion();
  if (!UUID.test(choferId)) return { ok: false, error: "Datos inválidos." };
  const codigo = codigoNuevo();
  const { error } = await supabaseAdmin()
    .from("choferes")
    .update({ acceso_hash: hashAcceso(codigo), acceso_creado_en: new Date().toISOString() })
    .eq("id", choferId)
    .eq("activo", true);
  if (error) return { ok: false, error: "No se pudo crear el acceso." };
  // El celular anterior deja de recibir avisos.
  await supabaseAdmin().from("avisos_chofer").delete().eq("chofer_id", choferId);
  revalidatePath("/panel/rutas/choferes");
  return { ok: true, url: `${urlBase()}/chofer/acceso/${codigo}`, codigo: codigoLegible(codigo) };
}

/* ---------- Quién va en cada camión ese día ---------- */

export async function guardarDotacion(fecha: string, camionId: string, choferIds: string[]): Promise<Resultado> {
  await exigirSesion();
  if (!FECHA.test(fecha) || !UUID.test(camionId) || !Array.isArray(choferIds) || choferIds.some((x) => !UUID.test(x)))
    return { ok: false, error: "Datos inválidos." };
  const db = supabaseAdmin();
  // Cada chofer va en un solo camión por día: se lo saca de donde estuviera ese día.
  await db.from("dotaciones").delete().eq("fecha", fecha).eq("camion_id", camionId);
  if (choferIds.length) {
    await db.from("dotaciones").delete().eq("fecha", fecha).in("chofer_id", choferIds);
    const { error } = await db.from("dotaciones").insert(choferIds.map((chofer_id) => ({ fecha, chofer_id, camion_id: camionId })));
    if (error) return { ok: false, error: "No se pudo guardar quién va en el camión." };
  }
  // Sin nadie elegido, ese camión vuelve a sus choferes habituales.
  return listo();
}

/* ---------- Asignar y ordenar pedidos ---------- */

async function proximoOrden(camionId: string, fecha: string) {
  const { data } = await supabaseAdmin()
    .from("pedidos")
    .select("ruta_orden")
    .eq("camion_id", camionId)
    .eq("ruta_fecha", fecha)
    .order("ruta_orden", { ascending: false })
    .limit(1)
    .maybeSingle();
  return (data?.ruta_orden ?? 0) + 1;
}

/**
 * La oficina programa el retiro de los volquetes de un pedido entregado y lo pone en la hoja de un
 * camión, todo en un toque. Sin camión (el cliente avisó que está listo y todavía no se decidió
 * cuándo ir), queda en "Retiros para asignar". Va sin cargo; si se cobra, el precio se cambia en el pedido del retiro.
 */
export async function programarRetiro(origenId: string, camionId: string | null, fecha: string, cantidad: number): Promise<Resultado> {
  await exigirSesion();
  if (!UUID.test(origenId) || (camionId !== null && !UUID.test(camionId)) || !FECHA.test(fecha)) return { ok: false, error: "Datos inválidos." };
  if (camionId && fecha < hoyArgentina()) return { ok: false, error: "Ese día ya pasó. Elegí hoy o un día que viene." };
  const db = supabaseAdmin();
  const { data: o } = await db.from("pedidos").select("*, pedido_items(servicio, cantidad)").eq("id", origenId).maybeSingle();
  if (!o || o.estado !== "entregado" || o.suelo_etapa) return { ok: false, error: "Ese pedido no tiene volquetes en obra." };
  try {
    const seguimientos = await seguimientosDe(o.id);
    const abierto = seguimientos.find(estaAbierto);
    if (abierto) return { ok: false, error: `Ya hay un recambio o retiro en curso de ese pedido (${abierto.codigo_publico}).` };
    const quedan = volquetesQueQuedan(o.pedido_items, seguimientos);
    if (!Number.isInteger(cantidad) || cantidad < 1 || cantidad > quedan) return { ok: false, error: "Revisá cuántos volquetes hay que retirar." };

    const { id } = await crearSeguimiento(
      o,
      { tipo: "retiro", cantidad, fecha: camionId ? fecha : hoyArgentina(), loAntesPosible: !camionId, descripcion: "Retiro de volquete", precio: 0 },
      { estado: "entrega_confirmada", visto_en: new Date().toISOString(), ...(camionId ? { camion_id: camionId, ruta_fecha: fecha, ruta_orden: await proximoOrden(camionId, fecha) } : {}) },
    );
    await db.from("cambios_estado_pedido").insert({ pedido_id: id, estado_anterior: null, estado_nuevo: "entrega_confirmada", motivo: camionId ? "Retiro programado por la oficina" : "El cliente avisó que está listo para retirar" });
    if (camionId) after(() => avisarParadaNueva(id));
  } catch (e) {
    console.error("programarRetiro:", e instanceof Error ? e.message : e);
    return { ok: false, error: "No se pudo programar el retiro. Probá de nuevo." };
  }
  revalidatePath(`/panel/${origenId}`);
  return listo();
}

/** Un retiro que al final no va: el volquete sigue en obra y se puede volver a programar. */
export async function cancelarRetiro(pedidoId: string): Promise<Resultado> {
  await exigirSesion();
  if (!UUID.test(pedidoId)) return { ok: false, error: "Datos inválidos." };
  const db = supabaseAdmin();
  const { data: p } = await db.from("pedidos").select("tipo, estado").eq("id", pedidoId).maybeSingle();
  if (p?.tipo !== "retiro" || p.estado !== "entrega_confirmada") return { ok: false, error: "Ese retiro ya no se puede cancelar." };
  const r = await aplicarEstado(pedidoId, "rechazado", "Retiro cancelado por la oficina: el volquete sigue en obra", { camion_id: null, ruta_fecha: null, ruta_orden: null });
  return r.ok ? listo() : r;
}

export async function asignarPedido(pedidoId: string, camionId: string, fecha: string): Promise<Resultado> {
  await exigirSesion();
  if (!UUID.test(pedidoId) || !UUID.test(camionId) || !FECHA.test(fecha)) return { ok: false, error: "Datos inválidos." };
  const db = supabaseAdmin();
  const orden = await proximoOrden(camionId, fecha);
  const { error } = await db
    .from("pedidos")
    // Se intenta de nuevo: el "No se pudo" anterior queda en el historial, no en la hoja nueva.
    .update({ camion_id: camionId, ruta_fecha: fecha, ruta_orden: orden, problema: null, problema_en: null })
    .eq("id", pedidoId)
    .not("estado", "in", "(rechazado,pendiente_de_aprobacion)");
  if (error) return { ok: false, error: "No se pudo asignar el pedido." };
  after(() => avisarParadaNueva(pedidoId));
  return listo();
}

/**
 * Se rompió un camión: todo lo que le falta ese día pasa al final de la hoja de otro. Lo ya hecho queda
 * donde se hizo. `conChoferes`: los que iban en el roto se suben al otro.
 */
export async function pasarHoja(origenId: string, destinoId: string, fecha: string, conChoferes: boolean): Promise<Resultado> {
  await exigirSesion();
  if (!UUID.test(origenId) || !UUID.test(destinoId) || origenId === destinoId || !FECHA.test(fecha)) return { ok: false, error: "Datos inválidos." };
  if (fecha < hoyArgentina()) return { ok: false, error: "Ese día ya pasó." };
  const db = supabaseAdmin();
  const [{ data: destino }, { data: faltan }] = await Promise.all([
    db.from("camiones").select("id").eq("id", destinoId).eq("activo", true).maybeSingle(),
    db.from("pedidos").select("id").eq("camion_id", origenId).eq("ruta_fecha", fecha).eq("estado", "entrega_confirmada").order("ruta_orden"),
  ]);
  if (!destino) return { ok: false, error: "Ese camión no está activo." };
  if (!faltan?.length) return { ok: false, error: "No quedan paradas para pasar." };

  // Primero la gente: así el que se sube ve las paradas apenas llegan.
  if (conChoferes) {
    const [{ data: dot }, { data: choferes }] = await Promise.all([
      db.from("dotaciones").select("chofer_id, camion_id").eq("fecha", fecha),
      db.from("choferes").select("id, nombre, camion_habitual_id").eq("activo", true),
    ]);
    const juntos = (choferes ?? []).filter((c) => [origenId, destinoId].includes(camionSegun({ id: c.id, nombre: c.nombre, camionHabitualId: c.camion_habitual_id }, dot ?? []) ?? "")).map((c) => c.id as string);
    const r = await guardarDotacion(fecha, destinoId, juntos);
    if (!r.ok) return r;
  }
  let orden = await proximoOrden(destinoId, fecha);
  let pasadas = 0;
  for (const p of faltan) {
    // Si el chofer la marcó recién, queda en el camión donde la hizo.
    const { data, error } = await db.from("pedidos").update({ camion_id: destinoId, ruta_orden: orden }).eq("id", p.id).eq("camion_id", origenId).eq("estado", "entrega_confirmada").select("id");
    if (error) {
      listo();
      return { ok: false, error: `Se pasaron ${pasadas} de ${faltan.length} paradas. Tocá de nuevo para pasar el resto.` };
    }
    if (data.length) {
      orden++;
      pasadas++;
    }
  }
  after(() => avisarHojaPasada(destinoId, fecha, pasadas));
  return listo();
}

export async function quitarDeRuta(pedidoId: string): Promise<Resultado> {
  await exigirSesion();
  if (!UUID.test(pedidoId)) return { ok: false, error: "Datos inválidos." };
  const { error } = await supabaseAdmin().from("pedidos").update({ camion_id: null, ruta_fecha: null, ruta_orden: null }).eq("id", pedidoId);
  if (error) return { ok: false, error: "No se pudo sacar de la hoja de ruta." };
  return listo();
}

/** Sube o baja una parada dentro de la hoja de su camión (intercambia con la vecina). */
export async function moverParada(pedidoId: string, direccion: -1 | 1): Promise<Resultado> {
  await exigirSesion();
  if (!UUID.test(pedidoId) || (direccion !== -1 && direccion !== 1)) return { ok: false, error: "Datos inválidos." };
  const db = supabaseAdmin();
  const { data: p } = await db.from("pedidos").select("camion_id, ruta_fecha").eq("id", pedidoId).single();
  if (!p?.camion_id || !p.ruta_fecha) return { ok: false, error: "El pedido no está en una hoja de ruta." };
  const { data: paradas } = await db
    .from("pedidos")
    .select("id, ruta_orden")
    .eq("camion_id", p.camion_id)
    .eq("ruta_fecha", p.ruta_fecha)
    .order("ruta_orden")
    .order("id");
  const lista = paradas ?? [];
  const i = lista.findIndex((x) => x.id === pedidoId);
  const j = i + direccion;
  if (i < 0 || j < 0 || j >= lista.length) return { ok: true };
  [lista[i], lista[j]] = [lista[j], lista[i]];
  // Se renumera toda la hoja (1, 2, 3…) para que el orden quede prolijo.
  for (const [n, x] of lista.entries()) await db.from("pedidos").update({ ruta_orden: n + 1 }).eq("id", x.id);
  return listo();
}
