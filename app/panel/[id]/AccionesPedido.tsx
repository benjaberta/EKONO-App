"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { cambiarEstado, guardarPrecios, proponerFecha } from "../actions";
import { HORARIOS } from "@/lib/pedido";
import { textoPropuesta } from "@/lib/propuesta";
import { InputFecha } from "@/components/Formulario";
import { type Estado, fechaCorta, waCliente, NOMBRE_ITEM, NOMBRE_PAGO, PRECIO_TOTAL, pesos } from "@/lib/panel";

export type ItemPanel = {
  id: string;
  servicio: string;
  descripcion: string;
  cantidad: number;
  meses: number | null;
  precio_unitario: number | null;
  subtotal: number | null;
  creado_en: string;
  sugerido?: number | null;
  nota?: string;
};

type PedidoPanel = {
  id: string;
  codigo: string;
  estado: string;
  tipo: string; // nuevo | recambio | retiro
  enObra: number; // volquetes entregados que todavía no se levantaron
  enCurso: { id: string; codigo: string; tipo: string } | null; // recambio o retiro sin hacer
  ruta: { fecha: string; camion: string } | null; // hoja de ruta de hoy en adelante
  diaRuta: string; // día en que conviene asignarlo
  volquetes: number; // volquetes del pedido (para el mensaje de recambio)
  nombre: string;
  whatsapp: string;
  formaPago: string;
  fecha: string;
  total: number | null;
  aConfirmar: boolean;
  ccHabilitada: boolean;
  comprobante: boolean;
  urlCliente: string; // página donde el cliente ve el pedido y sube el comprobante
  loAntesPosible: boolean;
  // Otra fecha propuesta por falta de disponibilidad (y qué respondió el cliente).
  propuesta: { fecha: string; horario: string | null; respuesta: string | null } | null;
};


function mensajeCliente(p: PedidoPanel, total: number | null) {
  const hola = `Hola ${p.nombre.split(" ")[0]}`;
  const fecha = fechaCorta(p.fecha);
  if (p.estado === "pendiente_de_aprobacion" && p.propuesta && !p.propuesta.respuesta) {
    const pedida = p.loAntesPosible ? "los próximos días" : `el ${fecha}`;
    return `${hola}! Te escribimos de EKONO por tu pedido ${p.codigo}. Para ${pedida} no tenemos disponibilidad, pero te lo podemos llevar el ${textoPropuesta(p.propuesta.fecha, p.propuesta.horario)}. ¿Te sirve? Confirmalo con un toque acá: ${p.urlCliente}`;
  }
  switch (p.estado as Estado) {
    case "aprobado_pago_anticipado":
      return `${hola}! Tu pedido ${p.codigo} de EKONO fue aprobado. Total: ${pesos(total)}. Para confirmar la entrega del ${fecha}, transferí el total y subí el comprobante acá: ${p.urlCliente}`;
    case "entrega_confirmada":
      if (p.tipo === "retiro") return `${hola}! El retiro de tu volquete de EKONO (${p.codigo}) está confirmado para el ${fecha}.${total ? ` Total: ${pesos(total)} (${NOMBRE_PAGO[p.formaPago] ?? p.formaPago}).` : ""} Podés seguirlo acá: ${p.urlCliente}`;
      return `${hola}! Tu pedido ${p.codigo} de EKONO está confirmado para el ${fecha}. Total: ${pesos(total)} (${NOMBRE_PAGO[p.formaPago] ?? p.formaPago}). Podés seguirlo acá: ${p.urlCliente}`;
    case "entregado":
      return p.volquetes > 0
        ? `${hola}! Ya te dejamos ${p.volquetes === 1 ? "el volquete" : "los volquetes"} de EKONO. Cuando ${p.volquetes === 1 ? "esté lleno" : "estén llenos"}, pedí el recambio o el retiro desde acá: ${p.urlCliente}`
        : `${hola}! Gracias por elegir EKONO. Cuando necesites un nuevo servicio, escribinos por acá.`;
    case "retirado":
      return `${hola}! Ya retiramos ${p.tipo === "retiro" ? "el volquete" : "tu pedido"} de EKONO. ¡Gracias por elegirnos!`;
    case "rechazado":
      return `${hola}, te escribimos de EKONO por tu pedido ${p.codigo}. Lamentablemente no podemos tomarlo para el ${fecha}.`;
    default:
      return `${hola}, te escribimos de EKONO por tu pedido ${p.codigo}.`;
  }
}

