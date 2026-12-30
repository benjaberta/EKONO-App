"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { supabaseAdmin } from "@/lib/supabaseServer";
import { aplicarEstado } from "@/lib/estados";
import { hoyArgentina } from "@/lib/guardarPedido";
import { pesos } from "@/lib/panel";
import { cobraEfectivo } from "@/lib/rutas";
import { numeroOrden, type DatosOrden } from "@/lib/orden";
import { anotarVolquetes } from "@/lib/planilla";
import type { NumerosVolquete } from "@/lib/volquetes";
import { leerCarga } from "@/lib/gasoil";
import { avisarChoferes, claveAvisos } from "@/lib/avisosChofer";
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

const DIA_MS = 86_400_000;

/** Momento real de una entrega que se mandó después (sin señal): hasta 7 días atrás. Si no sirve, ahora. */
function momentoReal(hechoEn: unknown) {
  const t = typeof hechoEn === "string" ? Date.parse(hechoEn) : NaN;
  const ahora = Date.now();
  return Number.isFinite(t) && t <= ahora && t > ahora - 7 * DIA_MS ? new Date(t) : new Date(ahora);
}

/**
 * La parada tiene que ser del camión en el que va el chofer, y de hoy. Si la entrega se hizo otro día
 * y llega tarde (`hecha`), vale la hoja desde ese día: la oficina la pudo haber pasado para más adelante.
 */
async function paradaPropia(pedidoId: string, hecha?: Date) {
  const ch = await exigirChofer();
  if (!UUID.test(pedidoId)) return { error: "Entrega inválida." } as const;
  const hoy = hoyArgentina();
  const { data: p } = await supabaseAdmin()
    .from("pedidos")
    .select("id, codigo_publico, estado, tipo, camion_id, ruta_fecha, forma_pago, total_estimado, hecho_por_chofer_id")
    .eq("id", pedidoId)
    .maybeSingle();
  // Ya la había marcado este chofer (se perdió la respuesta y el celular la mandó de nuevo).
  if (p && hecha && p.hecho_por_chofer_id === ch.id && (p.estado === "entregado" || p.estado === "retirado")) return { ch, p, repetida: true } as const;
  const diaHecha = hecha ? new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires" }).format(hecha) : hoy;
  const enFecha = !!p?.ruta_fecha && (diaHecha < hoy ? p.ruta_fecha >= diaHecha : p.ruta_fecha === hoy);
  const camion = enFecha ? await camionDelDia(ch, p!.ruta_fecha) : null;
  if (!p || !camion || p.camion_id !== camion.id) return { error: "Esta entrega ya no está en tu hoja de hoy. Actualizá la pantalla." } as const;
  return { ch, p, repetida: false } as const;
}

const listo = (pedidoId: string): Resultado => {
  revalidatePath("/chofer");
  revalidatePath("/panel/rutas");
  revalidatePath("/panel/planilla");
  revalidatePath("/panel");
  revalidatePath(`/panel/${pedidoId}`);
  return { ok: true };
};

const FIRMA = /^data:image\/png;base64,[A-Za-z0-9+/]+=*$/;

/**
 * Entregado (o retirado, si es un retiro). Las entregas llevan su orden de entrega: firma de quien
 * recibe o, si no está, cómo quedó. Los retiros no. `cobrado`: lo que cobró en efectivo, o null.
 * `hechoEn`: cuándo la hizo, si el celular la manda más tarde. Mandarla dos veces no la duplica.
 * `numeros`: los pintados en los volquetes. Si vienen mal quedan para completar en el panel: no frenan la entrega.
 */
