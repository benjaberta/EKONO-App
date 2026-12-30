"use server";

import { supabaseAdmin } from "@/lib/supabaseServer";
import { estaAbierto, type Seguimiento, volquetesQueQuedan } from "@/lib/seguimiento";
import { CODIGO_VALIDO } from "@/lib/url";

type Fila = { id: string; codigo_publico: string; estado: string; pedido_items: { servicio: string; cantidad: number }[]; seguimientos: Seguimiento[] };

/**
 * De los pedidos hechos desde este celular, los que tienen un volquete en obra sin retiro ni recambio en curso.
 * `raiz`: el código que guardó el celular; `codigo`: dónde se pide (después de un recambio, el del recambio).
 */
export async function volquetesParaRetirar(codigos: string[]): Promise<{ raiz: string; codigo: string }[]> {
  if (!Array.isArray(codigos)) return [];
  const validos = [...new Set(codigos.filter((c) => typeof c === "string" && CODIGO_VALIDO.test(c)))].slice(0, 6);
  const db = supabaseAdmin();
  const listos: { raiz: string; codigo: string }[] = [];
  let raices = new Map(validos.map((c) => [c, c]));
  // Un recambio deja otro volquete, con su propio código: se sigue la cadena.
  for (let nivel = 0; nivel < 6 && raices.size; nivel++) {
    const { data, error } = await db
      .from("pedidos")
      .select("id, codigo_publico, estado, pedido_items(servicio, cantidad), seguimientos:pedidos!pedido_origen_id(id, codigo_publico, tipo, estado, pedido_items(servicio, cantidad))")
      .in("codigo_publico", [...raices.keys()])
      .returns<Fila[]>();
    if (error) {
      console.error("volquetesParaRetirar:", error.message);
      return listos;
    }
    const siguientes = new Map<string, string>();
    for (const p of data ?? []) {
      const raiz = raices.get(p.codigo_publico)!;
      if (p.estado === "entregado" && !p.seguimientos.some(estaAbierto) && volquetesQueQuedan(p.pedido_items, p.seguimientos) > 0) listos.push({ raiz, codigo: p.codigo_publico });
      for (const s of p.seguimientos) if (s.tipo === "recambio" && s.estado === "entregado") siguientes.set(s.codigo_publico, raiz);
    }
    raices = siguientes;
  }
  return listos;
}
