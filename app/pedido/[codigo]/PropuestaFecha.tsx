"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { responderPropuesta } from "../actions";

/** EKONO no tenía lugar el día pedido y propone otro: el cliente lo acepta con un toque o pide otra fecha. */
export default function PropuestaFecha({ codigo, texto, whatsapp }: { codigo: string; texto: string; whatsapp: string | null }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [enviando, startTransition] = useTransition();

  const responder = (r: "aceptada" | "otra") =>
    startTransition(async () => {
      setError(null);
      const res = await responderPropuesta(codigo, r);
      if (!res.ok) setError(res.error);
      router.refresh();
    });

  return (
    <section className="space-y-3 rounded-xl border-2 border-verde bg-white p-4">
      <p className="font-display text-xs font-extrabold uppercase tracking-widest text-verde">Nueva fecha</p>
      <p className="text-[0.95rem]">Para el día que pediste no tenemos lugar. Te lo podemos llevar el:</p>
      <p className="rounded-lg bg-aviso px-3 py-2 text-lg font-bold first-letter:uppercase">{texto}</p>
      <button
        type="button"
        disabled={enviando}
        onClick={() => responder("aceptada")}
        className="w-full rounded-xl bg-verde py-3.5 font-display font-extrabold uppercase tracking-wide text-white disabled:opacity-50"
      >
        {enviando ? "Guardando…" : "Me sirve"}
      </button>
      {whatsapp ? (
        <a
          href={whatsapp}
          target="_blank"
          rel="noreferrer"
          onClick={() => responder("otra")}
          className="block w-full rounded-xl border border-borde py-3 text-center font-semibold"
        >
          Necesito otra fecha
        </a>
      ) : (
        <button type="button" disabled={enviando} onClick={() => responder("otra")} className="w-full rounded-xl border border-borde py-3 font-semibold">
          Necesito otra fecha
        </button>
      )}
      {error && <p role="alert" className="text-sm text-error">{error}</p>}
    </section>
  );
}
