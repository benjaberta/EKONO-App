"use client";

import { useState } from "react";
import { desactivarAvisos, salirChofer } from "./actions";
import { suscripcionActual } from "./suscripcion";

/** Al salir, este celular deja de recibir los avisos de este chofer. */
async function salir() {
  try {
    const s = await suscripcionActual();
    if (s) {
      await desactivarAvisos(s.endpoint);
      await s.unsubscribe();
    }
  } catch {}
  await salirChofer();
}

/** Pregunta antes de salir: para volver a entrar hace falta el enlace o el código de la oficina. */
export default function Salir() {
  const [seguro, setSeguro] = useState(false);
  if (!seguro)
    return (
      <button type="button" onClick={() => setSeguro(true)} className="shrink-0 py-1 text-sm font-semibold text-suave">
        Salir
      </button>
    );
  return (
    <form action={salir} className="shrink-0 space-y-2 rounded-xl border border-borde bg-white p-3 text-sm">
      <p className="max-w-44 font-semibold">¿Salir? Para volver vas a necesitar tu enlace o código.</p>
      <div className="flex gap-2">
        <button type="button" onClick={() => setSeguro(false)} className="flex-1 rounded-lg bg-verde px-3 py-2 font-bold text-white">No</button>
        <button className="flex-1 rounded-lg border border-borde px-3 py-2 font-semibold">Sí, salir</button>
      </div>
    </form>
  );
}
