"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ITEMS_TARIFA, MESES, nombrePeriodo } from "@/lib/cuenta";
import { fechaCorta, pesos, waCliente } from "@/lib/panel";
import {
  activarEmpresa,
  armarResumen,
  borrarPago,
  guardarEmpresa,
  guardarTarifas,
  nuevoAccesoEmpresa,
  registrarPago,
  type DatosEmpresa,
} from "./actions";

const input = "w-full rounded-lg border border-borde px-3 py-2 outline-none focus:border-verde";
const btn = "rounded-xl bg-verde px-4 py-2.5 font-bold text-white disabled:opacity-50";
const Error = ({ e }: { e: string }) => (e ? <p role="alert" className="text-sm font-semibold text-red-700">{e}</p> : null);

/** Alta o edición de una empresa. */
export function FormEmpresa({ id, inicial, onListo }: { id?: string; inicial?: DatosEmpresa; onListo?: () => void }) {
  const router = useRouter();
  const [d, setD] = useState<DatosEmpresa>(inicial ?? { razonSocial: "", cuit: "", whatsapp: "", email: "", cuentaCorriente: true, observaciones: "" });
  const [error, setError] = useState("");
  const [pendiente, empezar] = useTransition();
  const set = <K extends keyof DatosEmpresa>(k: K, v: DatosEmpresa[K]) => setD((x) => ({ ...x, [k]: v }));
  return (
    <form
      className="grid gap-3 sm:grid-cols-2"
      onSubmit={(e) => {
        e.preventDefault();
        empezar(async () => {
          setError("");
          const r = await guardarEmpresa(id ?? null, d);
          if (!r.ok) return setError(r.error);
          if (!id) router.push(`/panel/empresas/${r.id}`);
          else router.refresh();
          onListo?.();
        });
      }}
    >
      <label className="text-sm font-semibold sm:col-span-2">
        Razón social o nombre
        <input className={input} value={d.razonSocial} onChange={(e) => set("razonSocial", e.target.value)} placeholder="Constructora Ríos S.A." />
      </label>
      <label className="text-sm font-semibold">
        CUIT
        <input className={input} inputMode="numeric" value={d.cuit} onChange={(e) => set("cuit", e.target.value)} placeholder="30-12345678-9" />
      </label>
      <label className="text-sm font-semibold">
        WhatsApp
        <input className={input} inputMode="tel" value={d.whatsapp} onChange={(e) => set("whatsapp", e.target.value)} placeholder="3564 15-123456" />
      </label>
      <label className="text-sm font-semibold">
        Email (opcional)
        <input className={input} type="email" value={d.email} onChange={(e) => set("email", e.target.value)} />
      </label>
      <label className="flex items-center gap-2 self-end text-sm font-semibold">
        <input type="checkbox" checked={d.cuentaCorriente} onChange={(e) => set("cuentaCorriente", e.target.checked)} className="h-5 w-5 accent-verde" />
        Cuenta corriente (resumen mensual)
      </label>
      <label className="text-sm font-semibold sm:col-span-2">
        Observaciones (solo para la oficina)
        <textarea className={input} rows={2} value={d.observaciones} onChange={(e) => set("observaciones", e.target.value)} />
      </label>
      <div className="flex items-center gap-3 sm:col-span-2">
        <button disabled={pendiente} className={btn}>{id ? "Guardar" : "Cargar empresa"}</button>
        {onListo && <button type="button" onClick={onListo} className="text-sm font-semibold text-suave">Cancelar</button>}
      </div>
      <div className="sm:col-span-2"><Error e={error} /></div>
    </form>
  );
}

export function NuevaEmpresa() {
  const [abierto, setAbierto] = useState(false);
  if (!abierto)
    return (
      <button type="button" onClick={() => setAbierto(true)} className="rounded-xl bg-verde px-4 py-2.5 font-display text-sm font-extrabold uppercase tracking-wide text-white">
        + Nueva empresa
      </button>
    );
  return (
    <div className="w-full rounded-2xl border border-borde bg-white p-4">
      <FormEmpresa onListo={() => setAbierto(false)} />
    </div>
  );
}

export function EditarEmpresa({ id, inicial, activa }: { id: string; inicial: DatosEmpresa; activa: boolean }) {
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const [pendiente, empezar] = useTransition();
  if (abierto) return <FormEmpresa id={id} inicial={inicial} onListo={() => setAbierto(false)} />;
  return (
    <div className="flex flex-wrap gap-4 text-sm font-semibold">
      <button type="button" onClick={() => setAbierto(true)} className="text-verde">Editar datos</button>
      <button
        type="button"
        disabled={pendiente}
        onClick={() => {
          if (activa && !confirm("La empresa deja de poder entrar a su portal. ¿Seguro?")) return;
          empezar(async () => {
            await activarEmpresa(id, !activa);
            router.refresh();
          });
        }}
        className="text-suave"
      >
        {activa ? "Dar de baja" : "Volver a activar"}
      </button>
    </div>
  );
}

