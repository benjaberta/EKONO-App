import { supabaseAdmin } from "@/lib/supabaseServer";
import { hoyArgentina } from "@/lib/guardarPedido";
import { camionSegun, type ChoferSesion } from "@/lib/chofer";
import { NOMBRE_ITEM, fechaCorta, pesos } from "@/lib/panel";
import { ACCION } from "@/lib/rutas";
import { numeroDe, rutaOrden } from "@/lib/orden";

const DIAS = 30;

/** Las hojas de los últimos 30 días, solo para mirar: un renglón por día que se abre al tocarlo. */
export default async function Anteriores({ ch }: { ch: ChoferSesion }) {
  const hoy = hoyArgentina();
  const desde = new Date(Date.parse(`${hoy}T12:00:00Z`) - DIAS * 86_400_000).toISOString().slice(0, 10);
  const db = supabaseAdmin();
  const [{ data: dot }, { data }] = await Promise.all([
    db.from("dotaciones").select("fecha, chofer_id, camion_id").gte("fecha", desde).lt("fecha", hoy),
    db
      .from("pedidos")
      .select("id, codigo_publico, tipo, estado, direccion, camion_id, ruta_fecha, hecho_por_chofer_id, cobrado_monto, pedido_items(servicio, cantidad), ordenes_entrega(numero)")
      .gte("ruta_fecha", desde)
      .lt("ruta_fecha", hoy)
      .not("camion_id", "is", null)
      .order("ruta_fecha", { ascending: false })
      .order("ruta_orden"),
  ]);

  // Lo que marcó él, y lo demás del camión en el que iba ese día.
  const dias = new Map<string, NonNullable<typeof data>>();
  for (const p of data ?? []) {
    const suCamion = camionSegun(ch, (dot ?? []).filter((d) => d.fecha === p.ruta_fecha));
    if (p.hecho_por_chofer_id !== ch.id && p.camion_id !== suCamion) continue;
    dias.set(p.ruta_fecha, [...(dias.get(p.ruta_fecha) ?? []), p]);
  }

  if (!dias.size) return <p className="rounded-2xl border border-dashed border-borde bg-white p-5 text-center text-suave">Todavía no hay hojas anteriores.</p>;
  return (
    <ul className="space-y-2">
      {[...dias].map(([fecha, paradas], i) => {
        const cobrado = paradas.reduce((n, p) => n + Number(p.cobrado_monto ?? 0), 0);
        return (
          <li key={fecha}>
            <details open={i === 0} className="group rounded-2xl border border-borde bg-white">
              <summary className="flex cursor-pointer items-center gap-3 px-4 py-3.5">
                <span className="flex-1 font-bold capitalize">{fechaCorta(fecha)}</span>
                <span className="text-sm text-suave">
                  {paradas.length} {paradas.length === 1 ? "parada" : "paradas"}
                  {cobrado > 0 && <strong className="text-texto"> · {pesos(cobrado)}</strong>}
                </span>
                <span aria-hidden className="text-suave transition group-open:rotate-90">›</span>
              </summary>
              <ol className="divide-y divide-borde border-t border-borde px-4">
                {paradas.map((p) => {
                  const hecha = p.estado === "entregado" || p.estado === "retirado";
                  const accion = (ACCION[p.tipo] ?? "ENTREGA").toLowerCase();
                  return (
                    <li key={p.id} className="flex items-start gap-3 py-3">
                      <span aria-hidden className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${hecha ? "bg-verde text-white" : "bg-red-100 text-red-800"}`}>{hecha ? "✓" : "✕"}</span>
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold">{p.direccion}</p>
                        <p className="text-sm text-suave">
                          <span className="inline-block first-letter:uppercase">{accion}</span> · {p.pedido_items.map((it) => `${it.cantidad > 1 ? `${it.cantidad}× ` : ""}${NOMBRE_ITEM[it.servicio] ?? it.servicio}`).join(" + ")}
                          {!hecha && <strong className="text-red-800"> · No se hizo</strong>}
                        </p>
                      </div>
                      <div className="shrink-0 text-right text-sm font-bold">
                        {p.cobrado_monto != null && <p>{pesos(Number(p.cobrado_monto))}</p>}
                        {numeroDe(p.ordenes_entrega) != null && <a href={rutaOrden(p.codigo_publico)} target="_blank" rel="noreferrer" className="inline-block py-0.5 text-verde underline">Orden</a>}
                      </div>
                    </li>
                  );
                })}
              </ol>
            </details>
          </li>
        );
      })}
    </ul>
  );
}
