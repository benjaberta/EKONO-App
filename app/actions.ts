"use server";

import { type Pedido, validarPaso, soloDigitos, avisoFinde, lugarFindeAvisar, nombreLugarFinde, necesitaDetalle, nombreServicios, nombreHorario, nombrePago, lineasPedido } from "@/lib/pedido";
import { avisarPedidoNuevo } from "@/lib/aviso";
import { hoyArgentina, insertarPedido } from "@/lib/guardarPedido";
import { type ControlEnvio, demasiadoRapido, esProgramaAutomatico, huellaConexion, limitePorHora } from "@/lib/antispam";
import { codigoPublico } from "@/lib/codigo";

export type ResultadoPedido = { ok: true; codigo: string } | { ok: false; error: string };

const PASOS = ["servicio", "detalle", "direccion", "fecha", "pago"];
const ERROR_GENERICO = "No pudimos guardar el pedido. Probá de nuevo o escribinos por WhatsApp.";

export async function crearPedido(entrada: Pedido, control?: ControlEnvio): Promise<ResultadoPedido> {
  // Campo trampa completo: es un programa. Se le responde como si nada, sin guardar ni avisar.
  if (esProgramaAutomatico(control)) return { ok: true, codigo: codigoPublico() };
  if (demasiadoRapido(control)) return { ok: false, error: "Revisá los datos un momento y volvé a tocar Enviar pedido." };

  // Desde la app se pide de a un volquete (varios se cargan desde el panel).
  const p: Pedido = { ...entrada, volquetesCantidad: 1 };
  // Particulares: se paga en efectivo al recibir (otra forma se coordina por WhatsApp).
  if (p.tipoCliente !== "empresa") p.pago = "efectivo";
  // Validación en el servidor: nunca confiar solo en el navegador.
  for (const paso of PASOS) {
    if (paso === "detalle" && !necesitaDetalle(p.servicios)) continue;
    // Con la fecha de hoy en Argentina: sin fechas pasadas, domingos ni el finde en la calle sin lugar elegido.
    const errores = validarPaso(paso, p, hoyArgentina());
    if (Object.keys(errores).length) return { ok: false, error: Object.values(errores)[0] };
  }
  const conexion = await huellaConexion();
  const limite = await limitePorHora(soloDigitos(p.whatsapp), conexion);
  if (limite) return { ok: false, error: limite };

  const empresa = p.tipoCliente === "empresa";
  const hayPunto = p.latitud != null && p.longitud != null;

  try {
    const { id: pedidoId, codigo, fecha } = await insertarPedido(p, { conexion });

    // Aviso por email a EKONO. Si falla, el pedido igual queda guardado.
    const [y, m, d] = fecha.split("-").map(Number);
    await avisarPedidoNuevo({
      id: pedidoId,
      codigo,
      servicio: nombreServicios(p.servicios),
      lineas: lineasPedido(p).map(({ titulo, detalle }) => ({ titulo, detalle })),
      cliente: empresa ? p.razonSocial.trim() : p.nombre.trim(),
      empresa,
      cuit: empresa ? soloDigitos(p.cuit) : undefined,
      direccion: `${p.calle.trim()}, ${p.esSanFrancisco ? "San Francisco" : p.localidad.trim()}`,
      indicaciones: p.indicaciones.trim() || undefined,
      fecha: p.loAntesPosible
        ? "Lo antes posible"
        : new Date(y, m - 1, d).toLocaleDateString("es-AR", { weekday: "long", day: "numeric", month: "long" }),
      mapa: hayPunto ? `https://www.google.com/maps/search/?api=1&query=${p.latitud},${p.longitud}` : undefined,
      horario: nombreHorario(p.horario).toLowerCase(),
      recibe: p.nombre.trim(),
      whatsapp: p.whatsapp.trim(),
      pago: nombrePago(p.pago),
      fueraDeSF: p.esSanFrancisco ? undefined : p.localidad.trim(),
      finde: avisoFinde(p) && lugarFindeAvisar(p.lugarFinde) ? nombreLugarFinde(p.lugarFinde) : undefined,
    });

    return { ok: true, codigo };
  } catch (e) {
    console.error("crearPedido:", e instanceof Error ? e.message : e);
    return { ok: false, error: ERROR_GENERICO };
  }
}
