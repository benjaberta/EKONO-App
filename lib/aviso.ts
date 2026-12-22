import "server-only";
import { EMPRESA } from "@/lib/empresa";
import { urlBase } from "@/lib/url";

/**
 * Aviso por email a EKONO cuando entra un pedido nuevo.
 * Usa la API de Resend (https://resend.com). Variables:
 *   RESEND_API_KEY   clave de Resend (obligatoria; sin ella no se manda nada)
 *   AVISO_EMAIL_PARA destinatario (por defecto, el mail de EKONO)
 *   AVISO_EMAIL_DE   remitente (por defecto, el de prueba de Resend)
 *   NEXT_PUBLIC_SITE_URL  dirección pública de la app, para el enlace al panel
 */

export type DatosAviso = {
  id: string;
  codigo: string;
  servicio: string; // "Volquete + Baño químico", para el asunto
  lineas: { titulo: string; detalle: string }[];
  cliente: string;
  empresa: boolean;
  cuit?: string;
  direccion: string;
  indicaciones?: string;
  mapa?: string; // enlace a Google Maps con el punto que marcó el cliente
  fecha: string; // ya formateada
  horario: string;
  recibe: string;
  whatsapp: string;
  pago: string;
  suelo?: boolean; // solo movimiento de suelo: es una consulta para llamar, con su propio formato
  tipo?: string; // "Recambio" o "Retiro"; si falta, es un pedido nuevo
  origen?: string; // código del pedido original del recambio o retiro
  finde?: string; // volquete que pasaría el fin de semana: dónde eligió dejarlo el cliente
  fueraDeSF?: string; // localidad, si el pedido es fuera de San Francisco (hay que analizar el traslado)
};

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** WhatsApp del cliente → enlace wa.me (celular argentino: 549 + número). */
function waCliente(n: string) {
  let d = n.replace(/\D/g, "").replace(/^0/, "");
  if (d.startsWith("54")) return d;
  if (d.length === 12 && d.slice(4, 6) === "15") d = d.slice(0, 4) + d.slice(6);
  return "549" + d;
}

