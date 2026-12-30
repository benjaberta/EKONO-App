import "server-only";
import { supabaseAdmin } from "@/lib/supabaseServer";
import { diaAR } from "@/lib/panel";
import { seguimientosDe, volquetesQueQuedan } from "@/lib/seguimiento";
import { type NumerosVolquete, numeroVolquete, SIN_NUMERO, volquetesParada } from "@/lib/volquetes";

const domicilioDe = (p: { direccion: string; localidad: string | null; razon_social: string | null; nombre_recibe: string }) => ({
  domicilio: `${p.direccion.trim()}${p.localidad && p.localidad !== "San Francisco" ? `, ${p.localidad}` : ""}`.slice(0, 200),
  cliente: (p.razon_social || p.nombre_recibe || "").slice(0, 160) || null,
});

/**
 * Anota en la planilla los volquetes de una entrega, recambio o retiro hecho. Si faltan los números
 * (lo marcó la oficina) quedan los renglones para completar. Repetirlo no duplica ni pisa lo cargado.
 * No frena la entrega: si falla, queda en el registro del servidor.
 */
export async function anotarVolquetes(pedidoId: string, cuando: Date, numeros?: Partial<NumerosVolquete> | null, chofer?: string) {
  const db = supabaseAdmin();
  const { data: p } = await db
    .from("pedidos")
    .select("tipo, direccion, localidad, nombre_recibe, razon_social, pedido_items(servicio, cantidad)")
    .eq("id", pedidoId)
    .maybeSingle();
  if (!p) return;
  const cuantos = volquetesParada(p.tipo, p.pedido_items);
  const filas = (["deja", "lleva"] as const).flatMap((mov) => {
    const cargados = Array.isArray(numeros?.[mov]) ? numeros[mov] : [];
    return Array.from({ length: Math.min(cuantos[mov], 50) }, (_, i) => ({
      pedido_id: pedidoId,
      fecha: diaAR(cuando),
      movimiento: mov,
      renglon: i + 1,
      numero: numeroVolquete(cargados[i]),
      sin_numero: cargados[i] === SIN_NUMERO,
      ...domicilioDe(p),
      chofer: chofer?.slice(0, 80) ?? null,
    }));
  });
  if (!filas.length) return;
  const { error } = await db.from("movimientos_volquete").upsert(filas, { onConflict: "pedido_id,movimiento,renglon", ignoreDuplicates: true });
  if (error) console.error("Planilla de volquetes:", error.message);
}

/** La oficina marcó "retirado" un pedido sin programar el retiro: se anotan los volquetes que quedaban. */
export async function anotarLevantados(pedidoId: string, cuando: Date) {
  const db = supabaseAdmin();
  const [{ data: p }, hijos, enObra] = await Promise.all([
    db.from("pedidos").select("direccion, localidad, nombre_recibe, razon_social, pedido_items(servicio, cantidad)").eq("id", pedidoId).maybeSingle(),
    seguimientosDe(pedidoId),
    volquetesEnObra([pedidoId]),
  ]);
  if (!p) return;
  const numeros = enObra.get(pedidoId) ?? [];
  const filas = Array.from({ length: Math.min(volquetesQueQuedan(p.pedido_items, hijos), 50) }, (_, i) => ({
    pedido_id: pedidoId,
    fecha: diaAR(cuando),
    movimiento: "lleva",
    renglon: 101 + i, // un recambio ya usa los primeros para los que se llevó
    numero: numeros[i] ?? null,
    ...domicilioDe(p),
  }));
  if (!filas.length) return;
  const { error } = await db.from("movimientos_volquete").upsert(filas, { onConflict: "pedido_id,movimiento,renglon", ignoreDuplicates: true });
  if (error) console.error("Planilla de volquetes:", error.message);
}

/** Volquetes que hay en la dirección de cada pedido: los que se dejaron menos los que ya se llevaron. */
export async function volquetesEnObra(origenes: string[]): Promise<Map<string, string[]>> {
  const mapa = new Map<string, string[]>();
  if (!origenes.length) return mapa;
  const db = supabaseAdmin();
  const { data: hijos } = await db.from("pedidos").select("id, pedido_origen_id").in("pedido_origen_id", origenes);
  const padre = new Map((hijos ?? []).map((h) => [h.id as string, h.pedido_origen_id as string]));
  const { data } = await db
    .from("movimientos_volquete")
    .select("pedido_id, movimiento, numero")
    .in("pedido_id", [...origenes, ...padre.keys()])
    .not("numero", "is", null)
    .order("renglon");
  const movs = data ?? [];
  for (const o of origenes) {
    const llevados = new Set(movs.filter((m) => m.movimiento === "lleva" && padre.get(m.pedido_id) === o).map((m) => m.numero));
    mapa.set(o, movs.filter((m) => m.pedido_id === o && m.movimiento === "deja" && !llevados.has(m.numero)).map((m) => m.numero as string));
  }
  return mapa;
}
