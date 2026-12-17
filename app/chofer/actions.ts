"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { supabaseAdmin } from "@/lib/supabaseServer";
import { aplicarEstado } from "@/lib/estados";
import { hoyArgentina } from "@/lib/guardarPedido";
import { pesos } from "@/lib/panel";
import { numeroOrden, type DatosOrden } from "@/lib/orden";
import { COOKIE_CHOFER, camionDelDia, choferPorCodigo, exigirChofer, normalizarCodigo, opcionesCookie } from "@/lib/chofer";

type Resultado = { ok: true } | { ok: false; error: string };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function ingresarConCodigo(_: { error: string }, datos: FormData) {
  const codigo = normalizarCodigo(String(datos.get("codigo") ?? ""));
  const ch = await choferPorCodigo(codigo);
  if (!ch) return { error: "Código incorrecto. Revisalo o pedile uno nuevo a la oficina." };
  (await cookies()).set(COOKIE_CHOFER, codigo, opcionesCookie());
  redirect("/chofer");
}

/** La parada tiene que ser de hoy y del camión en el que va el chofer. */
async function paradaPropia(pedidoId: string) {
  const ch = await exigirChofer();
  if (!UUID.test(pedidoId)) return { error: "Entrega inválida." } as const;
  const hoy = hoyArgentina();
  const camion = await camionDelDia(ch, hoy);
  const { data: p } = await supabaseAdmin()
    .from("pedidos")
    .select("id, codigo_publico, estado, tipo, camion_id, ruta_fecha, forma_pago")
    .eq("id", pedidoId)
    .maybeSingle();
  if (!p || !camion || p.camion_id !== camion.id || p.ruta_fecha !== hoy) return { error: "Esta entrega ya no está en tu hoja de hoy. Actualizá la pantalla." } as const;
  return { ch, p } as const;
}

const listo = (pedidoId: string): Resultado => {
  revalidatePath("/chofer");
  revalidatePath("/panel/rutas");
  revalidatePath("/panel");
  revalidatePath(`/panel/${pedidoId}`);
  return { ok: true };
};

const FIRMA = /^data:image\/png;base64,[A-Za-z0-9+/]+=*$/;

/**
 * Entregado (o retirado, si es un retiro). Las entregas llevan su orden de entrega: firma de quien
 * recibe o, si no está, cómo quedó. Los retiros no. `cobrado`: lo que cobró en efectivo, o null.
 */
export async function marcarHecha(pedidoId: string, cobrado: number | null, orden: DatosOrden | null): Promise<Resultado> {
  const r = await paradaPropia(pedidoId);
  if ("error" in r) return { ok: false, error: r.error! };
  const { ch, p } = r;
  if (p.estado !== "entrega_confirmada") return { ok: false, error: "Esta entrega ya estaba marcada." };
  const monto = p.forma_pago === "efectivo" && cobrado != null && Number.isFinite(cobrado) && cobrado >= 0 ? Math.round(cobrado) : null;
  if (monto != null && monto > 100_000_000) return { ok: false, error: "Revisá el monto cobrado." };

  const db = supabaseAdmin();
  const nuevo = p.tipo === "retiro" ? "retirado" : "entregado";
  const cobro = p.forma_pago !== "efectivo" ? "" : monto != null ? ` · cobró ${pesos(monto)} en efectivo` : " · no cobró";
  const extra = { hecho_por_chofer_id: ch.id, cobrado_monto: monto, cobrado_en: monto != null ? new Date().toISOString() : null, problema: null, problema_en: null };

  if (p.tipo === "retiro") {
    const res = await aplicarEstado(pedidoId, nuevo, `Marcado por ${ch.nombre} desde la app${cobro}`, extra);
    return res.ok ? listo(pedidoId) : res;
  }

  // La orden de entrega: firma + aclaración, o que el cliente no estaba.
  if (!orden) return { ok: false, error: "Falta la orden de entrega." };
  const fila =
    orden && "firma" in orden
      ? { recibio: String(orden.recibio ?? "").trim().slice(0, 80), firma_png: String(orden.firma ?? ""), sin_firma: null }
      : { recibio: null, firma_png: null, sin_firma: String(orden?.sinFirma ?? "").trim().slice(0, 280) };
  if (fila.firma_png != null) {
    if ((fila.recibio ?? "").length < 2) return { ok: false, error: "Escribí el nombre de quien recibe." };
    if (!FIRMA.test(fila.firma_png) || fila.firma_png.length > 300_000) return { ok: false, error: "La firma no se pudo leer. Borrala y firmá de nuevo." };
  } else if ((fila.sin_firma ?? "").length < 3) return { ok: false, error: "Contá por qué no se firmó." };

  const { data: creada, error: eOrden } = await db
    .from("ordenes_entrega")
    .insert({ pedido_id: p.id, chofer_id: ch.id, ...fila })
    .select("numero")
    .single();
  if (eOrden || !creada) return { ok: false, error: "No se pudo guardar la orden. Probá de nuevo." };

  const firma = fila.firma_png ? ` · firmó ${fila.recibio}` : ` · sin firma (${fila.sin_firma})`;
  const res = await aplicarEstado(pedidoId, nuevo, `Marcado por ${ch.nombre} desde la app${cobro} · orden Nº ${numeroOrden(creada.numero)}${firma}`, extra);
  if (!res.ok) {
    await db.from("ordenes_entrega").delete().eq("numero", creada.numero);
    return res;
  }
  return listo(pedidoId);
}

/** "No se pudo": queda avisado en el panel; la parada sigue pendiente. */
export async function reportarProblema(pedidoId: string, texto: string): Promise<Resultado> {
  const r = await paradaPropia(pedidoId);
  if ("error" in r) return { ok: false, error: r.error! };
  const { ch, p } = r;
  const motivo = String(texto ?? "").trim().slice(0, 280);
  if (motivo.length < 3) return { ok: false, error: "Contá brevemente qué pasó." };
  const db = supabaseAdmin();
  const { error } = await db.from("pedidos").update({ problema: `${ch.nombre}: ${motivo}`, problema_en: new Date().toISOString() }).eq("id", p.id);
  if (error) return { ok: false, error: "No se pudo avisar. Probá de nuevo." };
  await db.from("cambios_estado_pedido").insert({ pedido_id: p.id, estado_anterior: p.estado, estado_nuevo: p.estado, motivo: `No se pudo (${ch.nombre}): ${motivo}` });
  return listo(pedidoId);
}

export async function salirChofer() {
  (await cookies()).delete({ name: COOKIE_CHOFER, path: "/chofer" });
  redirect("/chofer/ingresar");
}
