"use server";

import { revalidatePath } from "next/cache";
import { supabaseAdmin } from "@/lib/supabaseServer";
import { exigirSesion } from "@/lib/sesion";
import { codigoLegible, codigoNuevo } from "@/lib/chofer";
import { hashAccesoEmpresa } from "@/lib/portal";
import { urlBase } from "@/lib/url";
import { esPeriodo, ITEMS_TARIFA, lineasValidas, totalDe } from "@/lib/cuenta";
import { lineasDelMes } from "@/lib/cuentaServidor";

type Resultado = { ok: true } | { ok: false; error: string };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const FECHA = /^\d{4}-\d{2}-\d{2}$/;
const digitos = (s: string) => String(s ?? "").replace(/\D/g, "");
const texto = (x: unknown, max: number) => String(x ?? "").trim().slice(0, max) || null;

/** CUIT válido (dígito verificador). */
function cuitValido(c: string) {
  if (!/^\d{11}$/.test(c)) return false;
  const pesosCuit = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2];
  const suma = pesosCuit.reduce((n, p, i) => n + p * Number(c[i]), 0);
  let dv = 11 - (suma % 11);
  if (dv === 11) dv = 0;
  if (dv === 10) dv = 9;
  return dv === Number(c[10]);
}

const refrescar = (id?: string) => {
  revalidatePath("/panel/empresas");
  if (id) revalidatePath(`/panel/empresas/${id}`);
};

export type DatosEmpresa = { razonSocial: string; cuit: string; whatsapp: string; email: string; cuentaCorriente: boolean; observaciones: string };

export async function guardarEmpresa(id: string | null, d: DatosEmpresa): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  await exigirSesion();
  const razon = String(d.razonSocial ?? "").trim().slice(0, 200);
  const cuit = digitos(d.cuit);
  if (razon.length < 2) return { ok: false, error: "Poné la razón social." };
  if (!cuitValido(cuit)) return { ok: false, error: "Revisá el CUIT: son 11 números y el último no coincide." };
  let wa = digitos(d.whatsapp);
  if (wa.startsWith("54")) wa = wa.slice(2);
  if (wa && (wa.length < 10 || wa.length > 13)) return { ok: false, error: "El WhatsApp tiene que tener característica, ej. 3564 15-123456." };
  const email = texto(d.email, 120);
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, error: "Revisá el email." };
  const fila = { razon_social: razon, cuit, whatsapp: wa || null, email, cuenta_corriente_habilitada: !!d.cuentaCorriente, observaciones: texto(d.observaciones, 500), actualizado_en: new Date().toISOString() };
  const db = supabaseAdmin();
  if (id) {
    if (!UUID.test(id)) return { ok: false, error: "Datos inválidos." };
    const { error } = await db.from("empresas").update(fila).eq("id", id);
    if (error) return { ok: false, error: error.code === "23505" ? "Ya hay otra empresa con ese CUIT." : "No se pudo guardar." };
    refrescar(id);
    return { ok: true, id };
  }
  const { count } = await db.from("empresas").select("id", { count: "exact", head: true });
  for (let n = (count ?? 0) + 1, intento = 0; intento < 5; intento++, n++) {
    const { data, error } = await db.from("empresas").insert({ ...fila, codigo_cliente: `EMP-${String(n).padStart(4, "0")}` }).select("id").single();
    if (!error) {
      refrescar(data.id);
      return { ok: true, id: data.id };
    }
    if (error.code !== "23505") return { ok: false, error: "No se pudo guardar." };
    const { data: misma } = await db.from("empresas").select("id").eq("cuit", cuit).maybeSingle();
    if (misma) return { ok: false, error: "Esa empresa ya está cargada (mismo CUIT)." };
  }
  return { ok: false, error: "No se pudo guardar." };
}

export async function activarEmpresa(id: string, activa: boolean): Promise<Resultado> {
  await exigirSesion();
  if (!UUID.test(id)) return { ok: false, error: "Datos inválidos." };
  const { error } = await supabaseAdmin().from("empresas").update({ activa, ...(activa ? {} : { acceso_hash: null }) }).eq("id", id);
  if (error) return { ok: false, error: "No se pudo guardar." };
  refrescar(id);
  return { ok: true };
}