export async function marcarHecha(pedidoId: string, cobrado: number | null, orden: DatosOrden | null, hechoEn?: string, numeros?: NumerosVolquete): Promise<Resultado> {
  const hecha = momentoReal(hechoEn);
  const r = await paradaPropia(pedidoId, hecha);
  if ("error" in r) return { ok: false, error: r.error! };
  const { ch, p } = r;
  if (r.repetida) {
    await anotarVolquetes(pedidoId, hecha, numeros, ch.nombre);
    return listo(pedidoId);
  }
  if (p.estado !== "entrega_confirmada") return { ok: false, error: "Esta entrega ya estaba marcada." };
  const monto = p.forma_pago === "efectivo" && cobrado != null && Number.isFinite(cobrado) && cobrado >= 0 ? Math.round(cobrado) : null;
  if (monto != null && monto > 100_000_000) return { ok: false, error: "Revisá el monto cobrado." };

  const db = supabaseAdmin();
  const volquetes = { cuando: hecha, chofer: ch.nombre, numeros: numeros ?? null };
  const nuevo = p.tipo === "retiro" ? "retirado" : "entregado";
  const cobro = !cobraEfectivo({ formaPago: p.forma_pago, total: p.total_estimado }) ? "" : monto != null ? ` · cobró ${pesos(monto)} en efectivo` : " · no cobró";
  const extra = { hecho_por_chofer_id: ch.id, cobrado_monto: monto, cobrado_en: monto != null ? hecha.toISOString() : null, problema: null, problema_en: null, ...(p.tipo === "retiro" ? {} : { entregado_en: hecha.toISOString() }) };

  if (p.tipo === "retiro") {
    const res = await aplicarEstado(pedidoId, nuevo, `Marcado por ${ch.nombre} desde la app${cobro}`, extra, volquetes);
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

  let { data: creada, error: eOrden } = await db
    .from("ordenes_entrega")
    .insert({ pedido_id: p.id, chofer_id: ch.id, creado_en: hecha.toISOString(), ...fila })
    .select("numero")
    .single();
  // Un intento anterior llegó a crear la orden pero no a marcar la entrega: se sigue con esa.
  if (eOrden?.code === "23505") ({ data: creada, error: eOrden } = await db.from("ordenes_entrega").select("numero").eq("pedido_id", p.id).single());
  if (eOrden || !creada) return { ok: false, error: "No se pudo guardar la orden. Probá de nuevo." };

  const firma = fila.firma_png ? ` · firmó ${fila.recibio}` : ` · sin firma (${fila.sin_firma})`;
  const res = await aplicarEstado(pedidoId, nuevo, `Marcado por ${ch.nombre} desde la app${cobro} · orden Nº ${numeroOrden(creada.numero)}${firma}`, extra, volquetes);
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

/* ---------- Foto de la entrega ---------- */

const MAX_FOTO = 900 * 1024;

/**
 * Foto de cómo quedó el volquete. Llega después de la entrega (el celular la guarda y la manda sola).
 * `esperar`: la entrega todavía no está marcada, hay que probar más tarde.
 */
export async function subirFoto(pedidoId: string, datos: FormData): Promise<Resultado | { ok: false; error: string; esperar: true }> {
  const ch = await exigirChofer();
  const foto = datos.get("foto");
  if (!UUID.test(pedidoId) || !(foto instanceof Blob) || foto.size > MAX_FOTO) return { ok: false, error: "Foto inválida." };
  const bytes = new Uint8Array(await foto.arrayBuffer());
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff) return { ok: false, error: "Foto inválida." };
  const db = supabaseAdmin();
  const { data: p } = await db.from("pedidos").select("id, estado, hecho_por_chofer_id, foto_path").eq("id", pedidoId).maybeSingle();
  if (p?.estado === "entrega_confirmada") return { ok: false, error: "Falta marcar la entrega.", esperar: true };
  if (!p || p.hecho_por_chofer_id !== ch.id) return { ok: false, error: "Esa entrega no es tuya." };
  if (p.foto_path) return { ok: true }; // ya había llegado
  const path = `${p.id}/${Date.now()}.jpg`;
  const { error } = await db.storage.from("fotos-entrega").upload(path, bytes, { contentType: "image/jpeg" });
  if (error) return { ok: false, error: "No se pudo subir.", esperar: true };
  const { error: e2 } = await db.from("pedidos").update({ foto_path: path }).eq("id", p.id);
  if (e2) return { ok: false, error: "No se pudo guardar.", esperar: true };
  revalidatePath(`/panel/${p.id}`);
  return { ok: true };
}

/* ---------- Gasoil ---------- */

/** Va a la misma lista que ve la oficina en Flota. `id` lo pone el celular: mandarla dos veces no la duplica. */
export async function cargarGasoilChofer(c: { id: string; camionId: string; litros: string; importe: string; km: string; estacion: string }): Promise<Resultado> {
  const ch = await exigirChofer();
  if (!UUID.test(c.id)) return { ok: false, error: "Datos inválidos." };
  const fecha = hoyArgentina();
  const db = supabaseAdmin();
  let camion = await camionDelDia(ch, fecha);
  if (!camion && UUID.test(c.camionId)) ({ data: camion } = await db.from("camiones").select("id, nombre").eq("id", c.camionId).eq("activo", true).maybeSingle());
  if (!camion) return { ok: false, error: "Elegí el camión." };
  const r = leerCarga(c);
  if (!r.ok) return r;
  const { error } = await db.from("cargas_gasoil").insert({ id: c.id, camion_id: camion.id, chofer_id: ch.id, fecha, ...r.datos, desde_app: true });
  if (error && error.code !== "23505") return { ok: false, error: "No se pudo guardar. Probá de nuevo." };
  return gasoilListo(camion.id);
}

/** El chofer puede borrar lo que cargó él mismo hoy, por si se equivocó. Lo demás, la oficina. */
export async function borrarGasoilChofer(id: string): Promise<Resultado> {
  const ch = await exigirChofer();
  if (!UUID.test(id)) return { ok: false, error: "Datos inválidos." };
  const { data, error } = await supabaseAdmin()
    .from("cargas_gasoil")
    .delete()
    .eq("id", id)
    .eq("chofer_id", ch.id)
    .eq("desde_app", true)
    .eq("fecha", hoyArgentina())
    .select("camion_id")
    .maybeSingle();
  if (error || !data) return { ok: false, error: "No se pudo borrar. Avisale a la oficina." };
  return gasoilListo(data.camion_id);
}

const gasoilListo = (camionId: string): Resultado => {
  revalidatePath("/chofer/gasoil");
  revalidatePath("/panel/flota");
  revalidatePath(`/panel/flota/${camionId}`);
  return { ok: true };
};

/* ---------- Avisos ---------- */

type Suscripcion = { endpoint?: string; keys?: { p256dh?: string; auth?: string } };
// Solo los servicios de avisos de los navegadores: el servidor no le escribe a cualquier dirección.
const SERVICIOS = /^https:\/\/([a-z0-9-]+\.)*(googleapis\.com|push\.apple\.com|push\.services\.mozilla\.com|notify\.windows\.com)\//i;

export async function activarAvisos(s: Suscripcion): Promise<Resultado> {
  const ch = await exigirChofer();
  if (!claveAvisos()) return { ok: false, error: "Los avisos todavía no están disponibles." };
  const { endpoint, keys } = s ?? {};
  if (typeof endpoint !== "string" || endpoint.length > 1000 || !SERVICIOS.test(endpoint) || typeof keys?.p256dh !== "string" || typeof keys?.auth !== "string" || keys.p256dh.length > 200 || keys.auth.length > 100)
    return { ok: false, error: "Este celular no admite avisos." };
  const { error } = await supabaseAdmin().from("avisos_chofer").upsert({ chofer_id: ch.id, endpoint, p256dh: keys.p256dh, auth: keys.auth }, { onConflict: "endpoint" });
  return error ? { ok: false, error: "No se pudo activar. Probá de nuevo." } : { ok: true };
}

export async function desactivarAvisos(endpoint: string): Promise<Resultado> {
  const ch = await exigirChofer();
  await supabaseAdmin().from("avisos_chofer").delete().eq("endpoint", String(endpoint)).eq("chofer_id", ch.id);
  return { ok: true };
}

export async function probarAviso(): Promise<Resultado> {
  const ch = await exigirChofer();
  const n = await avisarChoferes([ch.id], { titulo: "EKONO Chofer", texto: "Listo: así te van a llegar las paradas nuevas.", url: "/chofer", tag: "prueba" });
  return n ? { ok: true } : { ok: false, error: "No se pudo mandar el aviso. Desactivalos y activalos de nuevo." };
}

export async function salirChofer() {
  (await cookies()).delete({ name: COOKIE_CHOFER, path: "/chofer" });
  redirect("/chofer/ingresar");
}