/** Tarifas propias de la empresa (+ IVA). */
export function Tarifas({ empresaId, actuales }: { empresaId: string; actuales: Record<string, number> }) {
  const router = useRouter();
  const inicial = Object.fromEntries(ITEMS_TARIFA.map((t) => [t.item, actuales[t.item] ? String(actuales[t.item]) : ""]));
  const [p, setP] = useState<Record<string, string>>(inicial);
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");
  const [pendiente, empezar] = useTransition();
  const cambio = ITEMS_TARIFA.some((t) => p[t.item] !== inicial[t.item]);
  return (
    <form
      className="space-y-2"
      onSubmit={(e) => {
        e.preventDefault();
        empezar(async () => {
          setError("");
          setMsg("");
          const r = await guardarTarifas(empresaId, p);
          if (!r.ok) return setError(r.error);
          setMsg("Tarifas guardadas.");
          router.refresh();
        });
      }}
    >
      {ITEMS_TARIFA.map((t) => (
        <label key={t.item} className="flex items-center justify-between gap-3 text-sm">
          <span>{t.titulo}</span>
          <span className="flex items-center gap-1">
            $
            <input
              inputMode="numeric"
              value={p[t.item]}
              onChange={(e) => setP((x) => ({ ...x, [t.item]: e.target.value.replace(/\D/g, "") }))}
              placeholder="—"
              className="w-32 rounded-lg border border-borde px-3 py-1.5 text-right"
            />
          </span>
        </label>
      ))}
      <p className="text-xs text-suave">Precios + IVA. Se sugieren solos al aprobar sus pedidos y al armar el resumen.</p>
      {cambio && <button disabled={pendiente} className={btn}>Guardar tarifas</button>}
      {msg && !cambio && <p className="text-sm text-verde">{msg}</p>}
      <Error e={error} />
    </form>
  );
}

/** Acceso al portal: genera un enlace personal y lo manda por WhatsApp. */
export function AccesoPortal({ id, nombre, whatsapp, desde }: { id: string; nombre: string; whatsapp: string | null; desde: string | null }) {
  const [nuevo, setNuevo] = useState<{ url: string; codigo: string } | null>(null);
  const [error, setError] = useState("");
  const [pendiente, empezar] = useTransition();
  const generar = () => {
    if (desde && !confirm(`El acceso que tiene ${nombre} ahora va a dejar de funcionar. ¿Seguro?`)) return;
    empezar(async () => {
      setError("");
      const r = await nuevoAccesoEmpresa(id);
      if (r.ok) setNuevo({ url: r.url, codigo: r.codigo });
      else setError(r.error);
    });
  };
  const mensaje = nuevo
    ? `¡Hola! Este es el acceso de *${nombre}* a su cuenta en EKONO. Ahí van a ver sus resúmenes de cuenta, sus pedidos y lo que tienen en obra:\n\n${nuevo.url}\n\nSi les pide código: ${nuevo.codigo}\nEs un acceso personal de la empresa: no lo compartan.`
    : "";
  return (
    <div className="space-y-2 text-sm">
      {nuevo ? (
        <>
          <p>
            Acceso nuevo listo. Código: <strong className="font-mono tracking-wider">{nuevo.codigo}</strong>
          </p>
          {whatsapp ? (
            <a href={`https://wa.me/${waCliente(whatsapp)}?text=${encodeURIComponent(mensaje)}`} target="_blank" rel="noreferrer" className={`${btn} inline-block`}>
              Mandárselo por WhatsApp
            </a>
          ) : (
            <p className="text-suave">Cargale un WhatsApp a la empresa para mandárselo, o copiá el enlace: {nuevo.url}</p>
          )}
        </>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-suave">{desde ? <>Acceso enviado el {fechaCorta(desde)}</> : "Todavía sin acceso al portal"}</span>
          <button type="button" disabled={pendiente} onClick={generar} className="font-semibold text-verde">
            {desde ? "Nuevo acceso" : "Mandar acceso"}
          </button>
        </div>
      )}
      <Error e={error} />
    </div>
  );
}

