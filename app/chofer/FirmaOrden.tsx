"use client";

import { useRef, useState } from "react";
import { NOMBRE_ITEM } from "@/lib/panel";
import { MOTIVOS_SIN_FIRMA, tituloOrden, type DatosOrden } from "@/lib/orden";
import type { ParadaChofer } from "./Paradas";

/**
 * La orden de entrega en el celular del chofer: quien recibe ve qué se le entrega, firma con el
 * dedo y pone su nombre. Si no hay nadie, el chofer deja el motivo.
 */
export default function FirmaOrden({
  p,
  verbo,
  pendiente,
  onConfirmar,
  onVolver,
}: {
  p: ParadaChofer;
  verbo: string;
  pendiente: boolean;
  onConfirmar: (orden: DatosOrden) => void;
  onVolver: () => void;
}) {
  const lienzo = useRef<HTMLCanvasElement>(null);
  const dibujando = useRef(false);
  const [firmado, setFirmado] = useState(false);
  const [recibio, setRecibio] = useState("");
  const [sinFirma, setSinFirma] = useState(false);
  const [motivo, setMotivo] = useState("");

  // El lienzo se ajusta a la pantalla (nítido en celulares) la primera vez que se toca.
  const preparar = () => {
    const c = lienzo.current;
    if (!c || c.dataset.listo) return c?.getContext("2d") ?? null;
    const r = c.getBoundingClientRect();
    const escala = Math.min(window.devicePixelRatio || 1, 2);
    c.width = Math.round(r.width * escala);
    c.height = Math.round(r.height * escala);
    c.dataset.listo = "1";
    const ctx = c.getContext("2d");
    if (!ctx) return null;
    ctx.scale(escala, escala);
    ctx.lineWidth = 2.5;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#14213d";
    return ctx;
  };

  const punto = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  const empezar = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const ctx = preparar();
    if (!ctx) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dibujando.current = true;
    const { x, y } = punto(e);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 0.1, y + 0.1);
    ctx.stroke();
  };

  const mover = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dibujando.current) return;
    const ctx = lienzo.current?.getContext("2d");
    if (!ctx) return;
    const { x, y } = punto(e);
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const terminar = () => {
    if (dibujando.current) setFirmado(true);
    dibujando.current = false;
  };

  const borrar = () => {
    const c = lienzo.current;
    c?.getContext("2d")?.clearRect(0, 0, c.width, c.height);
    setFirmado(false);
  };

  /** PNG de la firma sobre fondo blanco (para que se vea bien en cualquier lado). */
  const imagenFirma = () => {
    const c = lienzo.current;
    if (!c) return "";
    const copia = document.createElement("canvas");
    const ancho = Math.min(c.width, 900);
    copia.width = ancho;
    copia.height = Math.round((c.height * ancho) / c.width);
    const ctx = copia.getContext("2d");
    if (!ctx) return "";
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, copia.width, copia.height);
    ctx.drawImage(c, 0, 0, copia.width, copia.height);
    return copia.toDataURL("image/png");
  };

  const que = p.items.map((it) => ({ cantidad: it.cantidad, texto: NOMBRE_ITEM[it.servicio] ?? it.servicio }));
  const confirmar = "w-full rounded-xl bg-verde px-4 py-3.5 font-display font-extrabold uppercase tracking-wide text-white disabled:opacity-50";

  return (
    <div className="mt-3 space-y-3 rounded-xl border border-borde bg-[#f5f8f5] p-3">
      <div className="rounded-lg bg-white p-3 text-sm">
        <p className="font-display text-xs font-extrabold uppercase tracking-widest text-verde">{tituloOrden(p.tipo)}</p>
        <p className="mt-1 font-semibold">{p.nombre}</p>
        <p className="text-suave">{p.direccion}{p.localidad && p.localidad !== "San Francisco" ? `, ${p.localidad}` : ""}</p>
        <ul className="mt-2 border-t border-borde pt-2">
          {que.map((it, i) => (
            <li key={i}>
              <strong>{it.cantidad}</strong> · {it.texto}
            </li>
          ))}
        </ul>
      </div>

      {!sinFirma ? (
        <>
          <div>
            <div className="mb-1 flex items-center justify-between">
              <p className="font-bold">Firma de quien recibe</p>
              {firmado && (
                <button type="button" onClick={borrar} className="text-sm font-semibold text-suave">
                  Borrar
                </button>
              )}
            </div>
            <div className="relative">
              <canvas
                ref={lienzo}
                onPointerDown={empezar}
                onPointerMove={mover}
                onPointerUp={terminar}
                onPointerCancel={terminar}
                aria-label="Recuadro para firmar con el dedo"
                className="block h-40 w-full touch-none rounded-lg border-2 border-dashed border-borde bg-white"
              />
              {!firmado && <span className="pointer-events-none absolute inset-0 flex items-center justify-center text-suave/70">Firmá acá con el dedo</span>}
            </div>
          </div>
          <input
            value={recibio}
            onChange={(e) => setRecibio(e.target.value)}
            placeholder="Aclaración: nombre de quien recibe"
            maxLength={80}
            autoComplete="off"
            className="w-full rounded-lg border border-borde bg-white px-3 py-3"
            aria-label="Aclaración"
          />
          <button
            type="button"
            disabled={pendiente || !firmado || recibio.trim().length < 2}
            onClick={() => onConfirmar({ recibio: recibio.trim(), firma: imagenFirma() })}
            className={confirmar}
          >
            ✓ Confirmar · {verbo}
          </button>
          <div className="flex justify-between text-sm font-semibold">
            <button type="button" onClick={() => setSinFirma(true)} className="text-suave">
              No hay nadie para firmar
            </button>
            <button type="button" onClick={onVolver} className="text-suave">
              Volver
            </button>
          </div>
        </>
      ) : (
        <>
          <p className="font-bold">¿Por qué no se firma?</p>
          <div className="flex flex-wrap gap-2">
            {MOTIVOS_SIN_FIRMA.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMotivo(m)}
                className={`rounded-full border px-3 py-1.5 text-sm font-semibold ${motivo === m ? "border-verde bg-verde text-white" : "border-borde bg-white"}`}
              >
                {m}
              </button>
            ))}
          </div>
          <input
            value={motivo}
            onChange={(e) => setMotivo(e.target.value)}
            placeholder="U otra cosa…"
            maxLength={280}
            className="w-full rounded-lg border border-borde bg-white px-3 py-2.5"
            aria-label="Motivo"
          />
          <button type="button" disabled={pendiente || motivo.trim().length < 3} onClick={() => onConfirmar({ sinFirma: motivo.trim() })} className={confirmar}>
            ✓ {verbo} sin firma
          </button>
          <button type="button" onClick={() => setSinFirma(false)} className="w-full text-sm font-semibold text-suave">
            Volver a la firma
          </button>
        </>
      )}
    </div>
  );
}
