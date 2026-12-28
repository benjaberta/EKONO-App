"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Campo, inputCls, InputFecha, Opciones } from "@/components/Formulario";
import { type SolicitudRecambio, TIPOS_SEGUIMIENTO, type TipoSeguimiento, validarRecambio } from "@/lib/recambio";
import { pesos } from "@/lib/panel";
import { pedirRecambio } from "../recambio";

/** Botones "Recambio" / "Retiro" en la página de un pedido con volquetes entregados. */
export default function PedirRecambio({ codigo, volquetes, precio }: { codigo: string; volquetes: number; precio: number | null }) {
  const router = useRouter();
  const [s, setS] = useState<SolicitudRecambio>({ tipo: "retiro", cantidad: volquetes, loAntesPosible: true, fecha: "", comentario: "" });
  const [abierto, setAbierto] = useState(false);
  const [error, setError] = useState("");
  const [enviando, startTransition] = useTransition();
  const set = <K extends keyof SolicitudRecambio>(k: K, v: SolicitudRecambio[K]) => setS((x) => ({ ...x, [k]: v }));

  const empezar = (tipo: TipoSeguimiento) => {
    set("tipo", tipo);
    setError("");
    setAbierto(true);
  };

  const enviar = () => {
    const e = validarRecambio(s, volquetes, "");
    if (e) return setError(e);
    setError("");
    startTransition(async () => {
      const r = await pedirRecambio(codigo, s);
      if (r.ok) router.push(`/pedido/${r.codigo}`);
      else setError(r.error);
    });
  };

  const titulo = "font-display text-xs font-extrabold uppercase tracking-widest text-verde";
  const btn = "rounded-xl py-3.5 text-center font-display font-extrabold uppercase tracking-wide transition disabled:opacity-50";

  if (!abierto) {
    return (
      <section id="retiro" className="space-y-3 rounded-xl border-2 border-verde bg-white p-4">
        <h2 className={titulo}>¿Ya está lleno?</h2>
        <p className="text-[0.95rem] text-texto/80">Avisanos y lo pasamos a buscar.</p>
        <div className="grid grid-cols-2 gap-2">
          <button type="button" onClick={() => empezar("retiro")} className={`${btn} bg-verde text-white`}>
            Retiro
            <span className="block font-sans text-sm font-semibold normal-case tracking-normal">Sin cargo</span>
          </button>
          <button type="button" onClick={() => empezar("recambio")} className={`${btn} border-2 border-verde text-verde`}>
            Recambio
            <span className="block font-sans text-sm font-semibold normal-case tracking-normal">Te dejamos uno vacío</span>
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="space-y-5 rounded-xl border-2 border-verde bg-white p-4">
      <h2 className={titulo}>Pedir retiro o recambio</h2>

      <Opciones<TipoSeguimiento> nombre="Qué necesitás" valor={s.tipo} opciones={TIPOS_SEGUIMIENTO} onChange={(v) => set("tipo", v)} />

      {volquetes > 1 && (
        <div>
          <p className="mb-2 font-semibold">¿Cuántos volquetes?</p>
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Cuántos volquetes">
            {Array.from({ length: volquetes }, (_, i) => i + 1).map((n) => (
              <button key={n} type="button" role="radio" aria-checked={s.cantidad === n} onClick={() => set("cantidad", n)}
                className={`h-12 min-w-12 rounded-xl border px-4 text-lg font-semibold ${s.cantidad === n ? "border-verde bg-sel ring-1 ring-verde" : "border-borde bg-white"}`}>
                {n === volquetes ? `${n} (todos)` : n}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="space-y-3">
        <p className="font-semibold">¿Cuándo?</p>
        <Opciones<"ya" | "fecha"> nombre="Cuándo" compacto valor={s.loAntesPosible ? "ya" : "fecha"}
          opciones={[{ id: "ya", titulo: "Lo antes posible" }, { id: "fecha", titulo: "Elegir una fecha" }]}
          onChange={(v) => set("loAntesPosible", v === "ya")} />
        {!s.loAntesPosible && (
          <Campo id="fecha" etiqueta="Día">
            <InputFecha value={s.fecha} onChange={(v) => set("fecha", v)} invalido={error === "Elegí el día."} />
          </Campo>
        )}
      </div>

      <Campo id="comentario" etiqueta="Comentario (opcional)">
        <textarea id="comentario" rows={2} maxLength={500} value={s.comentario} onChange={(e) => set("comentario", e.target.value)}
          placeholder={s.tipo === "recambio" ? "Ej.: ahora va con ramas" : "Ej.: está en el fondo del terreno"} className={inputCls()} />
      </Campo>

      <div className="flex items-center justify-between gap-3 rounded-xl bg-aviso px-4 py-3">
        <span className="font-bold">Precio</span>
        <span className="text-right font-display font-extrabold text-verde">
          {s.tipo === "retiro" ? "Sin cargo" : precio != null ? pesos(precio * s.cantidad) : "Lo confirma EKONO"}
        </span>
      </div>

      {error && <p role="alert" className="text-sm text-error">{error}</p>}

      <div className="grid grid-cols-[auto_1fr] gap-2">
        <button type="button" onClick={() => setAbierto(false)} className="rounded-xl border border-borde px-4 font-semibold">Cancelar</button>
        <button type="button" disabled={enviando} onClick={enviar} className={`${btn} bg-verde text-white`}>
          {enviando ? "Enviando…" : `Pedir ${s.tipo}`}
        </button>
      </div>
      <p className="text-sm text-suave">EKONO te confirma por WhatsApp.</p>
    </section>
  );
}
