"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { volquetesParaRetirar } from "@/app/pedido/enObra";

// Pedidos con volquete hechos desde este celular: el código y la dirección, para ofrecer el retiro.
const CLAVE = "ekono:volquetes";
type Guardado = { codigo: string; calle: string };

function leer(): Guardado[] {
  try {
    const crudo = JSON.parse(localStorage.getItem(CLAVE) ?? "[]");
    return Array.isArray(crudo) ? crudo.filter((x) => x && typeof x.codigo === "string" && typeof x.calle === "string").slice(0, 6) : [];
  } catch {
    return [];
  }
}

export function guardarVolquete(codigo: string, calle: string) {
  try {
    localStorage.setItem(CLAVE, JSON.stringify([{ codigo, calle: calle.trim() }, ...leer().filter((x) => x.codigo !== codigo)].slice(0, 6)));
  } catch {
    // Sin almacenamiento (modo privado): no pasa nada.
  }
}

/** En la portada: si hay un volquete en obra, el acceso directo a pedir el retiro. */
export default function VolqueteLleno() {
  const [lista, setLista] = useState<Guardado[]>([]);
  useEffect(() => {
    const guardados = leer();
    if (!guardados.length) return;
    let vigente = true;
    volquetesParaRetirar(guardados.map((g) => g.codigo))
      .then((r) => vigente && setLista(r.map((x) => ({ codigo: x.codigo, calle: guardados.find((g) => g.codigo === x.raiz)?.calle ?? "" }))))
      .catch(() => {}); // sin señal: la portada sigue igual
    return () => {
      vigente = false;
    };
  }, []);
  return lista.map((v) => (
    <Link key={v.codigo} href={`/pedido/${v.codigo}#retiro`} className="flex w-full items-center justify-between gap-3 rounded-2xl bg-verde px-5 py-4 text-left text-white">
      <span>
        <span className="block font-display text-[0.7rem] font-extrabold uppercase tracking-widest text-white/85">¿Ya está lleno?</span>
        <span className="mt-0.5 block text-lg font-semibold">Pedí el retiro del volquete</span>
        <span className="block text-white/85">{v.calle}</span>
      </span>
      <span className="text-2xl" aria-hidden>›</span>
    </Link>
  ));
}
