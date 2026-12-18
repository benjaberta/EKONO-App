import { Suspense } from "react";
import Link from "next/link";
import { supabaseAdmin } from "@/lib/supabaseServer";
import { exigirSesion } from "@/lib/sesion";
import { pesos } from "@/lib/panel";
import { NuevaEmpresa } from "./Componentes";

export default function EmpresasPage() {
  return (
    <Suspense fallback={<p className="text-suave">Cargando empresas…</p>}>
      <Contenido />
    </Suspense>
  );
}

async function Contenido() {
  await exigirSesion();
  const db = supabaseAdmin();
  const [{ data: empresas }, { data: res }, { data: pagos }] = await Promise.all([
    db.from("empresas").select("id, razon_social, cuit, activa, acceso_creado_en, cuenta_corriente_habilitada").order("razon_social"),
    db.from("resumenes_cuenta").select("empresa_id, total, emitido_en"),
    db.from("pagos_empresa").select("empresa_id, monto"),
  ]);
  const saldo = (id: string) =>
    (res ?? []).filter((r) => r.empresa_id === id && r.emitido_en).reduce((n, r) => n + Number(r.total), 0) -
    (pagos ?? []).filter((p) => p.empresa_id === id).reduce((n, p) => n + Number(p.monto), 0);
  const borradores = (id: string) => (res ?? []).filter((r) => r.empresa_id === id && !r.emitido_en).length;
  const lista = empresas ?? [];
  const deuda = lista.reduce((n, e) => n + Math.max(0, saldo(e.id)), 0);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold uppercase">Empresas</h1>
          <p className="mt-1 text-sm text-suave">Clientes con factura: tarifas propias, resumen de cuenta mensual y su portal.</p>
        </div>
        <NuevaEmpresa />
      </div>

      {lista.length > 0 && (
        <p className="rounded-xl bg-aviso px-4 py-3 text-sm">
          Saldo a cobrar entre todas: <strong className="font-display text-lg">{pesos(deuda)}</strong>
        </p>
      )}

      {lista.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-borde bg-white px-4 py-8 text-center text-suave">
          Todavía no hay empresas cargadas. Tocá «+ Nueva empresa» para cargar la primera.
        </p>
      ) : (
        <ul className="divide-y divide-borde rounded-2xl border border-borde bg-white">
          {lista.map((e) => {
            const s = saldo(e.id);
            const b = borradores(e.id);
            return (
              <li key={e.id}>
                <Link href={`/panel/empresas/${e.id}`} className={`flex items-center justify-between gap-3 px-4 py-3 hover:bg-fondo ${e.activa ? "" : "opacity-50"}`}>
                  <div className="min-w-0">
                    <p className="truncate font-semibold">{e.razon_social}</p>
                    <p className="text-sm text-suave">
                      {!e.activa ? "De baja" : e.acceso_creado_en ? "Con acceso al portal" : "Sin acceso al portal"}
                      {b > 0 && <span className="text-amber-700"> · {b === 1 ? "1 resumen sin emitir" : `${b} resúmenes sin emitir`}</span>}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className={`font-display text-lg font-extrabold ${s > 0 ? "text-red-700" : "text-verde"}`}>{pesos(s)}</p>
                    <p className="text-xs text-suave">{s > 0 ? "debe" : "al día"}</p>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
