"use client";

import { useState, useTransition } from "react";
import { cambiarEstado, guardarPrecios } from "../actions";
import { type Estado, fechaCorta, NOMBRE_ITEM, NOMBRE_PAGO, PRECIO_TOTAL, pesos } from "@/lib/panel";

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
};

type PedidoPanel = {
  id: string;
  codigo: string;
  estado: string;
  tipo: string; // nuevo | recambio | retiro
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
};

/** Número argentino del cliente → formato de wa.me (549 + característica + número). */
function waCliente(n: string) {
  let d = n.replace(/\D/g, "").replace(/^0/, "");
  if (d.startsWith("54")) return d;
  if (d.length === 12 && d.slice(4, 6) === "15") d = d.slice(0, 4) + d.slice(6); // saca el 15
  return "549" + d;
}

function mensajeCliente(p: PedidoPanel, total: number | null) {
  const hola = `Hola ${p.nombre.split(" ")[0]}`;
  const fecha = fechaCorta(p.fecha);
  switch (p.estado as Estado) {
    case "aprobado_pago_anticipado":
      return `${hola}! Tu pedido ${p.codigo} de EKONO fue aprobado. Total: ${pesos(total)}. Para confirmar la entrega del ${fecha}, transferí el total y subí el comprobante acá: ${p.urlCliente}`;
    case "entrega_confirmada":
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

export default function AccionesPedido({ pedido, items }: { pedido: PedidoPanel; items: ItemPanel[] }) {
  const [precios, setPrecios] = useState<Record<string, string>>(() =>
    Object.fromEntries(items.map((i) => [i.id, String(i.precio_unitario ?? i.sugerido ?? "")])),
  );
  const [motivo, setMotivo] = useState("");
  const [rechazando, setRechazando] = useState(false);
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
      if (r.ok) setRechazando(false);
    });

  const guardar = () => guardarPrecios(pedido.id, Object.fromEntries(items.map((i) => [i.id, numero(precios[i.id] ?? "")])));

  const aprobar = () =>
    correr(async () => {
      const g = await guardar();
      if (!g.ok) return g;
      return cambiarEstado(pedido.id, pedido.formaPago === "transferencia" ? "aprobado_pago_anticipado" : "entrega_confirmada");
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
                <p className="mt-1 text-xs text-suave">Sugerido según tarifa vigente.</p>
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
            <button type="button" disabled={ocupado} onClick={aprobar} className={`${btn} bg-verde text-white`}>
              {pedido.formaPago === "transferencia" ? "Aprobar · pedir transferencia" : "Aprobar y confirmar entrega"}
            </button>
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
        {pedido.estado === "entrega_confirmada" &&
          (pedido.tipo === "retiro" ? (
            <button type="button" disabled={ocupado} onClick={() => correr(() => cambiarEstado(pedido.id, "retirado"), "Retiro hecho.")} className={`${btn} bg-verde text-white`}>
              Marcar como retirado
            </button>
          ) : (
            <button type="button" disabled={ocupado} onClick={() => correr(() => cambiarEstado(pedido.id, "entregado"), "Pedido marcado como entregado.")} className={`${btn} bg-verde text-white`}>
              Marcar como entregado
            </button>
          ))}
        {pedido.estado === "entregado" && (
          <>
            <p className="text-sm text-suave">
              {pedido.volquetes > 0
                ? "El cliente puede pedir el recambio o el retiro desde su enlace. Si ya lo levantaron sin pedido, marcalo acá."
                : "Cuando se levante, marcalo como retirado."}
            </p>
            <button type="button" disabled={ocupado} onClick={() => correr(() => cambiarEstado(pedido.id, "retirado"), "Marcado como retirado.")} className={`${btn} border-2 border-verde text-verde`}>
              Marcar como retirado
            </button>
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
            <textarea id="motivo" rows={2} value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Ej.: sin disponibilidad para esa fecha"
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
