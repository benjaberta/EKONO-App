"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { supabaseNavegador } from "@/lib/supabaseBrowser";
import { confirmarSubida, prepararSubida } from "../actions";

const MAX_BYTES = 10 * 1024 * 1024;

export default function SubirComprobante({ codigo, yaSubido }: { codigo: string; yaSubido: string | null }) {
  const input = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const [estado, setEstado] = useState<{ ok: boolean; texto: string } | null>(
    yaSubido ? { ok: true, texto: "Ya recibimos tu comprobante. EKONO lo revisa y te confirma la entrega." } : null,
  );
  const [subiendo, startTransition] = useTransition();

  const subir = (archivo: File) =>
    startTransition(async () => {
      setEstado(null);
      if (archivo.size > MAX_BYTES) return setEstado({ ok: false, texto: "El archivo pesa más de 10 MB." });
      try {
        const firma = await prepararSubida(codigo, archivo.type, archivo.size);
        if (!firma.ok) return setEstado({ ok: false, texto: firma.error });

        const { error } = await supabaseNavegador()
          .storage.from("comprobantes")
          .uploadToSignedUrl(firma.path, firma.token, archivo, { contentType: archivo.type });
        if (error) return setEstado({ ok: false, texto: "No se pudo subir el archivo. Revisá tu conexión y probá de nuevo." });

        const r = await confirmarSubida(codigo, firma.path);
        if (!r.ok) return setEstado({ ok: false, texto: r.error });
        setEstado({ ok: true, texto: "¡Listo! Recibimos tu comprobante. EKONO lo revisa y te confirma la entrega." });
        router.refresh();
      } catch {
        setEstado({ ok: false, texto: "No se pudo subir el archivo. Probá de nuevo." });
      } finally {
        if (input.current) input.current.value = "";
      }
    });

  return (
    <div className="space-y-2">
      <input
        ref={input}
        id="comprobante"
        type="file"
        accept="image/*,application/pdf"
        className="sr-only"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) subir(f);
        }}
      />
      <button
        type="button"
        disabled={subiendo}
        onClick={() => input.current?.click()}
        className="w-full rounded-xl bg-verde py-4 font-display font-extrabold uppercase tracking-wide text-white disabled:opacity-60"
      >
        {subiendo ? "Subiendo…" : estado?.ok ? "Cambiar comprobante" : "Subir comprobante"}
      </button>
      <p className="text-center text-xs text-suave">Foto, captura de pantalla o PDF · hasta 10 MB</p>
      {estado && (
        <p role={estado.ok ? "status" : "alert"} className={`rounded-lg px-3 py-2 text-sm ${estado.ok ? "bg-emerald-50 text-emerald-900" : "bg-red-50 text-error"}`}>
          {estado.texto}
        </p>
      )}
    </div>
  );
}
