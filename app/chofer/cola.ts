"use client";

import { useSyncExternalStore } from "react";
import type { DatosOrden } from "@/lib/orden";
import type { NumerosVolquete } from "@/lib/volquetes";
import { marcarHecha } from "./actions";
import { enviarFotos } from "./fotos";

// Entregas hechas que todavía no llegaron a la oficina. Se guardan en el celular (con la firma) antes
// de mandarlas: si no hay señal, o el celular cierra la app al abrir WhatsApp, no se pierde nada y
// se reintenta solo. El servidor acepta la misma entrega dos veces sin duplicarla.

export type Envio = {
  id: string;
  codigo: string;
  direccion?: string; // falta en lo que quedó guardado con una versión anterior
  cobrado: number | null;
  orden: DatosOrden | null;
  volquetes?: NumerosVolquete; // falta en lo que quedó guardado con una versión anterior
  hechoEn: string; // momento real de la entrega, aunque se envíe después
  error?: string; // la oficina la rechazó: hay que mirarla
};

const CLAVE = "ekono:por-enviar";
const oyentes = new Set<() => void>();
let memoria = "[]"; // por si el celular no deja guardar (modo privado)

function leer() {
  try {
    return localStorage.getItem(CLAVE) ?? memoria;
  } catch {
    return memoria;
  }
}

function lista(crudo = leer()): Envio[] {
  try {
    const x = JSON.parse(crudo);
    return Array.isArray(x) ? x : [];
  } catch {
    return [];
  }
}

function guardar(envios: Envio[]) {
  memoria = JSON.stringify(envios);
  try {
    localStorage.setItem(CLAVE, memoria);
  } catch {
    // Queda en memoria mientras la app siga abierta.
    try {
      localStorage.removeItem(CLAVE);
    } catch {}
  }
  oyentes.forEach((o) => o());
}

function suscribir(avisar: () => void) {
  oyentes.add(avisar);
  window.addEventListener("storage", avisar);
  return () => {
    oyentes.delete(avisar);
    window.removeEventListener("storage", avisar);
  };
}

export function usePorEnviar(): Envio[] {
  return lista(useSyncExternalStore(suscribir, leer, () => "[]"));
}

export function agregarEnvio(e: Envio) {
  guardar([...lista().filter((x) => x.id !== e.id), e]);
  void enviarPendientes().then(enviarFotos);
}

export const descartarEnvio = (id: string) => guardar(lista().filter((x) => x.id !== id));

export function reintentarEnvio(id: string) {
  guardar(lista().map((x) => (x.id === id ? { ...x, error: undefined } : x)));
  void enviarPendientes();
}

let enviando = false;

/** Manda lo que falte, de a una. Sin señal, corta y queda para el próximo intento. */
export async function enviarPendientes() {
  if (enviando) return;
  enviando = true;
  try {
    for (;;) {
      const e = lista().find((x) => !x.error);
      if (!e) return;
      const r = await marcarHecha(e.id, e.cobrado, e.orden, e.hechoEn, e.volquetes);
      if (r?.ok) descartarEnvio(e.id);
      else guardar(lista().map((x) => (x.id === e.id ? { ...x, error: r?.error ?? "No se pudo guardar." } : x)));
    }
  } catch {
    // Sin conexión: se reintenta al volver la señal.
  } finally {
    enviando = false;
  }
}

/** ¿Se llega al servidor? Sin esto, refrescar sin señal cambia la hoja por la página de error del navegador. */
export async function haySenal() {
  if (!navigator.onLine) return false;
  try {
    await fetch("/chofer/manifest.webmanifest", { method: "HEAD", cache: "no-store", signal: AbortSignal.timeout(5000) });
    return true;
  } catch {
    return false;
  }
}
