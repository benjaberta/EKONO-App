"use client";

import { useEffect, useRef, useState } from "react";
import { achicar, borrarFoto, guardarFoto } from "./fotos";

/** Foto opcional de cómo quedó el volquete. Se guarda en el celular y se manda sola con la entrega. */
export default function Foto({ id, practica, onCambio }: { id: string; practica: boolean; onCambio: (hay: boolean) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [vista, setVista] = useState("");
  const [error, setError] = useState("");
  const [cargando, setCargando] = useState(false);

  useEffect(() => () => void (vista && URL.revokeObjectURL(vista)), [vista]);

  const elegir = async (archivo: File) => {
    setError("");
    setCargando(true);
    try {
      const foto = await achicar(archivo);
      if (!practica) await guardarFoto(id, foto);
      setVista(URL.createObjectURL(foto));
      onCambio(true);
    } catch {
      setError("No se pudo usar la foto. Podés seguir sin ella.");
    } finally {
      setCargando(false);
      if (input.current) input.current.value = "";
    }
  };
  const quitar = () => {
    setVista("");
    onCambio(false);
    if (!practica) void borrarFoto(id).catch(() => {});
  };

  return (
    <div>
      <input ref={input} type="file" accept="image/*" capture="environment" className="sr-only" tabIndex={-1} aria-label="Foto del volquete" onChange={(e) => e.target.files?.[0] && void elegir(e.target.files[0])} />
      {vista ? (
        <div className="flex items-center gap-3 rounded-xl border border-borde bg-white p-2">
          {/* eslint-disable-next-line @next/next/no-img-element -- vista previa local */}
          <img src={vista} alt="Foto de la entrega" className="h-16 w-16 rounded-lg object-cover" />
          <span className="flex-1 text-sm font-bold">✓ Foto lista</span>
          <button type="button" onClick={quitar} className="px-2 py-2 text-sm font-semibold text-suave">Quitar</button>
        </div>
      ) : (
        <button type="button" disabled={cargando} onClick={() => input.current?.click()} className="w-full rounded-xl border border-borde bg-white px-4 py-3 text-sm font-bold disabled:opacity-50">
          {cargando ? "Preparando…" : "📷 Sacar foto (opcional)"}
        </button>
      )}
      {error && <p role="alert" className="mt-1 text-sm font-semibold text-red-700">{error}</p>}
    </div>
  );
}
