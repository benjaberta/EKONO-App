import { numeroOrden, rutaOrden, tituloOrden } from "@/lib/orden";
import { nombreLugarFinde, type LugarFinde } from "@/lib/pedido";
import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { supabaseAdmin } from "@/lib/supabaseServer";
import { exigirSesion } from "@/lib/sesion";
import { COLOR_ACCION, diasDesde, tituloItems, estadoInfo, pesos, fechaCorta, NOMBRE_ORIGEN, waCliente, NOMBRE_HORARIO, NOMBRE_PAGO } from "@/lib/panel";
import { deQuien } from "@/lib/cliente";
import { urlPedidoCliente } from "@/lib/url";
import { nombreTipoPedido, volquetesDe } from "@/lib/recambio";
import { estaAbierto, type Seguimiento, volquetesQueQuedan } from "@/lib/seguimiento";
import { hoyArgentina } from "@/lib/guardarPedido";
import AccionesPedido, { type ItemPanel } from "./AccionesPedido";
import AccionesSuelo from "./AccionesSuelo";
import { detalleSuelo, type EtapaSuelo, etapaInfo } from "@/lib/suelo";
import MarcarVisto from "../MarcarVisto";
import { estadoObradores } from "@/lib/inventario";

export default function PedidoPage({ params }: PageProps<"/panel/[id]">) {
  return (
    <Suspense fallback={<p className="text-suave">Cargando pedido…</p>}>
      <DetallePedido params={params} />
    </Suspense>
  );
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function DetallePedido({ params }: { params: PageProps<"/panel/[id]">["params"] }) {
  await exigirSesion();
  const { id } = await params;
  if (!UUID.test(id)) notFound();

  const db = supabaseAdmin();
  const { data: p } = await db
    .from("pedidos")
    .select("*, pedido_items(*), cambios_estado_pedido(estado_anterior, estado_nuevo, motivo, creado_en), pedido_origen:pedido_origen_id(id, codigo_publico), seguimientos:pedidos!pedido_origen_id(id, codigo_publico, tipo, estado, pedido_items(servicio, cantidad)), camion:camion_id(nombre), ordenes_entrega(numero, recibio, sin_firma)")
    .eq("id", id)
    .single();
  if (!p) notFound();
  const orden = (Array.isArray(p.ordenes_entrega) ? p.ordenes_entrega[0] : p.ordenes_entrega) as { numero: number; recibio: string | null; sin_firma: string | null } | null | undefined;

  // ¿La empresa está registrada? (para tarifas propias y cuenta corriente)
  const { data: empresa } = p.cuit
    ? await db.from("empresas").select("id, razon_social, cuenta_corriente_habilitada").eq("cuit", p.cuit.trim()).maybeSingle()
    : { data: null };

  // Precio sugerido desde la tabla de tarifas (primero la de la empresa, si tiene).
  const hoy = new Date().toISOString().slice(0, 10);
  const { data: tarifas } = await db
    .from("tarifas")
    .select("item, precio_unitario, empresa_id, vigente_desde, vigente_hasta")
    .eq("tipo_cliente", p.tipo_cliente)
    .lte("vigente_desde", hoy)
    .or(`vigente_hasta.is.null,vigente_hasta.gte.${hoy}`);
  const sugerido = (item: string) => {
    const delItem = (tarifas ?? []).filter((t) => t.item === item);
    const propia = empresa ? delItem.find((t) => t.empresa_id === empresa.id) : undefined;
    return Number((propia ?? delItem.find((t) => t.empresa_id === null))?.precio_unitario ?? NaN) || null;
  };

  const items: ItemPanel[] = (p.pedido_items as ItemPanel[])
    .sort((a, b) => a.creado_en.localeCompare(b.creado_en))
    .map((i) =>
      i.servicio === "retiro_volquete"
        ? { ...i, sugerido: sugerido(i.servicio) ?? 0, nota: "Sin cargo, salvo que pongas un precio." }
        : { ...i, sugerido: sugerido(i.servicio) },
    );

  // Combo obrador + baño (1 y 1): el baño se sugiere al precio del combo menos el obrador,
  // mientras no dure más meses que el obrador.
  const precioCombo = sugerido("combo_obrador_bano");
  const obradorItem = items.find((i) => i.servicio === "obrador");
  const banoItem = items.find((i) => i.servicio === "bano");
  if (precioCombo && obradorItem?.sugerido && banoItem?.sugerido && banoItem.cantidad === 1 && (banoItem.meses ?? 1) <= (obradorItem.meses ?? 1)) {
    const conCombo = precioCombo - obradorItem.sugerido;
    if (conCombo > 0 && conCombo < banoItem.sugerido) {
      banoItem.sugerido = conCombo;
      banoItem.nota = `Con el combo obrador + baño (${pesos(precioCombo)} por mes).`;
    }
  }

  const historial = [...(p.cambios_estado_pedido as { estado_anterior: string | null; estado_nuevo: string; motivo: string | null; creado_en: string }[])]
    .sort((a, b) => b.creado_en.localeCompare(a.creado_en));

  // Enlace temporal (10 minutos) para ver el comprobante: el bucket es privado.
  const { data: comprobante } = p.comprobante_path
    ? await db.storage.from("comprobantes").createSignedUrl(p.comprobante_path, 600)
    : { data: null };

  const { data: foto } = p.foto_path ? await db.storage.from("fotos-entrega").createSignedUrl(p.foto_path, 600) : { data: null };

  const suelo = p.suelo_etapa as EtapaSuelo | null; // movimiento de suelo: gestión aparte
  const info = suelo ? etapaInfo(suelo) : estadoInfo(p.estado);
  const origen = p.pedido_origen as { id: string; codigo_publico: string } | null;
  const seguimientos = (p.seguimientos ?? []) as Seguimiento[];
  const enCurso = seguimientos.find(estaAbierto);
  const diasEnObra = p.estado === "entregado" ? diasDesde(p.entregado_en) : null;
  const fila = "flex justify-between gap-4 py-2";

  return (
    <>
      {!p.visto_en && <MarcarVisto id={p.id} />}
      <Link href={suelo ? `/panel?vista=suelo&etapa=${suelo}` : `/panel?estado=${p.estado}`} className="text-sm font-semibold text-verde">← Volver a la lista</Link>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <h1 className="flex flex-wrap items-center gap-2 font-display text-2xl font-black sm:text-3xl">
          {p.tipo !== "nuevo" && <span className={`rounded px-2 py-0.5 font-sans text-sm font-bold uppercase ${COLOR_ACCION[p.tipo]}`}>{nombreTipoPedido(p.tipo)}</span>}
          {tituloItems(items)} de {deQuien(p.nombre_recibe, p.razon_social)}
        </h1>
        <span className={`rounded-full px-3 py-1 text-sm font-semibold ${info.color}`}>{info.titulo}</span>
      </div>
      {origen && (
        <p className="mt-1 text-sm">
          <Link href={`/panel/${origen.id}`} className="font-semibold text-verde">Ver el pedido original</Link>
        </p>
      )}
      {diasEnObra != null && (
        <p className="mt-1 text-sm font-semibold">{diasEnObra === 0 ? "Entregado hoy" : `Entregado hace ${diasEnObra === 1 ? "1 día" : `${diasEnObra} días`}`}</p>
      )}
      {seguimientos.length > 0 && (
        <p className="mt-1 text-sm">
          Recambios y retiros:{" "}
          {seguimientos.map((s, i) => (
            <span key={s.id}>
              {i > 0 && ", "}
              <Link href={`/panel/${s.id}`} className="font-semibold text-verde">{nombreTipoPedido(s.tipo)}</Link>
              <span className="text-suave"> ({estadoInfo(s.estado).titulo.toLowerCase()})</span>
            </span>
          ))}
        </p>
      )}
      <Link href={`/panel/nuevo?desde=${p.id}`} className="mt-2 inline-block text-sm font-semibold text-verde">
        + Nuevo pedido para este cliente
      </Link>
      <p className="mt-1 text-sm text-suave">
        {p.origen && p.origen !== "web" && <span className="mr-1.5 rounded bg-sky-100 px-1.5 text-xs font-semibold text-sky-900">Entró por {NOMBRE_ORIGEN[p.origen]}</span>}
        Recibido el {new Date(p.creado_en).toLocaleString("es-AR", { timeZone: "America/Argentina/Buenos_Aires", dateStyle: "medium", timeStyle: "short" })}
        <span className="text-xs"> · Ref. {p.codigo_publico}</span>
      </p>

      <div className="mt-6 grid gap-6 md:grid-cols-[1fr_380px]">
        <div className="space-y-6">
          <section className="rounded-r-xl border-l-4 border-verde bg-white p-4">
            <h2 className="font-display text-xs font-extrabold uppercase tracking-widest text-verde">Cliente</h2>
            {p.tipo_cliente === "industrial" ? (
              <>
                <p className="mt-1 text-lg font-bold">{p.razon_social}</p>
                <p className="text-suave">CUIT {p.cuit?.trim()}</p>
                <p className={`mt-2 inline-block rounded-full px-3 py-1 text-xs font-semibold ${empresa ? "bg-emerald-100 text-emerald-900" : "bg-amber-100 text-amber-900"}`}>
                  {empresa
                    ? `Empresa registrada${empresa.cuenta_corriente_habilitada ? " · cuenta corriente habilitada" : " · sin cuenta corriente"}`
                    : "Empresa no registrada en el sistema"}
                </p>
              </>
            ) : (
              <p className="mt-1 text-lg font-bold">Particular</p>
            )}
          </section>

          <section className="rounded-xl border border-borde bg-white p-4">
            <h2 className="font-display text-xs font-extrabold uppercase tracking-widest text-verde">{suelo ? "Lugar y contacto" : "Entrega"}</h2>
            <dl className="mt-1 divide-y divide-borde text-[0.95rem]">
              <div className={fila}><dt className="text-suave">Fecha</dt><dd className="text-right font-semibold">{suelo && p.lo_antes_posible ? "A coordinar con el cliente" : suelo ? fechaCorta(p.fecha_solicitada) : <>{p.lo_antes_posible && <span className="mr-1.5 rounded bg-red-100 px-1.5 text-xs font-bold text-red-900">LO ANTES POSIBLE</span>}{p.lo_antes_posible ? `pedido el ${fechaCorta(p.fecha_solicitada)}` : fechaCorta(p.fecha_solicitada)} · {NOMBRE_HORARIO[p.horario] ?? p.horario}</>}</dd></div>
              {p.lugar_finde && p.lugar_finde !== "no_finde" && (
                <div className={fila}><dt className="text-suave">Fin de semana</dt><dd className="text-right"><span className="rounded bg-amber-100 px-1.5 text-xs font-semibold text-amber-900">ordenanza</span> {nombreLugarFinde(p.lugar_finde as LugarFinde)}</dd></div>
              )}
              <div className={fila}><dt className="text-suave">Dirección</dt><dd className="text-right">{p.direccion}, {p.localidad ?? "San Francisco"}{!p.es_en_san_francisco && <span className="ml-1 rounded bg-amber-100 px-1.5 text-xs font-semibold text-amber-900">fuera de SF</span>}</dd></div>
              {p.ubicacion_volquete && <div className={fila}><dt className="text-suave">Volquete</dt><dd className="text-right font-semibold">{p.ubicacion_volquete === "calle" ? "En la calle" : "Adentro del terreno"}</dd></div>}
              {p.indicaciones && <div className={fila}><dt className="text-suave">Indicaciones</dt><dd className="text-right">{p.indicaciones}</dd></div>}
              <div className={fila}><dt className="text-suave">{suelo ? "Contacto" : "Recibe"}</dt><dd className="text-right">{p.nombre_recibe}</dd></div>
              <div className={fila}>
                <dt className="text-suave">WhatsApp</dt>
                <dd className="flex flex-wrap justify-end gap-x-3 text-right">
                  <a href={`https://wa.me/${waCliente(p.whatsapp)}`} target="_blank" rel="noreferrer" className="font-semibold text-verde">{p.whatsapp}</a>
                  <a href={`tel:+${waCliente(p.whatsapp)}`} className="font-semibold text-verde">Llamar</a>
                </dd>
              </div>
              {!suelo && <div className={fila}><dt className="text-suave">Pago</dt><dd className="text-right">{NOMBRE_PAGO[p.forma_pago] ?? p.forma_pago}</dd></div>}
              {p.cobrado_monto != null && (
                <div className={fila}><dt className="text-suave">Cobró el chofer</dt><dd className="text-right font-semibold">{pesos(Number(p.cobrado_monto))} en efectivo</dd></div>
              )}
              {orden && (
                <div className={fila}>
                  <dt className="text-suave">{tituloOrden(p.tipo)}</dt>
                  <dd className="text-right">
                    <a href={rutaOrden(p.codigo_publico)} target="_blank" rel="noreferrer" className="font-semibold text-verde">Nº {numeroOrden(orden.numero)}</a>
                    <span className="block text-sm text-suave">{orden.recibio ? `Firmó ${orden.recibio}` : `Sin firma · ${orden.sin_firma}`}</span>
                  </dd>
                </div>
              )}
              {foto && (
                <div className={fila}><dt className="text-suave">Foto</dt><dd><a href={foto.signedUrl} target="_blank" rel="noreferrer" className="font-semibold text-verde">Ver cómo quedó</a></dd></div>
              )}
              {p.problema && p.estado === "entrega_confirmada" && (
                <div className="rounded-lg bg-red-50 px-3 py-2 text-sm font-semibold text-red-800">⚠ No se pudo — {p.problema}</div>
              )}
            </dl>
            <a
              href={`https://www.google.com/maps/search/?api=1&query=${p.latitud != null && p.longitud != null ? `${p.latitud},${p.longitud}` : encodeURIComponent(`${p.direccion}, ${p.localidad ?? "San Francisco"}, Córdoba`)}`}
              target="_blank" rel="noreferrer"
              className="mt-2 inline-block text-sm font-semibold text-verde"
            >
              {p.latitud != null ? "Ver el punto que marcó el cliente →" : "Ver en el mapa →"}
            </a>
          </section>

          {p.forma_pago === "transferencia" && !suelo && (
            <section className={`rounded-xl border p-4 ${comprobante ? "border-verde bg-white" : "border-borde bg-white"}`}>
              <h2 className="font-display text-xs font-extrabold uppercase tracking-widest text-verde">Comprobante de transferencia</h2>
              {comprobante ? (
                <>
                  <p className="mt-1 text-[0.95rem]">
                    Subido el{" "}
                    {new Date(p.comprobante_subido_en).toLocaleString("es-AR", { timeZone: "America/Argentina/Buenos_Aires", dateStyle: "medium", timeStyle: "short" })}
                  </p>
                  <a href={comprobante.signedUrl} target="_blank" rel="noreferrer" className="mt-2 inline-block font-semibold text-verde">
                    Ver comprobante →
                  </a>
                </>
              ) : (
                <p className="mt-1 text-[0.95rem] text-suave">
                  {p.estado === "aprobado_pago_anticipado" ? "El cliente todavía no subió el comprobante." : "Se pide al aprobar el pedido."}
                </p>
              )}
            </section>
          )}

          {historial.length > 0 && (
            <section className="rounded-xl border border-borde bg-white p-4">
              <h2 className="font-display text-xs font-extrabold uppercase tracking-widest text-verde">Historial</h2>
              <ol className="mt-2 space-y-2 text-sm">
                {historial.map((h, i) => (
                  <li key={i}>
                    <span className="text-suave">{new Date(h.creado_en).toLocaleString("es-AR", { timeZone: "America/Argentina/Buenos_Aires", dateStyle: "short", timeStyle: "short" })}</span>{" "}
                    → {suelo && h.motivo ? <strong>{h.motivo}</strong> : <strong>{estadoInfo(h.estado_nuevo).titulo}</strong>}
                    {!suelo && h.motivo && <span className="text-suave"> — {h.motivo}</span>}
                  </li>
                ))}
              </ol>
            </section>
          )}
          {items.some((i) => i.servicio === "obrador") && ["pendiente_de_aprobacion", "aprobado_pago_anticipado", "entrega_confirmada"].includes(p.estado) && (
            <DisponiblesObrador />
          )}
        </div>

        {suelo ? (
          <AccionesSuelo
            pedido={{
              id: p.id, codigo: p.codigo_publico, etapa: suelo, nombre: p.nombre_recibe, whatsapp: p.whatsapp,
              fecha: p.fecha_solicitada, sinFecha: !!p.lo_antes_posible, total: p.total_estimado == null ? null : Number(p.total_estimado),
              urlCliente: urlPedidoCliente(p.codigo_publico),
            }}
            detalle={detalleSuelo(items[0]?.descripcion)}
          />
        ) : (
        <AccionesPedido
          pedido={{
            id: p.id,
            codigo: p.codigo_publico,
            estado: p.estado,
            tipo: p.tipo,
            volquetes: volquetesDe(items),
            enObra: p.estado === "entregado" ? volquetesQueQuedan(items, seguimientos) : 0,
            enCurso: enCurso ? { id: enCurso.id, codigo: enCurso.codigo_publico, tipo: nombreTipoPedido(enCurso.tipo) } : null,
            // En qué hoja está. Si quedó sin hacer un día anterior, hay que asignarlo de nuevo.
            ruta: p.ruta_fecha && p.ruta_fecha >= hoyArgentina() ? { fecha: p.ruta_fecha, camion: (p.camion as { nombre: string } | null)?.nombre ?? "" } : null,
            diaRuta: !p.lo_antes_posible && p.fecha_solicitada > hoyArgentina() ? p.fecha_solicitada : hoyArgentina(),
            nombre: p.nombre_recibe,
            whatsapp: p.whatsapp,
            formaPago: p.forma_pago,
            fecha: p.fecha_solicitada,
            total: p.total_estimado == null ? null : Number(p.total_estimado),
            aConfirmar: p.tiene_a_confirmar,
            ccHabilitada: !!empresa?.cuenta_corriente_habilitada,
            comprobante: !!p.comprobante_path,
            urlCliente: urlPedidoCliente(p.codigo_publico),
            loAntesPosible: !!p.lo_antes_posible,
            propuesta: p.fecha_propuesta ? { fecha: p.fecha_propuesta, horario: p.horario_propuesto, respuesta: p.propuesta_respuesta } : null,
          }}
          items={items}
        />
        )}
      </div>
    </>
  );
}

/** Antes de aprobar o entregar un obrador: cuántos quedan libres. */
async function DisponiblesObrador() {
  const o = await estadoObradores();
  const sin = o.libres <= 0;
  return (
    <Link href="/panel/obradores" className={`block rounded-2xl px-4 py-3 text-sm ${sin ? "bg-red-50 text-red-900" : "bg-sel"}`}>
      <strong>{sin ? "No quedan obradores libres." : `Quedan ${o.libres} ${o.libres === 1 ? "obrador libre" : "obradores libres"}.`}</strong>
      {o.porEntregar > 0 && ` Hay ${o.porEntregar} aprobado${o.porEntregar === 1 ? "" : "s"} sin entregar (este incluido, si ya está aprobado).`}{" "}
      <span className="font-semibold text-verde">Ver obradores ›</span>
    </Link>
  );
}
