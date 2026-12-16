"use client";

/** Imprimir o guardar como PDF (lo ofrece el navegador). */
export default function Imprimir() {
  return (
    <button type="button" onClick={() => window.print()} className="w-full rounded-xl border border-borde bg-white px-4 py-3 font-semibold print:hidden">
      Imprimir o guardar en PDF
    </button>
  );
}