/** HTML del mail, con el mismo estilo de la hoja de presupuesto. */
export function armarEmail(d: DatosAviso) {
  const panel = `${urlBase()}/panel/${d.id}`;
  const color = d.suelo ? "#8a5a2b" : "#14934b"; // movimiento de suelo: en color tierra, para distinguirlo
  const fondo = d.suelo ? "#f7f0e8" : "#eff6ef";
  const titulo = d.suelo ? "🚜 Consulta de movimiento de suelo" : (d.tipo ?? "Nuevo pedido");
  const fila = (t: string, v: string) =>
    `<tr><td style="padding:8px 0;color:#5d6f63;font-size:14px;width:120px;vertical-align:top">${esc(t)}</td><td style="padding:8px 0;color:#1b3a29;font-size:15px">${v}</td></tr>`;

  const html = `<!doctype html><html><body style="margin:0;background:#f5f8f5;font-family:Arial,Helvetica,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f5f8f5;padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:12px;overflow:hidden">
  <tr><td style="background:${fondo};padding:20px 28px;border-bottom:3px solid ${color}">
    <span style="font-size:28px;font-weight:900;color:${color};letter-spacing:1px">EKONO</span>
    <span style="float:right;font-size:13px;color:#1b3a29;font-weight:bold;padding-top:10px">${esc(titulo)}</span>
  </td></tr>
  <tr><td style="padding:24px 28px 8px">
    <div style="font-size:26px;font-weight:900;color:#1b3a29">${esc(d.codigo)}</div>
    <div style="color:#5d6f63;font-size:14px;margin-top:4px">${d.suelo ? "Para llamar y coordinar" : "Pendiente de aprobación"}${d.origen ? ` · del pedido ${esc(d.origen)}` : ""}</div>
  </td></tr>
  ${d.finde ? `<tr><td style="padding:12px 28px 0">
    <div style="background:#fff4d6;border-left:4px solid #d97706;padding:12px 16px;color:#78350f;font-size:15px">
      <strong>⚠️ Volquete en la calle que el cliente puede tener el fin de semana (ordenanza).</strong><br>Dónde dejarlo: ${esc(d.finde)}. Coordinar con el cliente.
    </div>
  </td></tr>` : ""}
  ${d.fueraDeSF ? `<tr><td style="padding:12px 28px 0">
    <div style="background:#fff4d6;border-left:4px solid #d97706;padding:12px 16px;color:#78350f;font-size:15px">
      <strong>⚠️ Fuera de San Francisco: ${esc(d.fueraDeSF)}.</strong><br>Analizar si se llega y el costo del traslado, y avisarle al cliente por WhatsApp antes de aprobar.
    </div>
  </td></tr>` : ""}
  <tr><td style="padding:12px 28px">
    <div style="background:${fondo};border-left:4px solid ${color};padding:12px 16px">
      <div style="font-size:11px;font-weight:bold;color:${color};letter-spacing:1px">CLIENTE</div>
      <div style="font-size:16px;font-weight:bold;color:#1b3a29;margin-top:2px">${esc(d.cliente)}${d.cuit ? ` <span style="font-weight:normal;color:#5d6f63">· CUIT ${esc(d.cuit)}</span>` : ""}</div>
      <div style="font-size:13px;color:#5d6f63">${d.empresa ? "Empresa / cliente industrial" : "Particular"}</div>
    </div>
  </td></tr>
  <tr><td style="padding:8px 28px">
    <div style="font-size:12px;font-weight:bold;color:${color};letter-spacing:1px;border-bottom:1px solid #d5e2d6;padding-bottom:6px">${d.suelo ? "TRABAJO" : "DETALLE DEL PEDIDO"}</div>
    <div style="border:1px solid #d5e2d6;border-radius:8px;padding:4px 16px;margin-top:10px">
      ${d.lineas.map((l, i) => `<div style="padding:10px 0;${i ? "border-top:1px solid #d5e2d6" : ""}">
        <div style="font-size:16px;font-weight:bold;color:#1b3a29">${esc(l.titulo)}</div>
        ${l.detalle ? `<div style="font-size:14px;color:#5d6f63">${esc(l.detalle)}</div>` : ""}
      </div>`).join("")}
    </div>
  </td></tr>
  <tr><td style="padding:8px 28px">
    <div style="font-size:12px;font-weight:bold;color:${color};letter-spacing:1px;border-bottom:1px solid #d5e2d6;padding-bottom:6px">${d.suelo ? "LUGAR Y CONTACTO" : "ENTREGA Y PAGO"}</div>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
      ${d.suelo ? "" : fila("Fecha", `${esc(d.fecha)} · ${esc(d.horario)}`)}
      ${fila("Dirección", esc(d.direccion))}
      ${d.indicaciones ? fila("Indicaciones", esc(d.indicaciones)) : ""}
      ${d.mapa ? fila("Ubicación", `<a href="${esc(d.mapa)}" style="color:${color}">Ver punto en el mapa</a>`) : ""}
      ${fila(d.suelo ? "Contacto" : "Recibe", esc(d.recibe))}
      ${fila("WhatsApp", `<a href="https://wa.me/${waCliente(d.whatsapp)}" style="color:${color}">${esc(d.whatsapp)}</a>`)}
      ${d.suelo ? "" : fila("Pago", esc(d.pago))}
    </table>
  </td></tr>
  <tr><td style="padding:20px 28px 28px" align="center">
    <a href="${esc(panel)}" style="display:inline-block;background:${color};color:#ffffff;text-decoration:none;font-weight:bold;padding:14px 28px;border-radius:10px;letter-spacing:1px">ABRIR EN EL PANEL</a>
  </td></tr>
  <tr><td style="padding:14px 28px;border-top:3px solid #b8dc8a;font-size:12px;color:#5d6f63">
    ${esc(EMPRESA.razonSocial)} · ${esc(EMPRESA.direccion)}
    <span style="float:right;color:${color};font-weight:bold">${esc(EMPRESA.lema)}</span>
  </td></tr>
</table></td></tr></table></body></html>`;

  const texto = [
    `${titulo} ${d.codigo} (${d.suelo ? "para llamar y coordinar" : "pendiente de aprobación"})${d.origen ? ` · del pedido ${d.origen}` : ""}`,
    ...(d.finde ? [`⚠️ FIN DE SEMANA (ordenanza): el cliente puede tenerlo el finde. Dónde dejarlo: ${d.finde}. Coordinar con el cliente.`] : []),
    ...(d.fueraDeSF ? [`⚠️ FUERA DE SAN FRANCISCO (${d.fueraDeSF}): analizar el traslado y avisar al cliente antes de aprobar.`] : []),
    `Cliente: ${d.cliente}${d.cuit ? ` · CUIT ${d.cuit}` : ""}`,
    `Pedido:`,
    ...d.lineas.map((l) => `  • ${l.titulo}${l.detalle ? ` — ${l.detalle}` : ""}`),
    ...(d.suelo ? [] : [`Entrega: ${d.fecha} · ${d.horario}`]),
    `Dirección: ${d.direccion}${d.indicaciones ? ` (${d.indicaciones})` : ""}`,
    ...(d.mapa ? [`Ubicación: ${d.mapa}`] : []),
    `${d.suelo ? "Contacto" : "Recibe"}: ${d.recibe} · WhatsApp ${d.whatsapp}`,
    ...(d.suelo ? [] : [`Pago: ${d.pago}`]),
    ``,
    `Abrir en el panel: ${panel}`,
  ].join("\n");

  const asunto = d.suelo
    ? `${d.fueraDeSF ? `⚠️ Fuera de SF (${d.fueraDeSF}) · ` : ""}${titulo} · ${d.cliente} · ${d.codigo}`
    : `${d.finde ? "⚠️ Fin de semana · " : ""}${d.fueraDeSF ? `⚠️ Fuera de SF (${d.fueraDeSF}) · ` : ""}${d.tipo ?? "Nuevo pedido"} ${d.codigo} · ${d.servicio} · ${d.fecha}`;
  return { asunto, html, texto };
}

