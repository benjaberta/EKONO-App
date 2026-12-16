"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { supabaseAdmin } from "@/lib/supabaseServer";
import { aplicarEstado } from "@/lib/estados";
import { hoyArgentina } from "@/lib/guardarPedido";
import { pesos } from "@/lib/panel";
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

/** Entregado (o retirado, si es un retiro). `cobrado`: lo que cobró en efectivo, o null si no cobró. */
export async function marcarHecha(pedidoId: string, cobrado: number | null): Promise<Resultado> {
  const r = await paradaPropia(pedidoId);
  if ("error" in r) return { ok: false, error: r.error! };
  const { ch, p } = r;
  if (p.estado !== "entrega_confirmada") return { ok: false, error: "Esta entrega ya estaba marcada." };
  const monto = p.forma_pago === "efectivo" && cobrado != null && Number.isFinite(cobrado) && cobrado >= 0 ? Math.round(cobrado) : null;
  if (monto != null && monto > 100_000_000) return { ok: false, error: "Revisá el monto cobrado." };

  const nuevo = p.tipo === "retiro" ? "retirado" : "entregado";
  const cobro = p.forma_pago !== "efectivo" ? "" : monto != null ? ` · cobró ${pesos(monto)} en efectivo` : " · no cobró";
  const ahora = new Date().toISOString();
  const res = await aplicarEstado(pedidoId, nuevo, `Marcado por ${ch.nombre} desde la app${cobro}`, {
    hecho_por_chofer_id: ch.id,
    cobrado_monto: monto,
    cobrado_en: monto != null ? ahora : null,
    problema: null,
    problema_en: null,
  });
  return res.ok ? listo(pedidoId) : res;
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
