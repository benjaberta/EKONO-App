/** Dirección pública de la app (para enlaces en mails y mensajes de WhatsApp). */
export function urlBase() {
  const propia = process.env.NEXT_PUBLIC_SITE_URL;
  if (propia) return propia.replace(/\/$/, "");
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL; // la completa Vercel sola
  if (vercel) return `https://${vercel}`;
  return "http://localhost:3000";
}

/** Página donde el cliente sigue su pedido y sube el comprobante. */
export const urlPedidoCliente = (codigo: string) => `${urlBase()}/pedido/${codigo}`;

/** Códigos que genera la app: EK- y 6 letras/números sin 0/O ni 1/I. */
export const CODIGO_VALIDO = /^EK-[A-HJ-NP-Z2-9]{6}$/;
