"use client";

import { useRef, useState } from "react";
import { NOMBRE_ITEM } from "@/lib/panel";
import { SIN_CLIENTE, tituloOrden, type DatosOrden } from "@/lib/orden";
import type { ParadaChofer } from "./Paradas";
import Foto from "./Foto";

/**
 * La orden de entrega en el celular del chofer: quien recibe ve qué se le entrega, firma con el
 * dedo y pone su nombre. Si el cliente no está, se entrega igual. En los dos casos el mismo toque
 * marca la entrega y abre WhatsApp con la orden para el cliente (el chofer solo toca Enviar).
 */
export default function FirmaOrden({
  p,
  verbo,
  numeros,
  conNumeros,
  pendiente,
  whatsapp,
  practica,
  onConfirmar,
  onVolver,
}: {
  p: ParadaChofer;
  verbo: string;
  /** Campos para el número pintado de cada volquete, y si ya están todos. */
  numeros: React.ReactNode;
  conNumeros: boolean;
  pendiente: boolean;
  /** Enlace de WhatsApp al cliente con la orden. */
  whatsapp: (firmado: boolean) => string;
  /** En práctica no se abre WhatsApp. */
  practica: boolean;
  onConfirmar: (orden: DatosOrden, conFoto: boolean) => void;
  onVolver: () => void;
}) {
  const lienzo = useRef<HTMLCanvasElement>(null);
  const dibujando = useRef(false);
  const [firmado, setFirmado] = useState(false);
  const [recibio, setRecibio] = useState("");
  const [conFoto, setConFoto] = useState(false);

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
  const listoParaFirmar = !pendiente && conNumeros && firmado && recibio.trim().length >= 2;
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

      {numeros}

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
        placeholder="Nombre de quien recibe"
        maxLength={80}
        autoComplete="off"
        className="w-full rounded-lg border border-borde bg-white px-3 py-3"
        aria-label="Nombre de quien recibe"
      />
      <Foto id={p.id} practica={practica} onCambio={setConFoto} />
      {/* Un solo toque: marca la entrega y abre WhatsApp con la orden para el cliente. */}
      {listoParaFirmar ? (
        <a href={whatsapp(true)} target="_blank" rel="noreferrer" onClick={(e) => {
          if (practica) e.preventDefault();
          onConfirmar({ recibio: recibio.trim(), firma: imagenFirma() }, conFoto);
        }} className={`${confirmar} block text-center`}>
          ✓ {verbo} y mandar orden
        </a>
      ) : (
        <button type="button" disabled className={confirmar}>
          ✓ {verbo} y mandar orden
        </button>
      )}
      {!conNumeros && <p className="text-center text-sm font-semibold text-amber-800">Falta el número del volquete</p>}
      <a
        href={whatsapp(false)}
        target="_blank"
        rel="noreferrer"
        onClick={(e) => {
          if (pendiente || practica || !conNumeros) e.preventDefault();
          if (pendiente || !conNumeros) return;
          onConfirmar({ sinFirma: SIN_CLIENTE }, conFoto);
        }}
        aria-disabled={!conNumeros}
        className={`block w-full rounded-xl border-2 border-verde bg-white px-4 py-3 text-center font-bold text-verde ${conNumeros ? "" : "opacity-50"}`}
      >
        El cliente no está · {verbo.toLowerCase()} y mandarle la orden
      </a>
      <button type="button" onClick={onVolver} className="w-full text-sm font-semibold text-suave">
        Volver
      </button>
    </div>
  );
}
