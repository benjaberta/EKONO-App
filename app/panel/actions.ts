"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { supabaseAdmin } from "@/lib/supabaseServer";
import { abrirSesion, cerrarSesion, credencialesValidas, exigirSesion } from "@/lib/sesion";
import { esEstado, type Estado } from "@/lib/panel";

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

  const { data: pedido, error } = await db.from("pedidos").select("estado, total_estimado").eq("id", pedidoId).single();
  if (error || !pedido) return { ok: false, error: "No se encontró el pedido." };
  if (pedido.estado === nuevo) return { ok: true };

  const aprueba = nuevo === "aprobado_pago_anticipado" || nuevo === "entrega_confirmada";
  if (aprueba && pedido.total_estimado == null) return { ok: false, error: "Cargá el precio de todos los renglones antes de aprobar." };
  if (nuevo === "rechazado" && !motivo?.trim()) return { ok: false, error: "Escribí el motivo del rechazo." };

  const { error: e1 } = await db
    .from("pedidos")
    .update({ estado: nuevo, actualizado_en: new Date().toISOString() })
    .eq("id", pedidoId);
  if (e1) return { ok: false, error: "No se pudo cambiar el estado." };

  await db.from("cambios_estado_pedido").insert({
    pedido_id: pedidoId,
    estado_anterior: pedido.estado,
    estado_nuevo: nuevo,
    motivo: motivo?.trim().slice(0, 500) || null,
  });

  revalidatePath("/panel");
  revalidatePath(`/panel/${pedidoId}`);
  return { ok: true };
}
