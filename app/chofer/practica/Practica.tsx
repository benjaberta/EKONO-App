"use client";

import { useState } from "react";
import Paradas, { type ParadaChofer } from "../Paradas";

const base = {
  estado: "entrega_confirmada",
  localidad: "San Francisco",
  indicaciones: null,
  latitud: null,
  longitud: null,
  whatsapp: "",
  horario: "todo",
  cobrado: null,
  problema: null,
  orden: null,
};

const EJEMPLOS: ParadaChofer[] = [
  {
    ...base,
    id: "practica-1",
    codigo: "EK-EJEMPLO1",
    tipo: "nuevo",
    direccion: "Bv. 25 de Mayo 1200",
    indicaciones: "Portón verde, tocar timbre",
    ubicacionVolquete: "calle",
    nombre: "Cliente de ejemplo",
    formaPago: "efectivo",
    total: 85000,
    horario: "manana",
    items: [{ servicio: "volquete", descripcion: "Volquete", cantidad: 1 }],
  },
  {
    ...base,
    id: "practica-2",
    codigo: "EK-EJEMPLO2",
    tipo: "nuevo",
    direccion: "Iturraspe 2050",
    ubicacionVolquete: "terreno",
    nombre: "Empresa de ejemplo",
    formaPago: "cuenta_corriente",
    total: 170000,
    items: [{ servicio: "volquete", descripcion: "Volquete", cantidad: 2 }],
  },
  {
    ...base,
    id: "practica-3",
    codigo: "EK-EJEMPLO3",
    tipo: "retiro",
    enObra: ["064"],
    direccion: "Córdoba 55",
    ubicacionVolquete: "calle",
    nombre: "Cliente de ejemplo",
    formaPago: "efectivo",
    total: 0,
    items: [{ servicio: "volquete", descripcion: "Volquete", cantidad: 1 }],
  },
];

export default function Practica() {
  const [paradas, setParadas] = useState(EJEMPLOS);
  const [vuelta, setVuelta] = useState(0);
  const cambiar = (id: string, c: Partial<ParadaChofer>) => setParadas((ps) => ps.map((p) => (p.id === id ? { ...p, ...c } : p)));

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border-2 border-sky-300 bg-sky-50 p-4 text-sky-950">
        <h1 className="font-display text-xl font-extrabold uppercase">Modo práctica</h1>
        <p className="mt-1">Tocá todo tranquilo: las paradas son inventadas, no se guarda nada y no se le avisa a nadie.</p>
        <button
          type="button"
          onClick={() => {
            setParadas(EJEMPLOS);
            setVuelta((v) => v + 1);
            window.scrollTo({ top: 0 });
          }}
          className="mt-3 rounded-xl border border-sky-300 bg-white px-4 py-2.5 text-sm font-bold"
        >
          Empezar de nuevo
        </button>
      </div>
      <Paradas
        key={vuelta}
        paradas={paradas}
        soloVer={false}
        fecha="practica"
        base=""
        practica={{
          hacer: (id, cobrado) => cambiar(id, { estado: EJEMPLOS.find((p) => p.id === id)?.tipo === "retiro" ? "retirado" : "entregado", cobrado, problema: null }),
          problema: (id, motivo) => cambiar(id, { problema: `Vos: ${motivo}` }),
        }}
      />
    </div>
  );
}
