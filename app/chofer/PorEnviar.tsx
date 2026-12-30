"use client";

import { useEffect } from "react";
import { enviarFotos } from "./fotos";
import { descartarEnvio, enviarPendientes, reintentarEnvio, usePorEnviar } from "./cola";

const CADA_MS = 15_000;

/** Reintenta las entregas guardadas en el celular y avisa si queda alguna sin mandar. */
export default function PorEnviar({ enHoja }: { enHoja: string[] }) {
  const envios = usePorEnviar();
  const esperando = envios.filter((e) => !e.error).length;
  // Las rechazadas que siguen pendientes en la hoja se ven en su tarjeta; acá, las demás (de otro día o ya marcadas por la oficina).
  const rechazadas = envios.filter((e) => e.error && !enHoja.includes(e.id));

  useEffect(() => {
    const tic = () => void enviarPendientes().then(enviarFotos);
    const alVolver = () => document.visibilityState === "visible" && tic();
    tic();
    const id = setInterval(tic, CADA_MS);
    window.addEventListener("online", tic);
    document.addEventListener("visibilitychange", alVolver);
    return () => {
      clearInterval(id);
      window.removeEventListener("online", tic);
      document.removeEventListener("visibilitychange", alVolver);
    };
  }, []);

  if (!esperando && !rechazadas.length) return null;
  return (
    <div className="space-y-2">
      {esperando > 0 && (
        <div role="status" className="rounded-2xl border-2 border-sky-300 bg-sky-50 p-4 text-sky-950">
          <p className="font-bold">📡 {esperando === 1 ? "1 entrega guardada en el celular" : `${esperando} entregas guardadas en el celular`}</p>
          <p className="text-sm">Se {esperando === 1 ? "manda sola" : "mandan solas"} a la oficina cuando haya señal. Podés seguir trabajando.</p>
        </div>
      )}
      {rechazadas.map((e) => (
        <div key={e.id} role="alert" className="rounded-2xl border-2 border-red-300 bg-red-50 p-4 text-sm text-red-800">
          <p className="font-bold">La entrega de {e.direccion ?? e.codigo} no se pudo guardar</p>
          <p>{e.error} Avisale a la oficina.</p>
          <div className="mt-2 flex gap-4 font-bold">
            <button type="button" onClick={() => reintentarEnvio(e.id)}>Reintentar</button>
            <button type="button" onClick={() => descartarEnvio(e.id)} className="text-suave">Ya avisé, sacar</button>
          </div>
        </div>
      ))}
    </div>
  );
}
