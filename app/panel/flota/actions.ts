"use server";

import { revalidatePath } from "next/cache";
import { supabaseAdmin } from "@/lib/supabaseServer";
import { exigirSesion } from "@/lib/sesion";

type Resultado = { ok: true } | { ok: false; error: string };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const FECHA = /^\d{4}-\d{2}-\d{2}$/;
const texto = (x: unknown, max: number) => {
  const t = String(x ?? "").trim().slice(0, max);
  return t || null;
};

const listo = (camionId?: string): Resultado => {
  revalidatePath("/panel/flota");
  if (camionId) revalidatePath(`/panel/flota/${camionId}`);
  return { ok: true };
};

export async function guardarDatosCamion(id: string, d: { nombre: string; patente: string; marcaModelo: string; anio: string; notas: string }): Promise<Resultado> {
  await exigirSesion();
  if (!UUID.test(id)) return { ok: false, error: "Datos inválidos." };
  const nombre = String(d.nombre ?? "").trim().slice(0, 60);
  if (!nombre) return { ok: false, error: "Poné un nombre para el camión." };
  const anio = d.anio?.trim() ? Number(d.anio) : null;
  if (anio != null && (!Number.isInteger(anio) || anio < 1950 || anio > 2100)) return { ok: false, error: "Revisá el año." };
  const { error } = await supabaseAdmin()
    .from("camiones")
    .update({ nombre, patente: texto(d.patente, 12)?.toUpperCase() ?? null, marca_modelo: texto(d.marcaModelo, 80), anio, notas: texto(d.notas, 500) })
    .eq("id", id);
  if (error) return { ok: false, error: "No se pudo guardar." };
  revalidatePath("/panel/rutas");
  revalidatePath("/panel/rutas/choferes");
  return listo(id);
}

export type NuevaCarga = { camionId: string; fecha: string; litros: string; importe: string; km: string; choferId: string; estacion: string; nota: string };

const numero = (x: string) => {
  const t = String(x ?? "").trim().replace(/\./g, "").replace(",", ".");
  return t ? Number(t) : null;
};

export async function cargarGasoil(c: NuevaCarga): Promise<Resultado> {
  await exigirSesion();
  if (!UUID.test(c.camionId)) return { ok: false, error: "Elegí el camión." };
  if (!FECHA.test(c.fecha)) return { ok: false, error: "Elegí la fecha." };
  const litros = numero(c.litros);
  if (litros == null || !Number.isFinite(litros) || litros <= 0 || litros > 2000) return { ok: false, error: "Revisá los litros." };
  const importe = numero(c.importe);
  if (importe != null && (!Number.isFinite(importe) || importe < 0)) return { ok: false, error: "Revisá el importe." };
  const km = numero(c.km);
  if (km != null && (!Number.isInteger(km) || km < 0)) return { ok: false, error: "Los km van sin decimales." };
  const { error } = await supabaseAdmin()
    .from("cargas_gasoil")
    .insert({
      camion_id: c.camionId,
      fecha: c.fecha,
      litros,
      importe,
      km,
      chofer_id: UUID.test(c.choferId) ? c.choferId : null,
      estacion: texto(c.estacion, 80),
      nota: texto(c.nota, 300),
    });
  if (error) return { ok: false, error: "No se pudo guardar la carga." };
  return listo(c.camionId);
}

export async function borrarCarga(id: string): Promise<Resultado> {
  await exigirSesion();
  if (!UUID.test(id)) return { ok: false, error: "Datos inválidos." };
  const { data, error } = await supabaseAdmin().from("cargas_gasoil").delete().eq("id", id).select("camion_id").maybeSingle();
  if (error) return { ok: false, error: "No se pudo borrar." };
  return listo(data?.camion_id);
}
