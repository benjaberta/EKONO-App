"use client";

import { subirFoto } from "./actions";

// Fotos de las entregas. Van aparte de la cola de entregas: pesan mucho para localStorage y no pueden
// trabar una entrega. La foto se guarda en el celular al sacarla y se manda después de la entrega.

const LISTAS = "ekono:fotos"; // ids de entregas ya marcadas que tienen foto para mandar
const MAX_LADO = 1280;
const VENCE_MS = 7 * 86_400_000;
type Guardada = { foto: Blob; en: number };

/** Achica la foto (un celular saca 3 a 10 MB; así queda en unos 200 KB). */
export async function achicar(archivo: File): Promise<Blob> {
  const url = URL.createObjectURL(archivo);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const k = Math.min(1, MAX_LADO / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement("canvas");
    c.width = Math.round(img.naturalWidth * k);
    c.height = Math.round(img.naturalHeight * k);
    c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
    for (const calidad of [0.72, 0.5, 0.3]) {
      const b = await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", calidad));
      if (b && b.size < 850 * 1024) return b;
    }
    throw new Error("La foto pesa demasiado");
  } finally {
    URL.revokeObjectURL(url);
  }
}

function abrir(): Promise<IDBDatabase> {
  return new Promise((ok, mal) => {
    const r = indexedDB.open("ekono-chofer", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("fotos");
    r.onsuccess = () => ok(r.result);
    r.onerror = () => mal(r.error);
  });
}

async function usar<T>(modo: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await abrir();
  try {
    return await new Promise<T>((ok, mal) => {
      const t = db.transaction("fotos", modo);
      const r = f(t.objectStore("fotos"));
      t.oncomplete = () => ok(r.result);
      t.onerror = t.onabort = () => mal(t.error);
    });
  } finally {
    db.close();
  }
}

export const guardarFoto = (id: string, foto: Blob) => usar("readwrite", (s) => s.put({ foto, en: Date.now() } satisfies Guardada, id));
export const borrarFoto = (id: string) => usar("readwrite", (s) => s.delete(id));

function listas(): string[] {
  try {
    const x = JSON.parse(localStorage.getItem(LISTAS) ?? "[]");
    return Array.isArray(x) ? x : [];
  } catch {
    return [];
  }
}
const anotar = (ids: string[]) => {
  try {
    localStorage.setItem(LISTAS, JSON.stringify(ids));
  } catch {}
};

/** La entrega quedó marcada: su foto ya se puede mandar. */
export const fotoLista = (id: string) => anotar([...new Set([...listas(), id])]);

let subiendo = false;

/** Manda las fotos que falten. Sin señal queda para el próximo intento. */
export async function enviarFotos() {
  if (subiendo || !listas().length) return;
  subiendo = true;
  try {
    for (const id of listas()) {
      const g = await usar<Guardada | undefined>("readonly", (s) => s.get(id));
      if (g && Date.now() - g.en < VENCE_MS) {
        const datos = new FormData();
        datos.set("foto", g.foto, "foto.jpg");
        const r = await subirFoto(id, datos);
        if (!r.ok && "esperar" in r) continue;
      }
      await borrarFoto(id);
      anotar(listas().filter((x) => x !== id));
    }
  } catch {
    // Sin conexión.
  } finally {
    subiendo = false;
  }
}
