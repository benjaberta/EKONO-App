import Link from "next/link";
import { NOMBRE_ITEM, fechaCorta, pesos } from "@/lib/panel";
import { ACCION } from "@/lib/rutas";
import { rutaOrden } from "@/lib/orden";
import type { HojaVieja } from "@/lib/hojas";

/** Un renglón por día que se abre al tocarlo, solo para mirar. En el panel, cada parada lleva a su pedido. */
export default function HojasViejas({ hojas, hoy, panel = false }: { hojas: HojaVieja[]; hoy: string; panel?: boolean }) {
  if (!hojas.length) return <p className="rounded-2xl border border-dashed border-borde bg-white p-5 text-center text-suave">Todavía no hay hojas anteriores.</p>;
  return (
    <ul className="space-y-2">
      {hojas.map((h, i) => (
        <li key={h.fecha}>
          <details open={i === 0} className="group rounded-2xl border border-borde bg-white">
            <summary className="flex cursor-pointer items-center gap-3 px-4 py-3.5">
              <span className="min-w-0 flex-1">
                <span className="font-bold capitalize">{fechaCorta(h.fecha)}</span>
                <span className="block text-sm text-suave">{h.camiones.join(" y ")}{h.con.length > 0 && `, con ${h.con.join(" y ")}`}</span>
              </span>
              <span className="text-right text-sm text-suave">
                {h.paradas.length} {h.paradas.length === 1 ? "parada" : "paradas"}
                {h.cobrado > 0 && <strong className="text-texto"> · {pesos(h.cobrado)}</strong>}
              </span>
              <span aria-hidden className="text-suave transition group-open:rotate-90">›</span>
            </summary>
            <ol className="divide-y divide-borde border-t border-borde px-4">
              {h.paradas.map((p) => {
                const accion = (ACCION[p.tipo] ?? "ENTREGA").toLowerCase();
                return (
                  <li key={p.id} className="flex items-start gap-3 py-3">
                    <span aria-hidden className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${p.hecha ? "bg-verde text-white" : h.fecha === hoy ? "bg-[#f5f8f5]" : "bg-red-100 text-red-800"}`}>{p.hecha ? "✓" : h.fecha === hoy ? "·" : "✕"}</span>
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold">{panel ? <Link href={`/panel/${p.id}`} className="hover:text-verde">{p.direccion}</Link> : p.direccion}</p>
                      <p className="text-sm text-suave">
                        <span className="inline-block first-letter:uppercase">{accion}</span> · {p.items.map((it) => `${it.cantidad > 1 ? `${it.cantidad}× ` : ""}${NOMBRE_ITEM[it.servicio] ?? it.servicio}`).join(" + ")}
                        {!p.hecha && (h.fecha === hoy ? " · Pendiente" : <strong className="text-red-800"> · No se hizo</strong>)}
                      </p>
                    </div>
                    <div className="shrink-0 text-right text-sm font-bold">
                      {p.cobrado != null && <p>{pesos(p.cobrado)}</p>}
                      {p.orden != null && <a href={rutaOrden(p.codigo)} target="_blank" rel="noreferrer" className="inline-block py-0.5 text-verde underline">Orden</a>}
                    </div>
                  </li>
                );
              })}
            </ol>
          </details>
        </li>
      ))}
    </ul>
  );
}
