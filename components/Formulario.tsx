"use client";

// Piezas de formulario compartidas por el pedido nuevo y el pedido de recambio/retiro.

import { useEffect, useRef } from "react";
import { IconoCalendario } from "@/components/Iconos";

/** Fecha de hoy en Argentina, formato yyyy-mm-dd. */
export const hoyAR = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires" }).format(new Date());

export const fechaLarga = (iso: string) => {
  if (!iso) return "";
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("es-AR", { weekday: "long", day: "numeric", month: "long" });
};

export const inputCls = (error?: string) =>
  `w-full rounded-xl border bg-white px-4 py-4 text-lg outline-none transition placeholder:text-suave/70 focus:border-verde focus:ring-2 focus:ring-verde/20 ${
    error ? "border-error" : "border-borde"
  }`;

export function Opciones<T extends string>({
  nombre, valor, opciones, onChange, error, compacto = false,
}: {
  nombre: string;
  valor: T | null;
  opciones: { id: T; titulo: string; desc?: string }[];
  onChange: (v: T) => void;
  error?: string;
  compacto?: boolean; // botones chicos en dos columnas, para listas de opciones cortas
}) {
  return (
    <div>
      <div role="radiogroup" aria-label={nombre} className={compacto ? "grid grid-cols-2 gap-2" : "space-y-3"}>
        {opciones.map((o) => {
          const activo = valor === o.id;
          return (
            <button
              key={o.id}
              type="button"
              role="radio"
              aria-checked={activo}
              onClick={() => onChange(o.id)}
              className={`block w-full border text-left transition ${compacto ? "rounded-xl px-3 py-3" : "rounded-2xl px-5 py-4"} ${
                activo ? "border-verde bg-sel ring-1 ring-verde" : "border-borde bg-white hover:border-verde/40"
              }`}
            >
              <span className={`block font-semibold ${compacto ? "text-[0.95rem] leading-snug" : "text-lg"}`}>{o.titulo}</span>
              {o.desc && <span className="mt-1 block text-[0.95rem] text-suave">{o.desc}</span>}
            </button>
          );
        })}
      </div>
      {error && <p role="alert" className="mt-2 text-sm text-error">{error}</p>}
    </div>
  );
}

export function Campo({ id, etiqueta, error, children }: { id: string; etiqueta: string; error?: string; children: React.ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="mb-2 block font-semibold">{etiqueta}</label>
      {children}
      {error && <p role="alert" className="mt-2 text-sm text-error">{error}</p>}
    </div>
  );
}

export function InputFecha({ value, onChange, invalido }: { value: string; onChange: (v: string) => void; invalido: boolean }) {
  const ref = useRef<HTMLInputElement>(null);
  // La fecha mínima se calcula en el navegador (no durante el prerender).
  useEffect(() => {
    if (ref.current) ref.current.min = hoyAR();
  }, []);
  // El calendario nativo de iPhone se sale de la pantalla y muestra la fecha en inglés.
  // Por eso el campo real queda invisible encima de una caja propia: al tocarla se abre
  // el calendario del celular, y la fecha elegida se muestra en castellano.
  const texto = value ? fechaLarga(value) : "";
  return (
    <div className="relative">
      <input
        ref={ref}
        id="fecha"
        type="date"
        value={value}
        aria-invalid={invalido}
        onChange={(e) => onChange(e.target.value)}
        onClick={() => {
          try {
            ref.current?.showPicker?.();
          } catch {
            // Algunos navegadores no lo permiten: igual abren el calendario al tocar.
          }
        }}
        className="peer absolute inset-0 z-10 h-full w-full cursor-pointer opacity-0"
      />
      <div
        aria-hidden
        className={`${inputCls(invalido ? "x" : undefined)} flex items-center justify-between gap-3 peer-focus:border-verde peer-focus:ring-2 peer-focus:ring-verde/20`}
      >
        <span className={texto ? "first-letter:uppercase" : "text-suave/70"}>{texto || "Elegí el día"}</span>
        <IconoCalendario className="h-5 w-5 shrink-0 text-verde" />
      </div>
    </div>
  );
}