/** Acceso nuevo al portal (invalida el anterior). Devuelve el enlace para mandar por WhatsApp. */
export async function nuevoAccesoEmpresa(id: string): Promise<{ ok: true; url: string; codigo: string } | { ok: false; error: string }> {
  await exigirSesion();
  if (!UUID.test(id)) return { ok: false, error: "Datos inválidos." };
  const codigo = codigoNuevo();
  const { error } = await supabaseAdmin()
    .from("empresas")
    .update({ acceso_hash: hashAccesoEmpresa(codigo), acceso_creado_en: new Date().toISOString() })
    .eq("id", id)
    .eq("activa", true);
  if (error) return { ok: false, error: "No se pudo crear el acceso." };
  refrescar(id);
  return { ok: true, url: `${urlBase()}/empresa/acceso/${codigo}`, codigo: codigoLegible(codigo) };
}

/* ---------- Tarifas propias ---------- */

export async function guardarTarifas(empresaId: string, precios: Record<string, string>): Promise<Resultado> {
  await exigirSesion();
  if (!UUID.test(empresaId)) return { ok: false, error: "Datos inválidos." };
  const db = supabaseAdmin();
  const hoy = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Cordoba" }).format(new Date());
  const ayer = new Date(Date.parse(hoy) - 86_400_000).toISOString().slice(0, 10);
  const { data: actuales } = await db.from("tarifas").select("id, item, precio_unitario, vigente_desde").eq("empresa_id", empresaId).is("vigente_hasta", null);
  for (const t of ITEMS_TARIFA) {
    const crudo = String(precios[t.item] ?? "").replace(/\D/g, "");
    const nuevo = crudo ? Number(crudo) : null;
    if (nuevo != null && (nuevo <= 0 || nuevo > 1e9)) return { ok: false, error: "Revisá los precios." };
    const actual = (actuales ?? []).find((a) => a.item === t.item);
    if (actual && nuevo != null && Number(actual.precio_unitario) === nuevo) continue;
    if (!actual && nuevo == null) continue;
    if (actual) {
      // Si se cargó hoy se corrige; si no, se cierra y queda en el historial.
      if (actual.vigente_desde === hoy) await db.from("tarifas").delete().eq("id", actual.id);
      else await db.from("tarifas").update({ vigente_hasta: ayer }).eq("id", actual.id);
    }
    if (nuevo != null) {
      const { error } = await db.from("tarifas").insert({ tipo_cliente: "industrial", empresa_id: empresaId, item: t.item, precio_unitario: nuevo, unidad: t.unidad, vigente_desde: hoy });
      if (error) return { ok: false, error: "No se pudo guardar la tarifa." };
    }
  }
  refrescar(empresaId);
  return { ok: true };
}

/* ---------- Resúmenes de cuenta ---------- */

async function empresa(id: string) {
  const { data } = await supabaseAdmin().from("empresas").select("id, cuit").eq("id", id).maybeSingle();
  return data;
}

/** Arma (o vuelve a armar) el borrador del mes con lo entregado y las renovaciones. */
export async function armarResumen(empresaId: string, periodo: string): Promise<Resultado> {
  await exigirSesion();
  if (!UUID.test(empresaId) || !esPeriodo(periodo)) return { ok: false, error: "Datos inválidos." };
  const e = await empresa(empresaId);
  if (!e) return { ok: false, error: "No existe la empresa." };
  const db = supabaseAdmin();
  const { data: previo } = await db.from("resumenes_cuenta").select("id, emitido_en").eq("empresa_id", empresaId).eq("periodo", periodo).maybeSingle();
  if (previo?.emitido_en) return { ok: false, error: "Ese resumen ya se emitió. Tocá «Corregir» para editarlo." };
  const { data: tarifas } = await db.from("tarifas").select("item, precio_unitario").eq("empresa_id", empresaId).is("vigente_hasta", null);
  const lineas = await lineasDelMes(String(e.cuit), periodo, Object.fromEntries((tarifas ?? []).map((t) => [t.item, Number(t.precio_unitario)])));
  const fila = { lineas, total: totalDe(lineas), actualizado_en: new Date().toISOString() };
  const { error } = previo
    ? await db.from("resumenes_cuenta").update(fila).eq("id", previo.id)
    : await db.from("resumenes_cuenta").insert({ ...fila, empresa_id: empresaId, periodo });
  if (error) return { ok: false, error: "No se pudo armar el resumen." };
  refrescar(empresaId);
  return { ok: true };
}