/** Manda un mail a EKONO por Resend. Nunca lanza error: si falla, queda en el log. */
async function enviarMail(asunto: string, html: string, texto: string, ref: string): Promise<boolean> {
  const clave = process.env.RESEND_API_KEY;
  if (!clave) {
    console.warn("aviso: falta RESEND_API_KEY, no se envió el email", ref);
    return false;
  }
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${clave}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: process.env.AVISO_EMAIL_DE || "EKONO Pedidos <onboarding@resend.dev>",
        to: (process.env.AVISO_EMAIL_PARA || EMPRESA.email).split(",").map((s) => s.trim()),
        subject: asunto,
        html,
        text: texto,
      }),
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) {
      console.error("aviso: Resend respondió", res.status, (await res.text()).slice(0, 300));
      return false;
    }
    return true;
  } catch (e) {
    console.error("aviso: no se pudo enviar el email", e instanceof Error ? e.message : e);
    return false;
  }
}

/** Aviso de pedido nuevo. Si falla, el pedido sigue guardado. */
export async function avisarPedidoNuevo(d: DatosAviso): Promise<boolean> {
  const { asunto, html, texto } = armarEmail(d);
  return enviarMail(asunto, html, texto, d.codigo);
}

/** Aviso de que el cliente subió el comprobante de transferencia. */
export async function avisarComprobante(d: { id: string; codigo: string; cliente: string; total: string }): Promise<boolean> {
  const panel = `${urlBase()}/panel/${d.id}`;
  const html = `<!doctype html><html><body style="margin:0;background:#f5f8f5;font-family:Arial,Helvetica,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f5f8f5;padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:12px;overflow:hidden">
  <tr><td style="background:#eff6ef;padding:20px 28px;border-bottom:3px solid #14934b">
    <span style="font-size:28px;font-weight:900;color:#14934b;letter-spacing:1px">EKONO</span>
    <span style="float:right;font-size:13px;color:#1b3a29;font-weight:bold;padding-top:10px">Comprobante recibido</span>
  </td></tr>
  <tr><td style="padding:24px 28px 8px">
    <div style="font-size:26px;font-weight:900;color:#1b3a29">${esc(d.codigo)}</div>
    <div style="color:#5d6f63;font-size:15px;margin-top:6px">${esc(d.cliente)} subió el comprobante de transferencia por ${esc(d.total)}.</div>
    <div style="color:#5d6f63;font-size:15px;margin-top:6px">Revisá que el pago haya entrado y confirmá la entrega desde el panel.</div>
  </td></tr>
  <tr><td style="padding:20px 28px 28px" align="center">
    <a href="${esc(panel)}" style="display:inline-block;background:#14934b;color:#ffffff;text-decoration:none;font-weight:bold;padding:14px 28px;border-radius:10px;letter-spacing:1px">VER COMPROBANTE</a>
  </td></tr>
</table></td></tr></table></body></html>`;
  const texto = `${d.cliente} subió el comprobante de transferencia del pedido ${d.codigo} (${d.total}).\nRevisá que el pago haya entrado y confirmá la entrega: ${panel}`;
  return enviarMail(`Comprobante de pago · ${d.codigo} · ${d.total}`, html, texto, d.codigo);
}

