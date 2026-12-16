"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";

// Entregas que la oficina sumó a la hoja de hoy después de que el chofer la abrió.
// Lo que ya vio queda guardado en el celular (por día): al abrir la hoja por primera vez
// en el día, todo lo que hay cuenta como visto; lo que aparece después, como NUEVA.

const PREFIJO = "ekono:vistas:";
const clave = (fecha: string) => `${PREFIJO}${fecha}`;
const oyentes = new Set<() => void>();

function suscribir(avisar: () => void) {
  oyentes.add(avisar);
  window.addEventListener("storage", avisar);
  return () => {
    oyentes.delete(avisar);
    window.removeEventListener("storage", avisar);
  };
}

function leer(fecha: string) {
  try {
    return localStorage.getItem(clave(fecha));
  } catch {
    return null;
  }
}

function guardar(fecha: string, ids: string[]) {
  try {
    // Solo se guarda el día de hoy: se borran los días anteriores.
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const k = localStorage.key(i);
      if (k?.startsWith(PREFIJO) && k !== clave(fecha)) localStorage.removeItem(k);
    }
    localStorage.setItem(clave(fecha), JSON.stringify(ids));
  } catch {
    // Sin almacenamiento (modo privado): no se marcan nuevas.
  }
  oyentes.forEach((o) => o());
}

/** Pitido corto y vibración (en Android; el iPhone no deja vibrar desde una página). */
function alertar() {
  try {
    navigator.vibrate?.([200, 100, 200]);
  } catch {}
  try {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    void ctx.resume();
    [0, 0.25].forEach((t) => {
      const osc = ctx.createOscillator();
      const vol = ctx.createGain();
      osc.frequency.value = 880;
      vol.gain.setValueAtTime(0.25, ctx.currentTime + t);
      vol.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + t + 0.18);
      osc.connect(vol).connect(ctx.destination);
      osc.start(ctx.currentTime + t);
      osc.stop(ctx.currentTime + t + 0.2);
    });
    setTimeout(() => void ctx.close(), 1000);
  } catch {}
}

/** Ids de las entregas nuevas (sin ver) y cómo marcarlas como vistas. */
export function useEntregasNuevas(ids: string[], fecha: string, activo: boolean) {
  const crudo = useSyncExternalStore(suscribir, () => leer(fecha), () => "ssr");
  const listaIds = ids.join(",");

  // Primera vez que abre la hoja en el día: lo que hay ya cuenta como visto.
  useEffect(() => {
    if (activo && crudo === null) guardar(fecha, listaIds ? listaIds.split(",") : []);
  }, [activo, crudo, fecha, listaIds]);

  let vistas: string[] | null = null;
  if (crudo && crudo !== "ssr") {
    try {
      vistas = JSON.parse(crudo) as string[];
    } catch {
      vistas = [];
    }
  }
  const nuevas = activo && vistas ? ids.filter((id) => !vistas.includes(id)) : [];
  const cuantas = nuevas.length;

  // Aviso (pitido y vibración) cuando aparece una nueva mientras la app está abierta.
  const antes = useRef(0);
  useEffect(() => {
    if (cuantas > antes.current) alertar();
    antes.current = cuantas;
    const base = document.title.replace(/^\(\d+\) /, "");
    document.title = cuantas ? `(${cuantas}) ${base}` : base;
  }, [cuantas]);

  const marcarVistas = () => guardar(fecha, [...new Set([...(vistas ?? []), ...ids])]);
  return { nuevas, marcarVistas };
}
