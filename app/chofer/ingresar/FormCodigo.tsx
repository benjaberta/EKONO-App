"use client";

import { use, useActionState } from "react";
import { ingresarConCodigo } from "../actions";

export default function FormCodigo({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = use(searchParams);
  const [estado, enviar, pendiente] = useActionState(ingresarConCodigo, { error: sp.error ? "Ese acceso ya no sirve. Pedile uno nuevo a la oficina." : "" });
  return (
    <form action={enviar} className="mt-5 space-y-3">
      <label htmlFor="codigo" className="block text-sm font-semibold">Código de acceso</label>
      <input
        id="codigo"
        name="codigo"
        autoComplete="off"
        autoCapitalize="characters"
        placeholder="ABCD-EFGH-JKLM"
        className="w-full rounded-lg border border-borde px-3 py-3 text-center font-mono text-lg tracking-widest uppercase"
      />
      {estado.error && <p role="alert" className="text-sm font-semibold text-red-700">{estado.error}</p>}
      <button disabled={pendiente} className="w-full rounded-xl bg-verde px-4 py-3 font-display font-extrabold uppercase tracking-wide text-white disabled:opacity-50">
        Entrar
      </button>
    </form>
  );
}
