import { Suspense } from "react";
import Link from "next/link";
import { supabaseAdmin } from "@/lib/supabaseServer";
import { exigirEmpresa } from "@/lib/portal";
import { enlaceWhatsapp } from "@/lib/empresa";
import { etapaInfo } from "@/lib/suelo";
import { cantidadItem, estadoInfo, fechaCorta, NOMBRE_ITEM, pesos } from "@/lib/panel";
import { fechaNumerica, nombrePeriodo, sumarMeses } from "@/lib/cuenta";
import { saldoEmpresa } from "@/lib/cuentaServidor";
import { hoyArgentina } from "@/lib/guardarPedido";
import { estaAbierto, seguimientosPorPedido, volquetesQueQuedan } from "@/lib/seguimiento";
import { volquetesDe } from "@/lib/recambio";
import { salirEmpresa } from "./actions";
import RecambioRapido from "./RecambioRapido";

export default function PortalEmpresa() {
  return (
    <Suspense fallback={<p className="text-suave">Cargando tu cuenta…</p>}>
      <Contenido />
    </Suspense>
  );
}

const caja = "rounded-2xl border border-borde bg-white p-4";
const titulo = "mb-3 text-xs font-extrabold uppercase tracking-widest text-verde";
const MENSUALES = new Set(["obrador", "bano"]);
const diaAR = (ts: string) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Cordoba" }).format(new Date(ts));

type Item = { servicio: string; cantidad: number; meses: number | null };
type Pedido = { id: string; codigo_publico: string; codigo_corto: string; estado: string; suelo_etapa: string | null; lo_antes_posible: boolean; tipo: string | null; direccion: string; fecha_solicitada: string; entregado_en: string | null; pedido_items: Item[] };

/** El próximo aniversario mensual de la entrega (cuando arranca un nuevo mes de alquiler). */
const proximoVencimiento = (desde: string, hoy: string) => {
  let k = 1;
  while (sumarMeses(desde, k) <= hoy && k < 240) k++;
  return sumarMeses(desde, k);
};

const detalle = (items: Item[]) => items.map((i) => `${cantidadItem(i.cantidad)}${NOMBRE_ITEM[i.servicio] ?? i.servicio}`).join(" + ");