/** Elegir el mes y armar el borrador del resumen. */
export function ArmarResumen({ empresaId, mesActual, existentes }: { empresaId: string; mesActual: string; existentes: string[] }) {
  const router = useRouter();
  const opciones = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(Date.UTC(Number(mesActual.slice(0, 4)), Number(mesActual.slice(5, 7)) - 1 - i, 1));
    return d.toISOString().slice(0, 7);
  });
  const [periodo, setPeriodo] = useState(opciones[0]);
  const [error, setError] = useState("");
  const [pendiente, empezar] = useTransition();
  const ya = existentes.includes(periodo);
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <select value={periodo} onChange={(e) => setPeriodo(e.target.value)} className="rounded-lg border border-borde bg-white px-3 py-2.5 capitalize" aria-label="Mes del resumen">
          {opciones.map((o) => (
            <option key={o} value={o}>{nombrePeriodo(o)}</option>
          ))}
        </select>
        {ya ? (
          <button type="button" onClick={() => router.push(`/panel/empresas/${empresaId}/resumen/${periodo}`)} className={btn}>Abrir resumen</button>
        ) : (
          <button
            type="button"
            disabled={pendiente}
            onClick={() =>
              empezar(async () => {
                setError("");
                const r = await armarResumen(empresaId, periodo);
                if (!r.ok) return setError(r.error);
                router.push(`/panel/empresas/${empresaId}/resumen/${periodo}`);
              })
            }
            className={btn}
          >
            {pendiente ? "Armando…" : `Armar resumen de ${MESES[Number(periodo.slice(5, 7)) - 1]}`}
          </button>
        )}
      </div>
      <Error e={error} />
    </div>
  );
}

export type PagoFila = { id: string; fecha: string; monto: number; medio: string; nota: string | null };
const MEDIOS = [
  { id: "efectivo", titulo: "Efectivo" },
  { id: "transferencia", titulo: "Transferencia" },
  { id: "cheque", titulo: "Cheque" },
  { id: "otro", titulo: "Otro" },
];

export function Pagos({ empresaId, pagos, hoy }: { empresaId: string; pagos: PagoFila[]; hoy: string }) {
  const router = useRouter();
  const [p, setP] = useState({ fecha: hoy, monto: "", medio: "transferencia", nota: "" });
  const [error, setError] = useState("");
  const [pendiente, empezar] = useTransition();
  return (
    <div className="space-y-3">
      <form
        className="grid grid-cols-2 gap-2 sm:grid-cols-[auto_1fr_auto_1fr_auto]"
        onSubmit={(e) => {
          e.preventDefault();
          empezar(async () => {
            setError("");
            const r = await registrarPago(empresaId, p);
            if (!r.ok) return setError(r.error);
            setP({ fecha: hoy, monto: "", medio: p.medio, nota: "" });
            router.refresh();
          });
        }}
      >
        <input type="date" value={p.fecha} max={hoy} onChange={(e) => setP({ ...p, fecha: e.target.value })} className={input} aria-label="Fecha del pago" />
        <input inputMode="numeric" value={p.monto} onChange={(e) => setP({ ...p, monto: e.target.value.replace(/[^\d]/g, "") })} placeholder="Monto $" className={input} aria-label="Monto" />
        <select value={p.medio} onChange={(e) => setP({ ...p, medio: e.target.value })} className={input} aria-label="Cómo pagó">
          {MEDIOS.map((m) => <option key={m.id} value={m.id}>{m.titulo}</option>)}
        </select>
        <input value={p.nota} onChange={(e) => setP({ ...p, nota: e.target.value })} placeholder="Nota (opcional)" className={input} aria-label="Nota" />
        <button disabled={pendiente || !p.monto} className={`${btn} col-span-2 sm:col-span-1`}>Anotar pago</button>
      </form>
      <Error e={error} />
      {pagos.length > 0 && (
        <ul className="divide-y divide-borde rounded-xl border border-borde">
          {pagos.map((x) => (
            <li key={x.id} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
              <span>
                {fechaCorta(x.fecha)} · {MEDIOS.find((m) => m.id === x.medio)?.titulo}
                {x.nota && <span className="text-suave"> · {x.nota}</span>}
              </span>
              <span className="flex items-center gap-3">
                <strong>{pesos(x.monto)}</strong>
                <button
                  type="button"
                  aria-label="Borrar pago"
                  onClick={() => {
                    if (!confirm(`¿Borrar el pago de ${pesos(x.monto)}?`)) return;
                    empezar(async () => {
                      await borrarPago(x.id);
                      router.refresh();
                    });
                  }}
                  className="text-suave hover:text-red-700"
                >
                  ✕
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
