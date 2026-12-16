"use server";

import { revalidatePath } from "next/cache";
import { supabaseAdmin } from "@/lib/supabaseServer";
import { avisarComprobante, avisarRespuestaPropuesta } from "@/lib/aviso";
import { textoPropuesta } from "@/lib/propuesta";
import { pesos } from "@/lib/panel";
import { CODIGO_VALIDO } from "@/lib/url";

const BUCKET = "comprobantes";
const MAX_BYTES = 10 * 1024 * 1024;
const EXTENSIONES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/heic": "heic",
  "image/heif": "heif",
  "application/pdf": "pdf",
};

type Subida = { ok: true; path: string; token: string } | { ok: false; error: string };
type Resultado = { ok: true } | { ok: false; error: string };

/** El pedido solo acepta comprobante si se paga por transferencia y EKONO ya lo aprobó. */
async function pedidoQueEsperaPago(codigo: string) {
  if (!CODIGO_VALIDO.test(codigo)) return null;
  const { data } = await supabaseAdmin()
    .from("pedidos")
    .select("id, codigo_publico, estado, forma_pago, nombre_recibe, razon_social, total_estimado, comprobante_path")
    .eq("codigo_publico", codigo)
    .maybeSingle();
  if (!data || data.forma_pago !== "transferencia" || data.estado !== "aprobado_pago_anticipado") return null;
  return data;
}

/** Paso 1: el servidor firma un enlace para que el navegador suba el archivo directo a Supabase. */
export async function prepararSubida(codigo: string, tipo: string, bytes: number): Promise<Subida> {
  const ext = EXTENSIONES[tipo];
  if (!ext) return { ok: false, error: "Subí una foto o captura (JPG, PNG) o un PDF." };
  if (!(bytes > 0) || bytes > MAX_BYTES) return { ok: false, error: "El archivo pesa más de 10 MB." };

  const pedido = await pedidoQueEsperaPago(codigo);
  if (!pedido) return { ok: false, error: "Este pedido no está esperando un comprobante." };

  const path = `${pedido.id}/${Date.now()}.${ext}`;
  const { data, error } = await supabaseAdmin().storage.from(BUCKET).createSignedUploadUrl(path);
  if (error || !data) {
    console.error("comprobante: no se pudo firmar la subida", error?.message);
    return { ok: false, error: "No pudimos preparar la subida. Probá de nuevo." };
  }
  return { ok: true, path: data.path, token: data.token };
}

/** Paso 2: con el archivo ya subido, lo asociamos al pedido y avisamos a EKONO. */
export async function confirmarSubida(codigo: string, path: string): Promise<Resultado> {
  const pedido = await pedidoQueEsperaPago(codigo);
  if (!pedido) return { ok: false, error: "Este pedido no está esperando un comprobante." };

  // Solo se aceptan archivos de la carpeta de este pedido, con el nombre que firmamos.
  const [carpeta, nombre, ...resto] = path.split("/");
  if (carpeta !== pedido.id || !nombre || resto.length || !/^\d+\.(jpg|png|webp|heic|heif|pdf)$/.test(nombre))
    return { ok: false, error: "Archivo inválido." };

  const db = supabaseAdmin();
  const { data: archivos } = await db.storage.from(BUCKET).list(carpeta, { search: nombre, limit: 1 });
  if (!archivos?.some((a) => a.name === nombre)) return { ok: false, error: "No encontramos el archivo. Probá subirlo de nuevo." };

  const { error } = await db
    .from("pedidos")
    .update({ comprobante_path: path, comprobante_subido_en: new Date().toISOString(), actualizado_en: new Date().toISOString() })
    .eq("id", pedido.id);
  if (error) return { ok: false, error: "No pudimos guardar el comprobante. Probá de nuevo." };

  // Si reemplazó uno anterior, borramos el viejo.
  if (pedido.comprobante_path && pedido.comprobante_path !== path) await db.storage.from(BUCKET).remove([pedido.comprobante_path]);

  await avisarComprobante({
    id: pedido.id,
    codigo: pedido.codigo_publico,
    cliente: pedido.razon_social || pedido.nombre_recibe,
    total: pesos(pedido.total_estimado == null ? null : Number(pedido.total_estimado)),
  });

  revalidatePath("/panel");
  revalidatePath(`/panel/${pedido.id}`);
  return { ok: true };
}

/**
 * Respuesta del cliente a la fecha que propuso EKONO. "aceptada" pasa a ser la fecha de entrega;
 * "otra" deja el pedido pendiente para coordinarlo por WhatsApp. En los dos casos se avisa a EKONO.
 */
export async function responderPropuesta(codigo: string, respuesta: "aceptada" | "otra"): Promise<Resultado> {
  if (!CODIGO_VALIDO.test(codigo) || (respuesta !== "aceptada" && respuesta !== "otra")) return { ok: false, error: "Pedido inválido." };
  const db = supabaseAdmin();
  const { data: p } = await db
    .from("pedidos")
    .select("id, codigo_publico, estado, tipo_cliente, nombre_recibe, razon_social, fecha_propuesta, horario_propuesto, propuesta_respuesta")
    .eq("codigo_publico", codigo)
    .maybeSingle();
  if (!p || p.estado !== "pendiente_de_aprobacion" || !p.fecha_propuesta) return { ok: false, error: "Esta propuesta ya no está vigente." };
  if (p.propuesta_respuesta) return { ok: true };

  const ahora = new Date().toISOString();
  const { error } = await db
    .from("pedidos")
    .update({
      propuesta_respuesta: respuesta,
      propuesta_respondida_en: ahora,
      visto_en: null, // que EKONO lo vea como novedad en el panel
      ...(respuesta === "aceptada"
        ? { fecha_solicitada: p.fecha_propuesta, horario: p.horario_propuesto ?? "todo", lo_antes_posible: false }
        : {}),
    })
    .eq("id", p.id)
    .is("propuesta_respuesta", null);
  if (error) return { ok: false, error: "No pudimos guardar tu respuesta. Probá de nuevo o escribinos por WhatsApp." };

  await db.from("cambios_estado_pedido").insert({
    pedido_id: p.id,
    estado_anterior: p.estado,
    estado_nuevo: p.estado,
    motivo: respuesta === "aceptada" ? `El cliente aceptó la fecha propuesta: ${textoPropuesta(p.fecha_propuesta, p.horario_propuesto)}` : "El cliente pidió otra fecha",
  });
  await avisarRespuestaPropuesta({
    id: p.id,
    codigo: p.codigo_publico,
    cliente: p.tipo_cliente === "industrial" && p.razon_social ? p.razon_social : p.nombre_recibe,
    aceptada: respuesta === "aceptada",
    fecha: textoPropuesta(p.fecha_propuesta, p.horario_propuesto),
  });
  revalidatePath(`/pedido/${codigo}`);
  revalidatePath("/panel");
  return { ok: true };
}
