"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { supabaseAdmin } from "@/lib/supabaseServer";
import { abrirSesion, cerrarSesion, credencialesValidas, exigirSesion } from "@/lib/sesion";
import { esEstado, type Estado } from "@/lib/panel";
import { nombreTipoPedido, volquetesDe } from "@/lib/recambio";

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
export async function cambiarEstado(pedidoId: string, nuevo: Estado, motivo?: string): Promise<ResultadoPanel> {
  await exigirSesion();
  if (!esEstado(nuevo)) return { ok: false, error: "Estado inválido." };
  const db = supabaseAdmin();

  const { data: pedido, error } = await db
    .from("pedidos")
    .select("estado, total_estimado, tipo, pedido_origen_id, pedido_items(servicio, cantidad)")
    .eq("id", pedidoId)
    .single();
  if (error || !pedido) return { ok: false, error: "No se encontró el pedido." };
  if (pedido.estado === nuevo) return { ok: true };

  // "Retirado": un volquete entregado que ya se levantó, o un pedido de retiro que se hizo.
  if (nuevo === "retirado" && !(pedido.estado === "entregado" || (pedido.tipo === "retiro" && pedido.estado === "entrega_confirmada")))
    return { ok: false, error: "Solo se puede marcar como retirado lo que ya está entregado." };
  if (nuevo === "entregado" && pedido.tipo === "retiro") return { ok: false, error: "Un retiro se marca como retirado." };

  const aprueba = nuevo === "aprobado_pago_anticipado" || nuevo === "entrega_confirmada";
  if (aprueba && pedido.total_estimado == null) return { ok: false, error: "Cargá el precio de todos los renglones antes de aprobar." };
  if (nuevo === "rechazado" && !motivo?.trim()) return { ok: false, error: "Escribí el motivo del rechazo." };

  const ahora = new Date().toISOString();
  const { error: e1 } = await db
    .from("pedidos")
    .update({ estado: nuevo, actualizado_en: ahora, ...(nuevo === "entregado" ? { entregado_en: ahora } : {}) })
    .eq("id", pedidoId);
  if (e1) return { ok: false, error: "No se pudo cambiar el estado." };

  await db.from("cambios_estado_pedido").insert({
    pedido_id: pedidoId,
    estado_anterior: pedido.estado,
    estado_nuevo: nuevo,
    motivo: motivo?.trim().slice(0, 500) || null,
  });

  // Recambio entregado o retiro hecho: los volquetes del pedido original ya no están en la calle.
  const hecho = (pedido.tipo === "recambio" && nuevo === "entregado") || (pedido.tipo === "retiro" && nuevo === "retirado");
  if (hecho && pedido.pedido_origen_id) await retirarOrigen(pedido.pedido_origen_id, pedidoId, pedido.tipo, pedido.pedido_items);

  revalidatePath("/panel");
  revalidatePath(`/panel/${pedidoId}`);
  return { ok: true };
}

/**
 * Marca como retirado el pedido original de un recambio o retiro, si este cubrió todos sus
 * volquetes. Si fue parcial (ej. 1 de 3), el original queda en obra con una nota en el historial.
 */
async function retirarOrigen(origenId: string, pedidoId: string, tipo: string, items: { servicio: string; cantidad: number }[]) {
  const db = supabaseAdmin();
  const { data: o } = await db.from("pedidos").select("estado, pedido_items(servicio, cantidad)").eq("id", origenId).single();
  if (!o || o.estado !== "entregado") return;
  const { data: hijo } = await db.from("pedidos").select("codigo_publico").eq("id", pedidoId).single();

  const cubiertos = items.filter((i) => i.servicio === "volquete" || i.servicio === "retiro_volquete").reduce((n, i) => n + i.cantidad, 0);
  const total = volquetesDe(o.pedido_items);
  const parcial = cubiertos < total;
  const motivo = `${nombreTipoPedido(tipo)} ${hijo?.codigo_publico ?? ""}${parcial ? ` (${cubiertos} de ${total} volquetes)` : ""}`.trim();

  if (!parcial) await db.from("pedidos").update({ estado: "retirado", actualizado_en: new Date().toISOString() }).eq("id", origenId);
  await db.from("cambios_estado_pedido").insert({ pedido_id: origenId, estado_anterior: o.estado, estado_nuevo: parcial ? o.estado : "retirado", motivo });
  revalidatePath(`/panel/${origenId}`);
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