async function Contenido() {
  const e = await exigirEmpresa();
  const db = supabaseAdmin();
  const [{ data: resumenes }, { data: pagos }, { data: pedidos }, cuenta] = await Promise.all([
    db.from("resumenes_cuenta").select("numero, periodo, total, emitido_en").eq("empresa_id", e.id).not("emitido_en", "is", null).order("periodo", { ascending: false }),
    db.from("pagos_empresa").select("fecha, monto").eq("empresa_id", e.id).order("fecha", { ascending: false }).limit(10),
    db
      .from("pedidos")
      .select("id, codigo_publico, codigo_corto, estado, suelo_etapa, lo_antes_posible, tipo, direccion, fecha_solicitada, entregado_en, pedido_items(servicio, cantidad, meses)")
      .eq("cuit", e.cuit)
      .in("estado", ["pendiente_de_aprobacion", "aprobado_pago_anticipado", "entrega_confirmada", "entregado"])
      .order("fecha_solicitada"),
    saldoEmpresa(e.id),
  ]);
  const lista = (pedidos ?? []) as Pedido[];
  const enObra = lista.filter((p) => p.estado === "entregado" && p.tipo !== "retiro" && !p.suelo_etapa);
  const enCurso = lista.filter((p) => p.estado !== "entregado");
  const seguimientos = await seguimientosPorPedido(enObra.filter((p) => volquetesDe(p.pedido_items)).map((p) => p.id));
  const wapp = process.env.EKONO_WAPP ?? "";
  const hoy = hoyArgentina();

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm text-suave">Cuenta de</p>
          <h1 className="font-display text-2xl font-extrabold uppercase">{e.razonSocial}</h1>
        </div>
        <form action={salirEmpresa}>
          <button className="text-sm font-semibold text-suave hover:text-texto">Salir</button>
        </form>
      </div>

      <section className={`${caja} ${cuenta.saldo > 0 ? "border-amber-300" : ""}`}>
        <p className="text-sm font-semibold text-suave">{cuenta.saldo > 0 ? "Saldo pendiente" : "Tu cuenta está al día"}</p>
        <p className={`font-display text-4xl font-extrabold ${cuenta.saldo > 0 ? "text-texto" : "text-verde"}`}>{pesos(Math.max(0, cuenta.saldo))}</p>
        {cuenta.saldo < 0 && <p className="text-sm text-verde">Tenés {pesos(-cuenta.saldo)} a favor.</p>}
        <p className="mt-1 text-sm text-suave">
          Resúmenes {pesos(cuenta.facturado)} · Pagado {pesos(cuenta.pagado)}
        </p>
      </section>

      <div className="grid gap-3 sm:grid-cols-2">
        <Link href="/empresa/pedir" className="rounded-xl bg-verde px-4 py-3 text-center font-display font-extrabold uppercase tracking-wide text-white">+ Hacer un pedido</Link>
        {wapp && (
          <a href={enlaceWhatsapp(wapp, `Hola EKONO, les escribo de ${e.razonSocial}.`)} target="_blank" rel="noreferrer" className="rounded-xl border-2 border-verde px-4 py-3 text-center font-semibold text-verde">
            Escribirle a EKONO
          </a>
        )}
      </div>

      <section className={caja}>
        <h2 className={titulo}>En obra ahora</h2>
        {enObra.length === 0 ? (
          <p className="text-sm text-suave">No tenés servicios en obra.</p>
        ) : (
          <ul className="divide-y divide-borde">
            {enObra.map((p) => {
              const desde = p.entregado_en ? diaAR(p.entregado_en) : null;
              const suyos = seguimientos.get(p.id) ?? [];
              const volquetes = volquetesQueQuedan(p.pedido_items, suyos);
              const abierto = suyos.find(estaAbierto);
              const mensual = p.pedido_items.find((i) => MENSUALES.has(i.servicio));
              return (
                <li key={p.codigo_publico}>
                  <Link href={`/pedido/${p.codigo_publico}`} className="block py-2.5 hover:text-verde">
                    <p className="font-semibold">{detalle(volquetes ? p.pedido_items.map((i) => (i.servicio === "volquete" ? { ...i, cantidad: volquetes } : i)) : p.pedido_items)} <span className="text-xs text-suave">{p.codigo_corto}</span></p>
                    <p className="text-sm text-suave">
                      {p.direccion}
                      {desde && ` · desde ${fechaNumerica(desde)}`}
                      {desde && mensual && ` · próximo vencimiento ${fechaNumerica(proximoVencimiento(desde, hoy))}`}
                    </p>
                  </Link>
                  {volquetes > 0 && (
                    <div className="pb-3">
                      {abierto ? (
                        <Link href={`/pedido/${abierto.codigo_publico}`} className="block rounded-xl bg-sel px-4 py-3 text-sm font-semibold text-verde">
                          ✓ {abierto.tipo === "retiro" ? "Retiro" : "Recambio"} pedido · ver cómo va ›
                        </Link>
                      ) : (
                        <RecambioRapido key={volquetes} codigo={p.codigo_publico} volquetes={volquetes} direccion={p.direccion} wapp={wapp} />
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {enCurso.length > 0 && (
        <section className={caja}>
          <h2 className={titulo}>Pedidos en curso</h2>
          <ul className="divide-y divide-borde">
            {enCurso.map((p) => (
              <li key={p.codigo_publico}>
                <Link href={`/pedido/${p.codigo_publico}`} className="flex items-center justify-between gap-3 py-2.5 hover:text-verde">
                  <span className="min-w-0">
                    <span className="block truncate font-semibold">{detalle(p.pedido_items)} <span className="text-xs text-suave">{p.codigo_corto}</span></span>
                    <span className="block truncate text-sm text-suave">{p.direccion} · {p.suelo_etapa && p.lo_antes_posible ? "a coordinar" : fechaCorta(p.fecha_solicitada)}</span>
                  </span>
                  <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${(p.suelo_etapa ? etapaInfo(p.suelo_etapa) : estadoInfo(p.estado)).color}`}>{p.suelo_etapa === "para_llamar" ? "Consulta recibida" : (p.suelo_etapa ? etapaInfo(p.suelo_etapa) : estadoInfo(p.estado)).titulo}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className={caja}>
        <h2 className={titulo}>Resúmenes de cuenta</h2>
        {(resumenes ?? []).length === 0 ? (
          <p className="text-sm text-suave">Todavía no hay resúmenes. Cuando EKONO emita el del mes, lo vas a ver acá.</p>
        ) : (
          <ul className="divide-y divide-borde">
            {(resumenes ?? []).map((r) => (
              <li key={r.numero}>
                <Link href={`/empresa/resumen/${r.numero}`} className="flex items-center justify-between gap-3 py-2.5 hover:text-verde">
                  <span className="font-semibold capitalize">{nombrePeriodo(r.periodo)}</span>
                  <span className="flex items-center gap-3">
                    <strong>{pesos(Number(r.total))}</strong>
                    <span className="text-sm font-semibold text-verde">Ver PDF ›</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {(pagos ?? []).length > 0 && (
        <section className={caja}>
          <h2 className={titulo}>Pagos recibidos</h2>
          <ul className="divide-y divide-borde text-sm">
            {(pagos ?? []).map((p, i) => (
              <li key={i} className="flex justify-between gap-3 py-2">
                <span>{fechaNumerica(p.fecha)}</span>
                <strong>{pesos(Number(p.monto))}</strong>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
