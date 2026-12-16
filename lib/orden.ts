// Orden de entrega digital (reemplaza al talonario de papel).

/** 10413 → "0000-00010413", como en el talonario. */
export const numeroOrden = (n: number) => `0000-${String(n).padStart(8, "0")}`;

export const tituloOrden = (tipo: string) => (tipo === "retiro" ? "Orden de retiro" : "Orden de entrega");

/** Lo que queda en la orden cuando el chofer entrega sin nadie que firme. */
export const SIN_CLIENTE = "El cliente no estaba al momento de la entrega";

export type DatosOrden = { recibio: string; firma: string } | { sinFirma: string };

/** El enlace público que se manda al cliente (va con el código del pedido, como el seguimiento). */
export const rutaOrden = (codigo: string) => `/pedido/${codigo}/orden`;

/** Mensaje de WhatsApp para el cliente con el enlace a su orden de entrega. */
export const mensajeOrden = (base: string, codigo: string, detalle: string, direccion: string) =>
  `¡Hola! EKONO entregó tu pedido en ${direccion} (${detalle}). Acá tenés tu orden de entrega: ${base}${rutaOrden(codigo)}`;
