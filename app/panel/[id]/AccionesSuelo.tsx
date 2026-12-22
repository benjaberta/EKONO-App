"use client";

import { useState, useTransition } from "react";
import { InputFecha } from "@/components/Formulario";
import { fechaCorta, pesos, waCliente } from "@/lib/panel";
import { type EtapaSuelo, etapaInfo, ETAPAS_SUELO, mensajeSuelo } from "@/lib/suelo";
import { cambiarEtapaSuelo, type CambioSuelo } from "../actions";

type Props = {
  pedido: { id: string; codigo: string; etapa: EtapaSuelo; nombre: string; whatsapp: string; fecha: string; sinFecha: boolean; total: number | null; urlCliente: string };
  detalle: { trabajo: string; superficie: string; comentario: string };
};

const AVANCE = ETAPAS_SUELO.filter((e) => e.id !== "no_se_hizo");

export default function AccionesSuelo({ pedido: p, detalle }: Props) {
  const [precio, setPrecio] = useState(p.total == null ? "" : p.total.toLocaleString("es-AR"));
  const [fecha, setFecha] = useState(p.sinFecha ? "" : p.fecha);
  const [cerrando, setCerrando] = useState(false);
  const [motivo, setMotivo] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; texto: string } | null>(null);
  const [ocupado, startTransition] = useTransition();

  const importe = precio === "" ? null : Number(precio.replace(/\D/g, ""));
  const pasar = (etapa: EtapaSuelo, exito: string, datos: CambioSuelo = {}) =>
    startTransition(async () => {
      setMsg(null);
      const r = await cambiarEtapaSuelo(p.id, p.etapa, etapa, datos);
      setMsg(r.ok ? { ok: true, texto: exito } : { ok: false, texto: r.error ?? "Algo salió mal." });
      if (r.ok) {
        setCerrando(false);
        setMotivo("");
      }
    });

  const btn = "w-full rounded-xl bg-tierra py-3 font-display font-extrabold uppercase tracking-wide text-white disabled:opacity-50";
  const secundario = "w-full rounded-xl border border-borde py-2.5 font-semibold disabled:opacity-50";
  const titulo = "font-display text-xs font-extrabold uppercase tracking-widest text-tierra";
  const paso = AVANCE.findIndex((e) => e.id === p.etapa);
  const abierta = p.etapa === "para_llamar" || p.etapa === "presupuestado" || p.etapa === "agendado";
  const wa = waCliente(p.whatsapp);

  const campoPrecio = (
    <label className="block">
      <span className="text-sm font-semibold">Precio del trabajo completo</span>
      <span className="mt-1 flex items-center gap-2">
        <span className="text-suave">$</span>
        <input inputMode="numeric" value={precio} placeholder="Ej.: 450.000" aria-label="Precio del trabajo completo"
          onChange={(e) => {
            const n = e.target.value.replace(/\D/g, "").slice(0, 10);
            setPrecio(n ? Number(n).toLocaleString("es-AR") : "");
          }}
          className="w-full rounded-lg border border-borde px-3 py-2 text-right outline-none focus:border-tierra" />
      </span>
    </label>
  );
  const campoFecha = (
    <div>
      <p className="mb-1 text-sm font-semibold">¿Qué día se hace?</p>
      <InputFecha value={fecha} onChange={setFecha} invalido={false} conFeriados />
    </div>
  );

  return (
    <aside className="space-y-4">
      <section className="rounded-xl border border-l-4 border-borde border-l-tierra bg-white p-4">
        <h2 className={titulo}>Trabajo</h2>
        <p className="mt-1 text-lg font-bold">🚜 {detalle.trabajo}</p>
        {detalle.superficie && <p className="text-suave">{detalle.superficie}</p>}
        {detalle.comentario && <p className="mt-2 italic">“{detalle.comentario}”</p>}
        <div className="mt-3 grid grid-cols-2 gap-2 text-center font-semibold text-tierra">
          <a href={`tel:+${wa}`} className="rounded-xl border-2 border-tierra py-2.5">Llamar</a>
          <a
            href={`https://wa.me/${wa}?text=${encodeURIComponent(mensajeSuelo({ ...p, trabajo: detalle.trabajo }))}`}
            target="_blank" rel="noreferrer" className="rounded-xl border-2 border-tierra py-2.5"
          >
            WhatsApp
          </a>
        </div>
        <p className="mt-2 text-xs text-suave">WhatsApp se abre con un mensaje armado según la etapa. Revisalo antes de enviarlo.</p>
      </section>

      <section className="space-y-3 rounded-xl border border-borde bg-white p-4">
        <h2 className={titulo}>Etapa: {etapaInfo(p.etapa).titulo}</h2>
        {p.etapa !== "no_se_hizo" && (
          <ol className="grid grid-cols-4 gap-1.5" aria-label="Avance del trabajo">
            {AVANCE.map((e, i) => (
              <li key={e.id} className="text-center">
                <span className={`block h-1.5 rounded-full ${i <= paso ? "bg-tierra" : "bg-borde"}`} />
                <span className={`mt-1 block text-[11px] leading-tight ${i === paso ? "font-semibold text-tierra" : "text-suave"}`}>{e.titulo}</span>
              </li>
            ))}
          </ol>
        )}

        {p.etapa === "para_llamar" && (
          <>
            <p className="text-sm text-suave">Hablá con el cliente (y, si hace falta, coordiná una visita). Cuando tengas el precio, cargalo acá.</p>
            {campoPrecio}
            <button type="button" disabled={ocupado} onClick={() => pasar("presupuestado", "Presupuesto guardado. Mandáselo por WhatsApp.", { precio: importe })} className={btn}>
              Guardar presupuesto
            </button>
          </>
        )}
        {p.etapa === "presupuestado" && (
          <>
            <p className="text-sm text-suave">Presupuesto: <strong className="text-texto">{pesos(p.total)}</strong>. Si el cliente acepta, elegí el día del trabajo.</p>
            {campoPrecio}
            {campoFecha}
            <button type="button" disabled={ocupado} onClick={() => pasar("agendado", "Trabajo agendado. Avisale al cliente por WhatsApp.", { precio: importe, fecha })} className={btn}>
              Agendar trabajo
            </button>
            <button type="button" disabled={ocupado} onClick={() => pasar("presupuestado", "Precio actualizado.", { precio: importe })} className={secundario}>
              Solo cambiar el precio
            </button>
          </>
        )}
        {p.etapa === "agendado" && (
          <>
            <p className="text-sm text-suave">Agendado para el <strong className="text-texto">{fechaCorta(p.fecha)}</strong> · <strong className="text-texto">{pesos(p.total)}</strong></p>
            <button type="button" disabled={ocupado} onClick={() => pasar("terminado", "Trabajo terminado.")} className={btn}>
              Marcar como terminado
            </button>
            {campoPrecio}
            {campoFecha}
            <button type="button" disabled={ocupado} onClick={() => pasar("agendado", "Cambios guardados.", { precio: importe, fecha })} className={secundario}>
              Cambiar día o precio
            </button>
          </>
        )}
        {p.etapa === "terminado" && (
          <>
            <p className="text-sm text-suave">Trabajo terminado · <strong className="text-texto">{pesos(p.total)}</strong></p>
            <button type="button" disabled={ocupado} onClick={() => pasar("agendado", "Volvió a trabajo agendado.", { precio: p.total, fecha: p.fecha })} className={secundario}>
              Me equivoqué: volver a agendado
            </button>
          </>
        )}
        {p.etapa === "no_se_hizo" && (
          <button type="button" disabled={ocupado} onClick={() => pasar("para_llamar", "La consulta volvió a «Para llamar».")} className={secundario}>
            Retomar la consulta
          </button>
        )}

        {abierta && !cerrando && (
          <button type="button" onClick={() => setCerrando(true)} className="w-full py-2 text-sm font-semibold text-error">No se hizo…</button>
        )}
        {abierta && cerrando && (
          <div className="space-y-2">
            <label htmlFor="motivo" className="block text-sm font-semibold">¿Por qué no se hizo? (opcional)</label>
            <textarea id="motivo" rows={2} value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Ej.: le pareció caro, lo deja para más adelante"
              className="w-full rounded-lg border border-borde px-3 py-2 outline-none focus:border-error" />
            <div className="flex gap-2">
              <button type="button" onClick={() => setCerrando(false)} className="flex-1 rounded-xl border border-borde py-2 font-semibold">Cancelar</button>
              <button type="button" disabled={ocupado} onClick={() => pasar("no_se_hizo", "Consulta cerrada.", { motivo })}
                className="flex-1 rounded-xl bg-error py-2 font-semibold text-white disabled:opacity-50">Cerrar consulta</button>
            </div>
          </div>
        )}
        {msg && <p role="status" className={`rounded-lg px-3 py-2 text-sm ${msg.ok ? "bg-emerald-50 text-emerald-900" : "bg-red-50 text-error"}`}>{msg.texto}</p>}
      </section>
    </aside>
  );
}
