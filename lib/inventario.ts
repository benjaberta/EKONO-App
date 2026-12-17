import "server-only";
import { supabaseAdmin } from "@/lib/supabaseServer";

/** Un obrador en obra que salió por la app (pedido entregado). */
export type ObradorEnObra = {
  pedidoId: string;
  codigo: string;
  cliente: string;
  direccion: string;
  localidad: string;
  cantidad: number;
  desde: string | null; // AAAA-MM-DD de la entrega
  vence: string | null; // AAAA-MM-DD: entrega + meses pagados
};

export type EstadoObradores = {
  total: number;
  previos: number; // en obra desde antes de la app (se cargan a mano)
  enObraApp: number;
  porEntregar: number; // aprobados que todavía no salieron
  libres: number;
  disponibles: number; // libres − por entregar
  lista: ObradorEnObra[];
};

const sumarMeses = (iso: string, meses: number) => {
  const [y, m, d] = iso.split("-").map(Number);
  const f = new Date(Date.UTC(y, m - 1 + meses, d));
  return f.toISOString().slice(0, 10);
};

/**
 * Libres y ocupados: total − en obra desde antes − en obra por la app (pedidos entregados con
 * obrador). Los aprobados todavía sin entregar se descuentan de los disponibles.
 */
export async function estadoObradores(): Promise<EstadoObradores> {
  const db = supabaseAdmin();
  const [{ data: inv }, { data: pedidos }] = await Promise.all([
    db.from("inventario").select("total, en_obra_previo").eq("item", "obrador").maybeSingle(),
    db
      .from("pedidos")
      .select("id, codigo_publico, estado, tipo, razon_social, nombre_recibe, direccion, localidad, entregado_en, pedido_items!inner(servicio, cantidad, meses)")
      .in("estado", ["entregado", "aprobado_pago_anticipado", "entrega_confirmada"])
      .eq("pedido_items.servicio", "obrador"),
  ]);
  const total = inv?.total ?? 0;
  const previos = inv?.en_obra_previo ?? 0;
  type Fila = { id: string; codigo_publico: string; estado: string; tipo: string | null; razon_social: string | null; nombre_recibe: string; direccion: string; localidad: string | null; entregado_en: string | null; pedido_items: { cantidad: number; meses: number | null }[] };
  const filas = ((pedidos ?? []) as Fila[]).filter((p) => p.tipo !== "retiro");
  const cant = (p: Fila) => p.pedido_items.reduce((n, i) => n + i.cantidad, 0);

  const lista: ObradorEnObra[] = filas
    .filter((p) => p.estado === "entregado")
    .map((p) => {
      const desde = p.entregado_en ? new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Cordoba" }).format(new Date(p.entregado_en)) : null;
      const meses = Math.max(1, ...p.pedido_items.map((i) => i.meses ?? 1));
      return { pedidoId: p.id, codigo: p.codigo_publico, cliente: p.razon_social || p.nombre_recibe, direccion: p.direccion, localidad: p.localidad ?? "", cantidad: cant(p), desde, vence: desde ? sumarMeses(desde, meses) : null };
    })
    .sort((a, b) => (a.vence ?? "9").localeCompare(b.vence ?? "9"));

  const enObraApp = lista.reduce((n, o) => n + o.cantidad, 0);
  const porEntregar = filas.filter((p) => p.estado !== "entregado").reduce((n, p) => n + cant(p), 0);
  const libres = total - previos - enObraApp;
  return { total, previos, enObraApp, porEntregar, libres, disponibles: libres - porEntregar, lista };
}
