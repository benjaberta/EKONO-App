// Orden de entrega digital (reemplaza al talonario de papel).

/** 10413 → "0000-00010413", como en el talonario. */
export const numeroOrden = (n: number) => `0000-${String(n).padStart(8, "0")}`;

export const tituloOrden = (tipo: string) => (tipo === "retiro" ? "Orden de retiro" : "Orden de entrega");

export const MOTIVOS_SIN_FIRMA = ["No había nadie", "Lo dejé donde indicó el cliente", "No quiso firmar"];

export type DatosOrden = { recibio: string; firma: string } | { sinFirma: string };

/** El enlace público que se manda al cliente (va con el código del pedido, como el seguimiento). */
export const rutaOrden = (codigo: string) => `/pedido/${codigo}/orden`;
