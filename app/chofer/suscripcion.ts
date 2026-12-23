"use client";

/** El permiso de avisos de este celular, si ya lo dio. */
export async function suscripcionActual() {
  if (!("serviceWorker" in navigator) || !("PushManager" in window)) return null;
  const reg = await navigator.serviceWorker.getRegistration("/");
  return (await reg?.pushManager.getSubscription()) ?? null;
}
