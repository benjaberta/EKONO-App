"use client";

// Piezas de formulario compartidas por el pedido nuevo y el pedido de recambio/retiro.

import { feriado, feriadosDelMes } from "@/lib/feriados";
import { useState } from "react";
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
  `w-full rounded-xl border bg-white px-4 py-4 text-lg outline-none transition placeholder:text-suave/70 focus:ring-2 ${
    error ? "border-error focus:ring-error/20" : "border-borde focus:border-verde focus:ring-verde/20"
  }`;

/** Aviso rojo arriba del campo que falta o está mal. `irAlQueFalta` lo busca por data-falta. */
export function Falta({ children }: { children?: string }) {
  if (!children) return null;
  return (
    <p role="alert" data-falta className="mb-2 flex items-start gap-1.5 text-[0.95rem] font-semibold text-error">
      <span aria-hidden>⚠</span> {children}
    </p>
  );
}

/** Lleva la pantalla al primer campo que falta y, si se escribe, deja el cursor ahí. */
export function irAlQueFalta() {
  // Después de que React dibuje los avisos.
  setTimeout(() => {
    const campo = document.querySelector("[data-falta]")?.parentElement;
    if (!campo) return;
    const quieto = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    campo.querySelector<HTMLElement>("input, textarea")?.focus({ preventScroll: true });
    // Un campo corto queda al centro; una lista larga, desde su aviso.
    const destino = campo.offsetHeight > window.innerHeight / 2 ? campo.querySelector("[data-falta]")! : campo;
    destino.scrollIntoView({ block: "center", behavior: quieto ? "auto" : "smooth" });
  }, 0);
}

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
      <Falta>{error}</Falta>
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
                activo ? "border-verde bg-sel ring-1 ring-verde" : `${error ? "border-error/50" : "border-borde"} bg-white hover:border-verde/40`
              }`}
            >
              <span className={`block font-semibold ${compacto ? "text-[0.95rem] leading-snug" : "text-lg"}`}>{o.titulo}</span>
              {o.desc && <span className="mt-1 block text-[0.95rem] text-suave">{o.desc}</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function Campo({ id, etiqueta, error, children }: { id: string; etiqueta: string; error?: string; children: React.ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="mb-2 block font-semibold">{etiqueta}</label>
      <Falta>{error}</Falta>
      {children}
    </div>
  );
}

const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const DIAS = ["L", "M", "M", "J", "V", "S", "D"];
const MESES_ADELANTE = 6;

/** Suma meses a "yyyy-mm". */
function otroMes(ym: string, n: number) {
  const [y, m] = ym.split("-").map(Number);
  const d = new Date(y, m - 1 + n, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

/**
 * Elegir el día de entrega con un calendario propio: los domingos, los feriados (salvo
 * `conFeriados`, en el panel: EKONO puede acordar trabajar ese día) y los días pasados no
 * se pueden tocar, y los sábados avisan que es solo por la mañana. Así nadie llega al final
 * del pedido con un día que no sirve.
 */
export function InputFecha({ value, onChange, invalido, conFeriados = false, desdeManana = false }: { value: string; onChange: (v: string) => void; invalido: boolean; conFeriados?: boolean; desdeManana?: boolean }) {
  const [abierto, setAbierto] = useState(false);
  const [hoy, setHoy] = useState("");
  const [mes, setMes] = useState("");
  const texto = value ? fechaLarga(value) : "";

  // "Hoy" se calcula al abrir (en el navegador), no durante el prerender.
  const alternar = () => {
    const h = hoyAR();
    setHoy(h);
    setMes((value || h).slice(0, 7));
    setAbierto((a) => !a);
  };

  const celdas: (string | null)[] = [];
  if (abierto && mes) {
    const [y, m] = mes.split("-").map(Number);
    const primero = (new Date(y, m - 1, 1).getDay() + 6) % 7; // lunes = 0
    const dias = new Date(y, m, 0).getDate();
    for (let i = 0; i < primero; i++) celdas.push(null);
    for (let d = 1; d <= dias; d++) celdas.push(`${mes}-${String(d).padStart(2, "0")}`);
  }
  const mesHoy = hoy.slice(0, 7);
  const [anio, nroMes] = mes ? mes.split("-").map(Number) : [0, 1];

  return (
    <div>
      <button
        type="button"
        id="fecha"
        onClick={alternar}
        aria-expanded={abierto}
        className={`${inputCls(invalido ? "x" : undefined)} flex items-center justify-between gap-3 text-left`}
      >
        <span className={texto ? "first-letter:uppercase" : "text-suave/70"}>{texto || "Elegí el día"}</span>
        <IconoCalendario className="h-5 w-5 shrink-0 text-verde" />
      </button>
      {abierto && (
        <div className="mt-2 rounded-xl border border-borde bg-white p-3 shadow-sm" role="group" aria-label="Calendario de entregas">
          <div className="mb-2 flex items-center justify-between">
            <button type="button" onClick={() => setMes(otroMes(mes, -1))} disabled={mes <= mesHoy}
              className="rounded-lg px-3 py-1.5 text-lg font-bold text-verde disabled:opacity-25" aria-label="Mes anterior">‹</button>
            <span className="font-semibold">{MESES[nroMes - 1].replace(/^./, (c) => c.toUpperCase())} {anio}</span>
            <button type="button" onClick={() => setMes(otroMes(mes, 1))} disabled={mes >= otroMes(mesHoy, MESES_ADELANTE)}
              className="rounded-lg px-3 py-1.5 text-lg font-bold text-verde disabled:opacity-25" aria-label="Mes siguiente">›</button>
          </div>
          <div className="grid grid-cols-7 gap-1 text-center">
            {DIAS.map((d, i) => (
              <span key={i} className={`py-1 text-xs font-semibold ${i === 6 ? "text-suave/50" : "text-suave"}`}>{d}</span>
            ))}
            {celdas.map((iso, i) => {
              if (!iso) return <span key={i} />;
              const dow = i % 7; // 0 = lunes … 6 = domingo
              const domingo = dow === 6;
              const fer = feriado(iso);
              const bloqueado = iso < hoy || (desdeManana && iso === hoy) || domingo || (!!fer && !conFeriados);
              const elegido = iso === value;
              return (
                <button
                  key={iso}
                  type="button"
                  disabled={bloqueado}
                  onClick={() => {
                    onChange(iso);
                    setAbierto(false);
                  }}
                  aria-label={`${fechaLarga(iso)}${fer ? ` (feriado: ${fer})` : ""}${domingo || (fer && !conFeriados) ? " (sin entregas)" : dow === 5 ? " (solo por la mañana)" : ""}`}
                  aria-pressed={elegido}
                  className={`relative rounded-lg py-2 text-[0.95rem] ${
                    elegido
                      ? "bg-verde font-bold text-white"
                      : bloqueado
                        ? `text-suave/40 ${domingo || fer ? "line-through" : ""}`
                        : `font-semibold hover:bg-sel ${fer ? "text-amber-700" : ""}`
                  }`}
                >
                  {Number(iso.slice(8))}
                  {dow === 5 && !bloqueado && <span className={`absolute inset-x-0 bottom-0.5 text-[0.55rem] leading-none ${elegido ? "text-white" : "text-verde"}`}>mañana</span>}
                </button>
              );
            })}
          </div>
          {feriadosDelMes(mes).length > 0 && <p className="mt-2 text-xs font-semibold text-amber-800">Feriado: {feriadosDelMes(mes).join(" · ")}</p>}
          <p className="mt-2 text-xs text-suave">Los domingos{conFeriados ? "" : " y feriados"} no hay entregas. Los sábados, solo por la mañana.</p>
        </div>
      )}
    </div>
  );
}
