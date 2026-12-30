import "server-only";
import { revalidatePath } from "next/cache";
import { supabaseAdmin } from "@/lib/supabaseServer";
import { esEstado, type Estado } from "@/lib/panel";
import { nombreTipoPedido, volquetesDe } from "@/lib/recambio";
import { anotarLevantados, anotarVolquetes } from "@/lib/planilla";
import type { NumerosVolquete } from "@/lib/volquetes";
import { seguimientosDe, volquetesLevantados } from "@/lib/seguimiento";

type Resultado = { ok: true } | { ok: false; error: string };

/**
 * Cambia el estado de un pedido con todas sus reglas (sirve para el panel y la app del chofer;
 * quien llama ya verificó la sesión). `extra` agrega columnas al mismo update. `volquetes`: los números
 * que cargó el chofer, para la planilla.
 */
export async function aplicarEstado(pedidoId: string, nuevo: Estado, motivo?: string, extra: Record<string, unknown> = {}, volquetes?: { cuando: Date; chofer: string; numeros: Partial<NumerosVolquete> | null }): Promise<Resultado> {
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
    .update({ ...(nuevo === "entregado" ? { entregado_en: ahora } : {}), ...extra, estado: nuevo, actualizado_en: ahora })
    .eq("id", pedidoId);
  if (e1) return { ok: false, error: "No se pudo cambiar el estado." };

  await db.from("cambios_estado_pedido").insert({
    pedido_id: pedidoId,
    estado_anterior: pedido.estado,
    estado_nuevo: nuevo,
    motivo: motivo?.trim().slice(0, 500) || null,
  });

  // Planilla de la municipalidad: qué volquete se dejó o se llevó. Si se deshace la entrega, se saca.
  const seHizo = (pedido.tipo === "retiro" ? nuevo === "retirado" : nuevo === "entregado") && pedido.estado !== "retirado";
  if (seHizo) await anotarVolquetes(pedidoId, volquetes?.cuando ?? new Date(), volquetes?.numeros, volquetes?.chofer);
  else if (nuevo === "retirado" && pedido.estado === "entregado") await anotarLevantados(pedidoId, new Date());
  else if ((pedido.estado === "entregado" || pedido.estado === "retirado") && nuevo !== "entregado" && nuevo !== "retirado")
    await db.from("movimientos_volquete").delete().eq("pedido_id", pedidoId);

  // Recambio entregado o retiro hecho: los volquetes del pedido original ya no están en la calle.
  const hecho = (pedido.tipo === "recambio" && nuevo === "entregado") || (pedido.tipo === "retiro" && nuevo === "retirado");
  if (hecho && pedido.pedido_origen_id) await retirarOrigen(pedido.pedido_origen_id, pedidoId, pedido.tipo);

  return { ok: true };
}

/**
 * Marca como retirado el pedido original de un recambio o retiro, si ya se levantaron todos sus
 * volquetes. Si fue parcial (ej. 1 de 3), el original queda en obra con una nota en el historial.
 */
async function retirarOrigen(origenId: string, pedidoId: string, tipo: string) {
  const db = supabaseAdmin();
  const { data: o } = await db.from("pedidos").select("estado, pedido_items(servicio, cantidad)").eq("id", origenId).single();
  if (!o || o.estado !== "entregado") return;
  const seguimientos = await seguimientosDe(origenId);
  const hijo = seguimientos.find((s) => s.id === pedidoId);

  // Suma también los retiros parciales anteriores (1 de 3 y después 2 de 3 = todo retirado).
  const cubiertos = volquetesLevantados(seguimientos);
  const total = volquetesDe(o.pedido_items);
  // Si el pedido también tiene obrador o baño, esos siguen en obra: no se cierra hasta retirarlos.
  const quedanOtros = o.pedido_items.some((i: { servicio: string }) => i.servicio === "obrador" || i.servicio === "bano");
  const parcial = cubiertos < total || quedanOtros;
  const motivo = `${nombreTipoPedido(tipo)} ${hijo?.codigo_corto ?? ""}${cubiertos < total ? ` (${cubiertos} de ${total} volquetes)` : quedanOtros ? " (volquetes retirados; el obrador o baño sigue en obra)" : ""}`.trim();

  if (!parcial) await db.from("pedidos").update({ estado: "retirado", actualizado_en: new Date().toISOString() }).eq("id", origenId);
  await db.from("cambios_estado_pedido").insert({ pedido_id: origenId, estado_anterior: o.estado, estado_nuevo: parcial ? o.estado : "retirado", motivo });
  revalidatePath(`/panel/${origenId}`);
}
