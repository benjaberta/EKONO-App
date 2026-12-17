import { Suspense } from "react";
import Link from "next/link";
import { exigirSesion } from "@/lib/sesion";
import { estadoObradores } from "@/lib/inventario";
import { hoyArgentina } from "@/lib/guardarPedido";
import { fechaCorta } from "@/lib/panel";
import { AjustePrevios, EditarInventario } from "./Ajustes";

export default function ObradoresPage() {
  return (
    <Suspense fallback={<p className="text-suave">Cargando obradores…</p>}>
      <Contenido />
    </Suspense>
  );
}

const caja = "rounded-2xl border border-borde bg-white";

const diasEntre = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000);

async function Contenido() {
  await exigirSesion();
  const o = await estadoObradores();
  const hoy = hoyArgentina();
  const ocupados = o.previos + o.enObraApp;
  const pct = o.total ? Math.round((ocupados / o.total) * 100) : 0;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-extrabold uppercase">Obradores</h1>
        <p className="mt-1 text-sm text-suave">Se actualiza solo: al entregar un obrador se ocupa y al retirarlo vuelve a estar libre.</p>
      </div>

      <section className={`${caja} p-4`}>
        <div className="grid grid-cols-3 gap-2 sm:gap-3">
          <div className={`rounded-xl p-3 sm:p-4 ${o.libres <= 0 ? "bg-red-50" : "bg-sel"}`}>
            <p className="text-sm font-semibold text-suave">Libres</p>
            <p className={`font-display text-3xl sm:text-4xl font-extrabold ${o.libres <= 0 ? "text-red-700" : "text-verde"}`}>{o.libres}</p>
          </div>
          <div className="rounded-xl bg-fondo p-3 sm:p-4">
            <p className="text-sm font-semibold text-suave">En obra</p>
            <p className="font-display text-3xl sm:text-4xl font-extrabold">{ocupados}</p>
          </div>
          <div className="rounded-xl bg-fondo p-3 sm:p-4">
            <p className="text-sm font-semibold text-suave">Total</p>
            <p className="font-display text-3xl sm:text-4xl font-extrabold">{o.total}</p>
          </div>
        </div>
        <div className="mt-4 h-3 overflow-hidden rounded-full bg-sel" role="img" aria-label={`${pct}% en obra`}>
          <div className="h-full rounded-full bg-verde" style={{ width: `${Math.min(100, pct)}%` }} />
        </div>
        <p className="mt-1 text-right text-xs text-suave">{pct}% en obra</p>
        {o.porEntregar > 0 && (
          <p className={`mt-3 rounded-xl px-4 py-3 text-sm ${o.disponibles < 0 ? "bg-red-50 text-red-900" : "bg-aviso"}`}>
            <strong>{o.porEntregar === 1 ? "1 obrador aprobado" : `${o.porEntregar} obradores aprobados`}</strong> todavía sin entregar.{" "}
            {o.disponibles < 0
              ? `Faltan ${-o.disponibles} para cubrirlos.`
              : `Quedan ${o.disponibles} disponibles para pedidos nuevos.`}
          </p>
        )}
      </section>

      <section className={caja}>
        <h2 className="border-b border-borde px-4 py-3 text-xs font-extrabold uppercase tracking-widest text-verde">
          En obra por la app · {o.enObraApp}
        </h2>
        {o.lista.length === 0 ? (
          <p className="px-4 py-6 text-center text-sm text-suave">Todavía no hay obradores entregados desde la app.</p>
        ) : (
          <ul className="divide-y divide-borde">
            {o.lista.map((x) => {
              const faltan = x.vence ? diasEntre(hoy, x.vence) : null;
              const tono = faltan == null ? "text-suave" : faltan < 0 ? "text-red-700" : faltan <= 7 ? "text-amber-700" : "text-suave";
              return (
                <li key={x.pedidoId}>
                  <Link href={`/panel/${x.pedidoId}`} className="flex items-start justify-between gap-3 px-4 py-3 hover:bg-fondo">
                    <div className="min-w-0">
                      <p className="font-semibold">
                        {x.cliente}
                        {x.cantidad > 1 && <span className="text-suave"> · {x.cantidad} obradores</span>}
                      </p>
                      <p className="truncate text-sm text-suave">
                        {x.direccion}
                        {x.localidad && x.localidad !== "San Francisco" ? ` · ${x.localidad}` : ""} · {x.codigo}
                      </p>
                    </div>
                    <div className="shrink-0 text-right text-sm">
                      {x.desde && <p className="text-suave">desde {fechaCorta(x.desde)}</p>}
                      {x.vence && faltan != null && (
                        <p className={`font-semibold ${tono}`}>
                          {faltan < 0 ? `venció hace ${-faltan} ${-faltan === 1 ? "día" : "días"}` : faltan === 0 ? "vence hoy" : `vence ${fechaCorta(x.vence)}`}
                        </p>
                      )}
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className={`${caja} p-4`}>
        <h2 className="text-xs font-extrabold uppercase tracking-widest text-verde">En obra desde antes de la app · {o.previos}</h2>
        <p className="mt-1 text-sm text-suave">
          Los que ya estaban alquilados cuando empezamos con la app. Cuando vuelva uno al depósito, tocá «Volvió uno».
        </p>
        <AjustePrevios previos={o.previos} />
        <EditarInventario total={o.total} previos={o.previos} />
      </section>
    </div>
  );
}
