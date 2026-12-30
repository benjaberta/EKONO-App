"use server";

import { type Pedido, validarPaso, soloDigitos, avisoFinde, lugarFindeAvisar, nombreLugarFinde, necesitaDetalle, nombreServicios, nombreHorario, nombrePago, lineasPedido, soloSuelo } from "@/lib/pedido";
import { avisarPedidoNuevo } from "@/lib/aviso";
import { hoyArgentina, insertarPedido } from "@/lib/guardarPedido";
import { type ControlEnvio, demasiadoRapido, esProgramaAutomatico, huellaConexion, limitePorHora } from "@/lib/antispam";
import { codigoPublico } from "@/lib/codigo";
import { empresaActual, type EmpresaSesion } from "@/lib/portal";

export type ResultadoPedido = { ok: true; codigo: string; corto: string } | { ok: false; error: string };

const PASOS = ["servicio", "detalle", "direccion", "fecha", "pago"];
// Movimiento de suelo: solo los datos del trabajo y el contacto.
const PASOS_SUELO = ["servicio", "detalle", "direccion", "contacto"];
const ERROR_GENERICO = "No pudimos guardar el pedido. Probá de nuevo o escribinos por WhatsApp.";

export async function crearPedido(entrada: Pedido, control?: ControlEnvio): Promise<ResultadoPedido> {
  return procesarPedido(entrada, control, null);
}

/** Pedido desde el portal: la empresa sale de su sesión, nunca de lo que mande el navegador. */
export async function crearPedidoEmpresa(entrada: Pedido, control?: ControlEnvio): Promise<ResultadoPedido> {
  const empresa = await empresaActual();
  if (!empresa) return { ok: false, error: "Se cerró tu cuenta en este dispositivo. Volvé a entrar con el enlace que te mandó EKONO." };
  return procesarPedido(entrada, control, empresa);
}

async function procesarPedido(entrada: Pedido, control: ControlEnvio | undefined, sesion: EmpresaSesion | null): Promise<ResultadoPedido> {
  // Campo trampa completo: es un programa. Se le responde como si nada, sin guardar ni avisar.
  if (esProgramaAutomatico(control)) return { ok: true, codigo: codigoPublico(), corto: "" };
  // Con la cuenta abierta los datos ya vienen completos: puede ser rápido de verdad.
  if (!sesion && demasiadoRapido(control)) return { ok: false, error: "Revisá los datos un momento y volvé a tocar Enviar." };

  // Desde la app se pide de a un volquete (varios se cargan desde el panel).
  const p: Pedido = { ...entrada, volquetesCantidad: 1 };
  if (sesion) {
    Object.assign(p, { tipoCliente: "empresa", razonSocial: sesion.razonSocial, cuit: sesion.cuit });
    if (sesion.cuentaCorriente) p.pago = "cuenta_corriente";
    else if (p.pago === "cuenta_corriente") p.pago = "transferencia";
  }
  // Particulares: se paga en efectivo al recibir (otra forma se coordina por WhatsApp).
  if (p.tipoCliente !== "empresa") p.pago = "efectivo";
  const consulta = Array.isArray(p.servicios) && soloSuelo(p.servicios);
  if (consulta) {
    // Sin fecha ni pago: se coordina hablando. "Lo antes posible" guarda la fecha de hoy.
    Object.assign(p, { loAntesPosible: true, fecha: "", horario: "todo", lugarFinde: null });
    // No pasa por el paso de pago: si los datos de empresa recordados no están completos, va como particular.
    if (Object.keys(validarPaso("pago", p, hoyArgentina())).length) Object.assign(p, { tipoCliente: "particular", pago: "efectivo" });
  }
  // Validación en el servidor: nunca confiar solo en el navegador.
  for (const paso of consulta ? PASOS_SUELO : PASOS) {
    if (paso === "detalle" && !necesitaDetalle(p.servicios)) continue;
    // Con la fecha de hoy en Argentina: sin fechas pasadas, domingos ni el finde en la calle sin lugar elegido.
    const errores = validarPaso(paso, p, hoyArgentina());
    if (Object.keys(errores).length) return { ok: false, error: Object.values(errores)[0] };
  }
  const conexion = await huellaConexion();
  // Empresa identificada: sin límite por hora (puede pedir para varias obras el mismo día).
  const limite = sesion ? null : await limitePorHora(soloDigitos(p.whatsapp), conexion);
  if (limite) return { ok: false, error: limite };

  const empresa = p.tipoCliente === "empresa";
  const hayPunto = p.latitud != null && p.longitud != null;

  try {
    const { id: pedidoId, codigo, corto, fecha } = await insertarPedido(p, { conexion });

    // Aviso por email a EKONO. Si falla, el pedido igual queda guardado.
    const [y, m, d] = fecha.split("-").map(Number);
    await avisarPedidoNuevo({
      suelo: consulta,
      id: pedidoId,
      codigo: corto,
      servicio: nombreServicios(p.servicios),
      lineas: lineasPedido(p).map(({ titulo, detalle }) => ({ titulo, detalle })),
      cliente: empresa ? p.razonSocial.trim() : p.nombre.trim(),
      empresa,
      cuit: empresa ? soloDigitos(p.cuit) : undefined,
      direccion: `${p.calle.trim()}, ${p.esSanFrancisco ? "San Francisco" : p.localidad.trim()}`,
      indicaciones: p.indicaciones.trim() || undefined,
      fecha: consulta ? "A coordinar" : p.loAntesPosible
        ? "Lo antes posible"
        : new Date(y, m - 1, d).toLocaleDateString("es-AR", { weekday: "long", day: "numeric", month: "long" }),
      mapa: hayPunto ? `https://www.google.com/maps/search/?api=1&query=${p.latitud},${p.longitud}` : undefined,
      horario: consulta ? "llamar al cliente" : nombreHorario(p.horario).toLowerCase(),
      recibe: p.nombre.trim(),
      whatsapp: p.whatsapp.trim(),
      pago: consulta ? "A coordinar" : nombrePago(p.pago),
      fueraDeSF: p.esSanFrancisco ? undefined : p.localidad.trim(),
      finde: avisoFinde(p) && lugarFindeAvisar(p.lugarFinde) ? nombreLugarFinde(p.lugarFinde) : undefined,
    });

    return { ok: true, codigo, corto };
  } catch (e) {
    console.error("crearPedido:", e instanceof Error ? e.message : e);
    return { ok: false, error: ERROR_GENERICO };
  }
}