export async function guardarResumen(id: string, lineasCrudas: unknown, emitir: boolean): Promise<Resultado> {
  await exigirSesion();
  if (!UUID.test(id)) return { ok: false, error: "Datos inválidos." };
  const lineas = lineasValidas(lineasCrudas);
  if (!lineas) return { ok: false, error: "Revisá las líneas: cada una necesita concepto y cantidad." };
  if (emitir && !lineas.length) return { ok: false, error: "El resumen está vacío." };
  if (emitir && lineas.some((l) => l.precio == null)) return { ok: false, error: "Hay líneas sin precio. Completalas antes de emitir." };
  const db = supabaseAdmin();
  const { data: r } = await db.from("resumenes_cuenta").select("empresa_id, emitido_en").eq("id", id).maybeSingle();
  if (!r) return { ok: false, error: "No existe el resumen." };
  if (r.emitido_en) return { ok: false, error: "Ya está emitido. Tocá «Corregir» para editarlo." };
  const { error } = await db
    .from("resumenes_cuenta")
    .update({ lineas, total: totalDe(lineas), actualizado_en: new Date().toISOString(), ...(emitir ? { emitido_en: new Date().toISOString() } : {}) })
    .eq("id", id);
  if (error) return { ok: false, error: "No se pudo guardar." };
  refrescar(r.empresa_id);
  return { ok: true };
}

/** Vuelve un resumen emitido a borrador (deja de verse en el portal hasta emitirlo de nuevo). */
export async function corregirResumen(id: string): Promise<Resultado> {
  await exigirSesion();
  if (!UUID.test(id)) return { ok: false, error: "Datos inválidos." };
  const { data, error } = await supabaseAdmin().from("resumenes_cuenta").update({ emitido_en: null }).eq("id", id).select("empresa_id").single();
  if (error) return { ok: false, error: "No se pudo." };
  refrescar(data.empresa_id);
  return { ok: true };
}

export async function borrarResumen(id: string): Promise<Resultado> {
  await exigirSesion();
  if (!UUID.test(id)) return { ok: false, error: "Datos inválidos." };
  const { data, error } = await supabaseAdmin().from("resumenes_cuenta").delete().eq("id", id).is("emitido_en", null).select("empresa_id").maybeSingle();
  if (error || !data) return { ok: false, error: "Solo se pueden borrar borradores." };
  refrescar(data.empresa_id);
  return { ok: true };
}

/* ---------- Pagos ---------- */

export async function registrarPago(empresaId: string, p: { fecha: string; monto: string; medio: string; nota: string }): Promise<Resultado> {
  await exigirSesion();
  const monto = Number(String(p.monto ?? "").replace(/\./g, "").replace(",", "."));
  if (!UUID.test(empresaId) || !FECHA.test(p.fecha)) return { ok: false, error: "Revisá la fecha." };
  if (!Number.isFinite(monto) || monto <= 0 || monto > 1e10) return { ok: false, error: "Revisá el monto." };
  if (!["efectivo", "transferencia", "cheque", "otro"].includes(p.medio)) return { ok: false, error: "Elegí cómo pagó." };
  const { error } = await supabaseAdmin().from("pagos_empresa").insert({ empresa_id: empresaId, fecha: p.fecha, monto, medio: p.medio, nota: texto(p.nota, 200) });
  if (error) return { ok: false, error: "No se pudo guardar el pago." };
  refrescar(empresaId);
  return { ok: true };
}

export async function borrarPago(id: string): Promise<Resultado> {
  await exigirSesion();
  if (!UUID.test(id)) return { ok: false, error: "Datos inválidos." };
  const { data, error } = await supabaseAdmin().from("pagos_empresa").delete().eq("id", id).select("empresa_id").maybeSingle();
  if (error || !data) return { ok: false, error: "No se pudo borrar." };
  refrescar(data.empresa_id);
  return { ok: true };
}
