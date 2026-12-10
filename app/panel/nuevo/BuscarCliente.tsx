"use client";

import { useEffect, useState } from "react";
import { inputCls } from "@/components/Formulario";
import { buscarClientes, type ClienteAnterior } from "../actions";

/** Buscador de clientes de pedidos anteriores: al elegir uno se completan sus datos. */
export default function BuscarCliente({ onElegir }: { onElegir: (c: ClienteAnterior) => void }) {
  const [texto, setTexto] = useState("");
  const [res, setRes] = useState<ClienteAnterior[] | null>(null);

  useEffect(() => {
    if (texto.trim().length < 2) return;
    let vigente = true;
    const t = setTimeout(async () => {
      const r = await buscarClientes(texto);
      if (vigente) setRes(r);
    }, 250);
    return () => {
      vigente = false;
      clearTimeout(t);
    };
  }, [texto]);

  const elegir = (c: ClienteAnterior) => {
    onElegir(c);
    setTexto("");
    setRes(null);
  };
  const mostrar = texto.trim().length >= 2 ? res : null;

  return (
    <div className="rounded-xl border-2 border-verde bg-white p-4">
      <label htmlFor="buscar" className="font-semibold">¿Ya es cliente? Buscalo</label>
      <input id="buscar" className={`${inputCls()} mt-2`} placeholder="Nombre, teléfono, CUIT o dirección" autoComplete="off"
        value={texto} onChange={(e) => setTexto(e.target.value)} />
      {mostrar && (
        <ul className="mt-2 divide-y divide-borde overflow-hidden rounded-xl border border-borde">
          {mostrar.length === 0 && <li className="px-4 py-3 text-sm text-suave">No hay pedidos anteriores con eso. Cargalo nuevo abajo.</li>}
          {mostrar.map((c, i) => (
            <li key={i}>
              <button type="button" onClick={() => elegir(c)} className="block w-full px-4 py-3 text-left hover:bg-sel">
                <span className="block font-semibold">
                  {c.tipoCliente === "empresa" ? `${c.razonSocial} · ${c.nombre}` : c.nombre}
                  <span className="font-normal text-suave"> · {c.whatsapp}</span>
                </span>
                <span className="block text-sm text-suave">
                  {c.calle}, {c.esSanFrancisco ? "San Francisco" : c.localidad} · último pedido{" "}
                  {new Date(c.ultimo).toLocaleDateString("es-AR", { day: "numeric", month: "short", year: "numeric" })}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