/** Respuesta del cliente a la fecha que le propuso EKONO. */
export async function avisarRespuestaPropuesta(d: { id: string; codigo: string; cliente: string; aceptada: boolean; fecha: string }): Promise<boolean> {
  const panel = `${urlBase()}/panel/${d.id}`;
  const titulo = d.aceptada ? "Aceptó la nueva fecha" : "Pidió otra fecha";
  const detalle = d.aceptada
    ? `${d.cliente} aceptó la fecha que le propusieron: ${d.fecha}. Ya quedó como fecha de entrega; falta aprobar el pedido.`
    : `${d.cliente} no puede el ${d.fecha} y pidió otra fecha. Escribile por WhatsApp para coordinar.`;
  const html = `<!doctype html><html><body style="margin:0;background:#f5f8f5;font-family:Arial,Helvetica,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f5f8f5;padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:12px;overflow:hidden">
  <tr><td style="background:#eff6ef;padding:20px 28px;border-bottom:3px solid #14934b">
    <span style="font-size:28px;font-weight:900;color:#14934b;letter-spacing:1px">EKONO</span>
    <span style="float:right;font-size:13px;color:#1b3a29;font-weight:bold;padding-top:10px">${esc(titulo)}</span>
  </td></tr>
  <tr><td style="padding:24px 28px 8px">
    <div style="font-size:26px;font-weight:900;color:#1b3a29">${esc(d.codigo)}</div>
    <div style="color:#5d6f63;font-size:15px;margin-top:6px">${esc(detalle)}</div>
  </td></tr>
  <tr><td style="padding:20px 28px 28px" align="center">
    <a href="${esc(panel)}" style="display:inline-block;background:#14934b;color:#ffffff;text-decoration:none;font-weight:bold;padding:14px 28px;border-radius:10px;letter-spacing:1px">ABRIR EN EL PANEL</a>
  </td></tr>
</table></td></tr></table></body></html>`;
  return enviarMail(`${d.aceptada ? "✓" : "↺"} ${titulo} · ${d.codigo} · ${d.cliente}`, html, `${detalle}\n${panel}`, d.codigo);
}
