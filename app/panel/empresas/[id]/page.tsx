import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { supabaseAdmin } from "@/lib/supabaseServer";
import { exigirSesion } from "@/lib/sesion";
import { hoyArgentina } from "@/lib/guardarPedido";
import { etapaInfo } from "@/lib/suelo";
import { estadoInfo, fechaCorta, pesos } from "@/lib/panel";
import { nombrePeriodo } from "@/lib/cuenta";
import { saldoEmpresa } from "@/lib/cuentaServidor";
import { AccesoPortal, ArmarResumen, EditarEmpresa, Pagos, type PagoFila, Tarifas } from "../Componentes";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const caja = "rounded-2xl border border-borde bg-white p-4";
const titulo = "mb-3 text-xs font-extrabold uppercase tracking-widest text-verde";

export default function EmpresaPage({ params }: PageProps<"/panel/empresas/[id]">) {
  return (
    <Suspense fallback={<p className="text-suave">Cargando empresa…</p>}>
      <Contenido params={params} />
    </Suspense>
  );
}

async function Contenido({ params }: { params: PageProps<"/panel/empresas/[id]">["params"] }) {
  await exigirSesion();
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const db = supabaseAdmin();
  const { data: e } = await db.from("empresas").select("*").eq("id", id).maybeSingle();
  if (!e) notFound();
  const cuit = String(e.cuit).trim();
  const hoy = hoyArgentina();
  const [{ data: tarifas }, { data: resumenes }, { data: pagos }, { data: pedidos }, cuenta] = await Promise.all([
    db.from("tarifas").select("item, precio_unitario").eq("empresa_id", id).is("vigente_hasta", null),
    db.from("resumenes_cuenta").select("id, numero, periodo, total, emitido_en").eq("empresa_id", id).order("periodo", { ascending: false }),
    db.from("pagos_empresa").select("id, fecha, monto, medio, nota").eq("empresa_id", id).order("fecha", { ascending: false }).limit(50),
    db.from("pedidos").select("id, codigo_publico, estado, suelo_etapa, direccion, fecha_solicitada, total_estimado").eq("cuit", cuit).order("creado_en", { ascending: false }).limit(15),
    saldoEmpresa(id),
  ]);

  return (
    <div className="space-y-5">
      <div>
        <Link href="/panel/empresas" className="text-sm font-semibold text-verde">← Empresas</Link>
        <h1 className="mt-1 font-display text-2xl font-extrabold uppercase">{e.razon_social}</h1>
        <p className="text-sm text-suave">
          CUIT {cuit.replace(/^(\d{2})(\d{8})(\d)$/, "$1-$2-$3")} · {e.codigo_cliente}
          {!e.activa && <strong className="text-red-700"> · De baja</strong>}
        </p>
      </div>

      <section className={`${caja} grid grid-cols-3 gap-2 text-center`}>
        <div>
          <p className="text-xs font-semibold text-suave">Resúmenes</p>
          <p className="font-display text-lg font-extrabold">{pesos(cuenta.facturado)}</p>
        </div>
        <div>
          <p className="text-xs font-semibold text-suave">Pagado</p>
          <p className="font-display text-lg font-extrabold">{pesos(cuenta.pagado)}</p>
        </div>
        <div className={`rounded-xl ${cuenta.saldo > 0 ? "bg-red-50" : "bg-sel"}`}>
          <p className="text-xs font-semibold text-suave">Saldo</p>
          <p className={`font-display text-lg font-extrabold ${cuenta.saldo > 0 ? "text-red-700" : "text-verde"}`}>{pesos(cuenta.saldo)}</p>
        </div>
      </section>

      <div className="grid gap-5 md:grid-cols-2">
        <section className={caja}>
          <h2 className={titulo}>Resúmenes de cuenta</h2>
          <ArmarResumen empresaId={id} mesActual={hoy.slice(0, 7)} existentes={(resumenes ?? []).map((r) => r.periodo)} />
          {(resumenes ?? []).length > 0 && (
            <ul className="mt-3 divide-y divide-borde rounded-xl border border-borde">
              {(resumenes ?? []).map((r) => (
                <li key={r.id}>
                  <Link href={`/panel/empresas/${id}/resumen/${r.periodo}`} className="flex items-center justify-between gap-3 px-3 py-2 text-sm hover:bg-fondo">
                    <span className="capitalize">
                      {nombrePeriodo(r.periodo)}
                      {r.emitido_en ? <span className="text-suave"> · emitido</span> : <span className="font-semibold text-amber-700"> · borrador</span>}
                    </span>
                    <strong>{pesos(Number(r.total))}</strong>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className={caja}>
          <h2 className={titulo}>Pagos recibidos</h2>
          <Pagos empresaId={id} pagos={(pagos ?? []).map((p) => ({ ...p, monto: Number(p.monto) })) as PagoFila[]} hoy={hoy} />
        </section>

        <section className={caja}>
          <h2 className={titulo}>Portal de la empresa</h2>
          {e.activa ? (
            <AccesoPortal id={id} nombre={e.razon_social} whatsapp={e.whatsapp} desde={e.acceso_creado_en} />
          ) : (
            <p className="text-sm text-suave">Está de baja: no puede entrar al portal.</p>
          )}
        </section>

        <section className={caja}>
          <h2 className={titulo}>Tarifas propias</h2>
          <Tarifas empresaId={id} actuales={Object.fromEntries((tarifas ?? []).map((t) => [t.item, Number(t.precio_unitario)]))} />
        </section>

        <section className={caja}>
          <h2 className={titulo}>Datos</h2>
          <dl className="mb-3 space-y-1 text-sm">
            <div className="flex justify-between gap-3"><dt className="text-suave">WhatsApp</dt><dd>{e.whatsapp ?? "—"}</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-suave">Email</dt><dd>{e.email ?? "—"}</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-suave">Cuenta corriente</dt><dd>{e.cuenta_corriente_habilitada ? "Sí" : "No"}</dd></div>
            {e.observaciones && <div className="text-suave">{e.observaciones}</div>}
          </dl>
          <EditarEmpresa
            id={id}
            activa={e.activa}
            inicial={{ razonSocial: e.razon_social, cuit, whatsapp: e.whatsapp ?? "", email: e.email ?? "", cuentaCorriente: e.cuenta_corriente_habilitada, observaciones: e.observaciones ?? "" }}
          />
        </section>

        <section className={caja}>
          <h2 className={titulo}>Últimos pedidos</h2>
          {(pedidos ?? []).length === 0 ? (
            <p className="text-sm text-suave">Todavía no hay pedidos con este CUIT.</p>
          ) : (
            <ul className="divide-y divide-borde text-sm">
              {(pedidos ?? []).map((p) => (
                <li key={p.id}>
                  <Link href={`/panel/${p.id}`} className="flex items-center justify-between gap-3 py-2 hover:text-verde">
                    <span className="min-w-0 truncate">
                      <span className="font-mono">{p.codigo_publico}</span> · {p.direccion}
                    </span>
                    <span className="shrink-0 text-right text-suave">
                      {fechaCorta(p.fecha_solicitada)} · {p.suelo_etapa ? `🚜 ${etapaInfo(p.suelo_etapa).titulo}` : estadoInfo(p.estado).corto}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
