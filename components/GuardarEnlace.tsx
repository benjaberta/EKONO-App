"use client";

import { useState } from "react";

/** Guarda el enlace del pedido: en el celular abre "Compartir" (WhatsApp, notas…); si no se puede, lo copia. */
export default function GuardarEnlace({ codigo, texto }: { codigo: string; texto: string }) {
  const [copiado, setCopiado] = useState(false);
  const guardar = async () => {
    const url = `${window.location.origin}/pedido/${codigo}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: "Mi pedido de EKONO", text: "Mi pedido de EKONO", url });
        return;
      } catch (e) {
        if (e instanceof Error && e.name === "AbortError") return; // cerró el menú
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopiado(true);
    } catch {
      window.prompt("Copiá el enlace de tu pedido:", url);
    }
  };
  return (
    <div className="mt-3 w-full rounded-xl bg-aviso p-4">
      <p className="text-balance text-[0.95rem]">{texto}</p>
      <button type="button" onClick={guardar} className="mt-2 font-semibold text-verde underline">
        <span aria-live="polite">{copiado ? "Enlace copiado ✓" : "Guardar el enlace"}</span>
      </button>
    </div>
  );
}
