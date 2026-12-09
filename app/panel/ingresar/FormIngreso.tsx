"use client";

import { useActionState } from "react";
import { ingresar } from "../actions";

export default function FormIngreso() {
  const [error, accion, pendiente] = useActionState(ingresar, null);
  const input = "w-full rounded-xl border border-borde px-4 py-3 text-lg outline-none focus:border-verde focus:ring-2 focus:ring-verde/20";
  return (
    <form action={accion} className="mt-6 space-y-4">
      <div>
        <label htmlFor="usuario" className="mb-1 block font-semibold">Usuario</label>
        <input id="usuario" name="usuario" autoComplete="username" required className={input} />
      </div>
      <div>
        <label htmlFor="password" className="mb-1 block font-semibold">Contraseña</label>
        <input id="password" name="password" type="password" autoComplete="current-password" required className={input} />
      </div>
      {error && <p role="alert" className="text-sm text-error">{error}</p>}
      <button disabled={pendiente} className="w-full rounded-xl bg-verde py-3 font-display font-extrabold uppercase tracking-wide text-white disabled:opacity-60">
        {pendiente ? "Ingresando…" : "Ingresar"}
      </button>
    </form>
  );
}