/** Salida secundaria: el trabajo se hizo, pero el chofer no lo marcó en su app. Pide confirmar. */
function SinApp({ texto, pregunta, disabled, onSi }: { texto: string; pregunta: string; disabled: boolean; onSi: () => void }) {
  return (
    <button type="button" disabled={disabled} onClick={() => confirm(pregunta) && onSi()} className="w-full py-1 text-sm font-semibold text-suave underline underline-offset-2 disabled:opacity-50">
      {texto}
    </button>
  );
}

export default function AccionesPedido({ pedido, items }: { pedido: PedidoPanel; items: ItemPanel[] }) {
  const [precios, setPrecios] = useState<Record<string, string>>(() =>
    Object.fromEntries(items.map((i) => [i.id, String(i.precio_unitario ?? i.sugerido ?? "")])),
  );
  const [motivo, setMotivo] = useState("");
  const [rechazando, setRechazando] = useState(false);
  const [proponiendo, setProponiendo] = useState(false);
  const [nuevaFecha, setNuevaFecha] = useState(pedido.propuesta?.fecha ?? "");
  const [nuevoHorario, setNuevoHorario] = useState(pedido.propuesta?.horario ?? "todo");
  const [msg, setMsg] = useState<{ ok: boolean; texto: string } | null>(null);
  const [ocupado, startTransition] = useTransition();

  const editable = !["entregado", "retirado", "rechazado"].includes(pedido.estado);
  const numero = (s: string) => (s.trim() === "" ? null : Number(s.replace(/\./g, "").replace(",", ".")));
  const totalLocal = items.reduce<number | null>((acc, i) => {
    const v = numero(precios[i.id] ?? "");
    return acc == null || v == null || Number.isNaN(v) ? null : acc + v * i.cantidad * (i.meses ?? 1);
  }, 0);

  const correr = (fn: () => Promise<{ ok: boolean; error?: string }>, exito: string) =>
    startTransition(async () => {
      setMsg(null);
      const r = await fn();
      setMsg(r.ok ? { ok: true, texto: exito } : { ok: false, texto: r.error ?? "Algo salió mal." });
      if (r.ok) {
        setRechazando(false);
        setProponiendo(false);
      }
    });

  const guardar = () => guardarPrecios(pedido.id, Object.fromEntries(items.map((i) => [i.id, numero(precios[i.id] ?? "")])));

  // Sin cargo (un retiro, por ejemplo) no hay nada que transferir.
  const pideTransferencia = pedido.formaPago === "transferencia" && totalLocal !== 0;

  const aprobar = () =>
    correr(async () => {
      const g = await guardar();
      if (!g.ok) return g;
      return cambiarEstado(pedido.id, pideTransferencia ? "aprobado_pago_anticipado" : "entrega_confirmada");
    }, "Pedido aprobado. Avisale al cliente por WhatsApp.");

  const btn = "w-full rounded-xl py-3 font-display font-extrabold uppercase tracking-wide disabled:opacity-50";

  return (
    <aside className="space-y-4">
      <section className="rounded-xl border border-borde bg-white p-4">
        <h2 className="font-display text-xs font-extrabold uppercase tracking-widest text-verde">Detalle y precio</h2>
        {items.some((i) => i.servicio === "volquete" && i.descripcion.includes("Otro:")) && (
          <p className="mt-2 rounded-lg bg-amber-100 px-3 py-2 text-sm text-amber-900">El cliente eligió «Otro» como carga: revisá qué va a tirar.</p>
        )}
        {items.some((i) => i.servicio === "movimiento_suelo") && (
          <p className="mt-2 rounded-lg bg-amber-100 px-3 py-2 text-sm text-amber-900">Movimiento de suelo: llamá al cliente para coordinar los detalles (y, si hace falta, una visita) antes de pasar el precio.</p>
        )}
        <ul className="mt-3 space-y-4">
          {items.map((i) => (
            <li key={i.id}>
              <p className="font-semibold">
                {PRECIO_TOTAL.has(i.servicio) ? "" : `${i.cantidad}× `}{NOMBRE_ITEM[i.servicio] ?? i.servicio}
                {i.meses ? ` · ${i.meses} mes${i.meses > 1 ? "es" : ""}` : ""}
              </p>
              <p className="text-sm text-suave">{i.descripcion}</p>
              <label className="mt-2 flex items-center gap-2">
                <span className="shrink-0 text-sm text-suave">{PRECIO_TOTAL.has(i.servicio) ? "Precio del trabajo $" : "Precio unitario $"}</span>
                <input
                  inputMode="decimal"
                  disabled={!editable}
                  value={precios[i.id] ?? ""}
                  onChange={(e) => setPrecios((p) => ({ ...p, [i.id]: e.target.value }))}
                  className="w-full rounded-lg border border-borde px-3 py-2 text-right outline-none focus:border-verde disabled:bg-zinc-50"
                  aria-label={`Precio unitario de ${NOMBRE_ITEM[i.servicio] ?? i.servicio}`}
                />
              </label>
              {i.sugerido != null && i.precio_unitario == null && (
                <p className="mt-1 text-xs text-suave">{i.nota ?? "Sugerido según tarifa vigente."}</p>
              )}
            </li>
          ))}
        </ul>
        <div className="mt-4 flex items-center justify-between rounded-lg bg-aviso px-3 py-2">
          <span className="font-bold">Total</span>
          <span className="font-display text-lg font-extrabold text-verde">{totalLocal == null ? "Falta precio" : pesos(totalLocal)}</span>
        </div>
        {editable && (
          <button type="button" disabled={ocupado} onClick={() => correr(guardar, "Precios guardados.")} className="mt-3 w-full rounded-xl border border-borde py-2.5 font-semibold">
            Guardar precios
          </button>
        )}
      </section>

      <section className="space-y-3 rounded-xl border border-borde bg-white p-4">
        <h2 className="font-display text-xs font-extrabold uppercase tracking-widest text-verde">Acciones</h2>

        {pedido.estado === "pendiente_de_aprobacion" && (
          <>
            {pedido.formaPago === "cuenta_corriente" && !pedido.ccHabilitada && (
              <p className="rounded-lg bg-amber-100 px-3 py-2 text-sm text-amber-900">Pidió cuenta corriente pero la empresa no la tiene habilitada.</p>
            )}
            {pedido.propuesta?.respuesta === "aceptada" && (
              <p className="rounded-lg bg-emerald-100 px-3 py-2 text-sm text-emerald-900">
                ✓ El cliente aceptó la fecha propuesta ({textoPropuesta(pedido.propuesta.fecha, pedido.propuesta.horario)}). Ya quedó como fecha de entrega.
              </p>
            )}
            {pedido.propuesta && !pedido.propuesta.respuesta && (
              <p className="rounded-lg bg-amber-100 px-3 py-2 text-sm text-amber-900">
                Le propusiste el <strong>{textoPropuesta(pedido.propuesta.fecha, pedido.propuesta.horario)}</strong>. Esperando que el cliente la acepte desde su enlace.
              </p>
            )}
            {pedido.propuesta?.respuesta === "otra" && (
              <p className="rounded-lg bg-amber-100 px-3 py-2 text-sm text-amber-900">
                El cliente no puede el {textoPropuesta(pedido.propuesta.fecha, pedido.propuesta.horario)} y pidió otra fecha. Escribile y, si hace falta, proponé otra.
              </p>
            )}
            <button type="button" disabled={ocupado} onClick={aprobar} className={`${btn} bg-verde text-white`}>
              {pideTransferencia ? "Aprobar · pedir transferencia" : pedido.tipo === "retiro" ? "Aprobar y confirmar retiro" : "Aprobar y confirmar entrega"}
            </button>
            {!proponiendo ? (
              <button type="button" onClick={() => setProponiendo(true)} className={`${btn} border-2 border-verde text-verde`}>
                {pedido.propuesta && pedido.propuesta.respuesta !== "aceptada" ? "Proponer otra fecha" : "Sin lugar ese día · proponer otra fecha"}
              </button>
            ) : (
              <div className="space-y-2 rounded-lg border border-borde p-3">
                <p className="text-sm font-semibold">¿Qué día le podés llevar el pedido?</p>
                <InputFecha value={nuevaFecha} onChange={setNuevaFecha} invalido={false} conFeriados />
                <select value={nuevoHorario} onChange={(e) => setNuevoHorario(e.target.value)} aria-label="Horario propuesto"
                  className="w-full rounded-lg border border-borde bg-white px-3 py-2 outline-none focus:border-verde">
                  {HORARIOS.map((h) => <option key={h.id} value={h.id}>{h.titulo}</option>)}
                </select>
                <div className="flex gap-2">
                  <button type="button" onClick={() => setProponiendo(false)} className="flex-1 rounded-xl border border-borde py-2 font-semibold">Cancelar</button>
                  <button type="button" disabled={ocupado}
                    onClick={() => correr(() => proponerFecha(pedido.id, nuevaFecha, nuevoHorario), "Propuesta guardada. Ahora mandásela con «Escribir al cliente».")}
                    className="flex-1 rounded-xl bg-verde py-2 font-semibold text-white disabled:opacity-50">Guardar propuesta</button>
                </div>
                <p className="text-xs text-suave">El cliente la acepta con un toque desde su enlace y te llega un aviso.</p>
              </div>
            )}
          </>
        )}
        {pedido.estado === "aprobado_pago_anticipado" && (
          <p className={`rounded-lg px-3 py-2 text-sm ${pedido.comprobante ? "bg-emerald-100 text-emerald-900" : "bg-amber-100 text-amber-900"}`}>
            {pedido.comprobante ? "El cliente subió el comprobante. Revisá que el pago haya entrado." : "Esperando el comprobante del cliente."}
          </p>
        )}
        {pedido.estado === "aprobado_pago_anticipado" && (
          <button type="button" disabled={ocupado} onClick={() => correr(() => cambiarEstado(pedido.id, "entrega_confirmada"), "Pago registrado. Entrega confirmada.")} className={`${btn} bg-verde text-white`}>
            Pago recibido · confirmar entrega
          </button>
        )}
        {pedido.estado === "entrega_confirmada" && (
          <>
            {pedido.ruta && (
              <p className="rounded-lg bg-emerald-100 px-3 py-2 text-sm text-emerald-900">
                ✓ Asignado a <strong>{pedido.ruta.camion}</strong> · {fechaCorta(pedido.ruta.fecha)}. Lo marca el chofer desde su app.
              </p>
            )}
            <Link href={`/panel/rutas?fecha=${pedido.ruta?.fecha ?? pedido.diaRuta}&pedido=${pedido.id}`} className={`${btn} block text-center ${pedido.ruta ? "border-2 border-verde text-verde" : "bg-verde text-white"}`}>
              {pedido.ruta ? "Ver hoja de ruta" : "Asignar a un camión"}
            </Link>
            <SinApp disabled={ocupado} texto={pedido.tipo === "retiro" ? "Se retiró sin usar la app del chofer" : "Se entregó sin usar la app del chofer"}
              pregunta={pedido.tipo === "retiro" ? "¿Marcarlo como retirado?" : "¿Marcarlo como entregado? Queda sin firma ni cobro del chofer."}
              onSi={() => correr(() => cambiarEstado(pedido.id, pedido.tipo === "retiro" ? "retirado" : "entregado"), pedido.tipo === "retiro" ? "Retiro hecho." : "Pedido marcado como entregado.")} />
          </>
        )}
        {pedido.estado === "entregado" && (
          <>
            {pedido.enCurso ? (
              <p className="rounded-lg bg-emerald-100 px-3 py-2 text-sm text-emerald-900">
                {pedido.enCurso.tipo} en curso: <Link href={`/panel/${pedido.enCurso.id}`} className="font-semibold underline">{pedido.enCurso.codigo}</Link>
              </p>
            ) : pedido.enObra > 0 ? (
              <Link href={`/panel/rutas?pedido=${pedido.id}`} className={`${btn} block bg-verde text-center text-white`}>Programar retiro</Link>
            ) : (
              <p className="text-sm text-suave">Cuando se levante, marcalo como retirado.</p>
            )}
            {pedido.enObra > 0 && !pedido.enCurso ? (
              <SinApp disabled={ocupado} texto="Ya se retiró sin usar la app del chofer" pregunta="¿Marcarlo como retirado?" onSi={() => correr(() => cambiarEstado(pedido.id, "retirado"), "Marcado como retirado.")} />
            ) : !pedido.enCurso && (
              <button type="button" disabled={ocupado} onClick={() => correr(() => cambiarEstado(pedido.id, "retirado"), "Marcado como retirado.")} className={`${btn} border-2 border-verde text-verde`}>
                Marcar como retirado
              </button>
            )}
          </>
        )}

        {editable && !rechazando && (
          <button type="button" onClick={() => setRechazando(true)} className="w-full py-2 text-sm font-semibold text-error">
            Rechazar pedido…
          </button>
        )}
        {rechazando && (
          <div className="space-y-2">
            <label htmlFor="motivo" className="block text-sm font-semibold">Motivo del rechazo</label>
            {pedido.estado === "pendiente_de_aprobacion" && (
              <p className="text-xs text-suave">Si es por falta de lugar ese día, mejor proponé otra fecha.</p>
            )}
            <textarea id="motivo" rows={2} value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Ej.: carga no permitida, zona a la que no llegamos"
              className="w-full rounded-lg border border-borde px-3 py-2 outline-none focus:border-error" />
            <div className="flex gap-2">
              <button type="button" onClick={() => setRechazando(false)} className="flex-1 rounded-xl border border-borde py-2 font-semibold">Cancelar</button>
              <button type="button" disabled={ocupado} onClick={() => correr(() => cambiarEstado(pedido.id, "rechazado", motivo), "Pedido rechazado.")}
                className="flex-1 rounded-xl bg-error py-2 font-semibold text-white disabled:opacity-50">Rechazar</button>
            </div>
          </div>
        )}

        {msg && (
          <p role="status" className={`rounded-lg px-3 py-2 text-sm ${msg.ok ? "bg-emerald-50 text-emerald-900" : "bg-red-50 text-error"}`}>{msg.texto}</p>
        )}

        <a
          href={`https://wa.me/${waCliente(pedido.whatsapp)}?text=${encodeURIComponent(mensajeCliente(pedido, pedido.total ?? totalLocal))}`}
          target="_blank"
          rel="noreferrer"
          className="block w-full rounded-xl border-2 border-verde py-3 text-center font-display font-extrabold uppercase tracking-wide text-verde"
        >
          Escribir al cliente
        </a>
        <p className="text-xs text-suave">Abre WhatsApp con un mensaje armado según el estado del pedido. Revisalo antes de enviarlo.</p>
      </section>
    </aside>
  );
}
