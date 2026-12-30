import { estaAbierto, seguimientosDe, volquetesQueQuedan } from "@/lib/seguimiento";
import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Logo from "@/components/Logo";
import { supabaseAdmin } from "@/lib/supabaseServer";
import { enlaceWhatsapp } from "@/lib/empresa";
import { cantidadItem, fechaCorta, NOMBRE_ITEM, NOMBRE_PAGO, pesos, tituloItems } from "@/lib/panel";
import { CODIGO_VALIDO } from "@/lib/url";
import { deQuien } from "@/lib/cliente";
import { nombreTipoPedido, volquetesDe } from "@/lib/recambio";
import { preciosPublicos } from "@/lib/tarifas";
import PedirRecambio from "./PedirRecambio";
import SubirComprobante from "./SubirComprobante";
import PropuestaFecha from "./PropuestaFecha";
import { textoPropuesta } from "@/lib/propuesta";
import { numeroOrden, rutaOrden, tituloOrden } from "@/lib/orden";

export const metadata: Metadata = {
  title: "Tu pedido · EKONO",
  robots: { index: false, follow: false },
};

// Lo que ve el cliente en cada estado. De sus datos solo se muestra el apellido (o la empresa).
const ESTADO_CLIENTE: Record<string, { titulo: string; texto: string; paso: number }> = {
  pendiente_de_aprobacion: { titulo: "Pendiente de aprobación", texto: "EKONO está revisando disponibilidad y precio. Te escribimos por WhatsApp.", paso: 1 },
  aprobado_pago_anticipado: { titulo: "Aprobado · falta el pago", texto: "Transferí el total y subí el comprobante acá abajo para confirmar la entrega.", paso: 2 },
  entrega_confirmada: { titulo: "Entrega confirmada", texto: "Tu pedido está agendado. Te avisamos por WhatsApp cuando salimos.", paso: 3 },
  entregado: { titulo: "Entregado", texto: "¡Gracias por elegir EKONO!", paso: 4 },
  retirado: { titulo: "Retirado", texto: "EKONO ya retiró el volquete. ¡Gracias por elegirnos!", paso: 4 },
  rechazado: { titulo: "No pudimos tomar el pedido", texto: "Escribinos por WhatsApp y vemos otra fecha u opción.", paso: 0 },
};
// Un retiro: mismo recorrido, con sus palabras (y sin hablar de precio: es sin cargo).
const ESTADO_RETIRO: Record<string, { titulo: string; texto: string; paso: number }> = {
  pendiente_de_aprobacion: { titulo: "Recibimos tu pedido de retiro", texto: "EKONO te confirma el día por WhatsApp.", paso: 1 },
  entrega_confirmada: { titulo: "Retiro confirmado", texto: "Ya está agendado. No hace falta que hagas nada más.", paso: 3 },
};
// Movimiento de suelo: sus propias etapas.
const ESTADO_SUELO: Record<string, { titulo: string; texto: string; paso: number }> = {
  para_llamar: { titulo: "Consulta recibida", texto: "EKONO te contacta para charlar el trabajo, el día y el presupuesto.", paso: 1 },
  presupuestado: { titulo: "Presupuesto listo", texto: "Si te parece bien, escribinos y coordinamos el día.", paso: 2 },
  agendado: { titulo: "Trabajo agendado", texto: "Ya tenemos el día reservado. Cualquier cambio, escribinos por WhatsApp.", paso: 3 },
  terminado: { titulo: "Trabajo terminado", texto: "¡Gracias por elegir EKONO!", paso: 4 },
  no_se_hizo: { titulo: "Consulta cerrada", texto: "Si querés retomarla, escribinos por WhatsApp.", paso: 0 },
};
const PASOS_SUELO = ["Consulta", "Presupuesto", "Agendado", "Terminado"];
const PASOS = ["Recibido", "Aprobado", "Confirmado", "Entregado"];
const PASOS_RETIRO = ["Recibido", "Aprobado", "Confirmado", "Retirado"];

export default function PedidoClientePage({ params }: PageProps<"/pedido/[codigo]">) {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col bg-crema md:my-10 md:min-h-0 md:overflow-hidden md:rounded-3xl md:shadow-2xl">
      <header className="bg-verde px-5 pb-5 pt-[max(1rem,env(safe-area-inset-top))] text-white">
        <Link href="/" aria-label="Ir al inicio de EKONO">
          <Logo className="h-11 w-auto" />
        </Link>
      </header>
      <main className="flex-1 px-5 py-6">
        <Suspense fallback={<p className="text-suave">Cargando tu pedido…</p>}>
          <DetallePedido params={params} />
        </Suspense>
      </main>
    </div>
  );
}

async function DetallePedido({ params }: { params: PageProps<"/pedido/[codigo]">["params"] }) {
  const { codigo: crudo } = await params;
  const codigo = decodeURIComponent(crudo).toUpperCase();
  if (!CODIGO_VALIDO.test(codigo)) notFound();

  const { data: p } = await supabaseAdmin()
    .from("pedidos")
    .select("id, codigo_publico, codigo_corto, tipo, tipo_cliente, nombre_recibe, razon_social, es_en_san_francisco, estado, suelo_etapa, forma_pago, fecha_solicitada, lo_antes_posible, total_estimado, comprobante_subido_en, fecha_propuesta, horario_propuesto, propuesta_respuesta, pedido_origen:pedido_origen_id(codigo_publico), pedido_items(servicio, descripcion, cantidad, creado_en), ordenes_entrega(numero)")
    .eq("codigo_publico", codigo)
    .maybeSingle();
  if (!p) notFound();

  const suelo = p.suelo_etapa as string | null; // movimiento de suelo: gestión aparte
  const consulta = !!suelo && p.lo_antes_posible; // todavía sin día acordado
  // Propuesta de otra fecha (EKONO no tenía lugar el día pedido).
  const propuesta = p.estado === "pendiente_de_aprobacion" && p.fecha_propuesta ? textoPropuesta(p.fecha_propuesta, p.horario_propuesto) : null;
  const estado =
    propuesta && !p.propuesta_respuesta
      ? { titulo: "Te propusimos otra fecha", texto: "Respondé acá abajo si te sirve.", paso: 1 }
      : propuesta && p.propuesta_respuesta === "aceptada"
        ? { titulo: "Aceptaste la nueva fecha", texto: "EKONO confirma el pedido y te avisa por WhatsApp.", paso: 1 }
        : propuesta && p.propuesta_respuesta === "otra"
          ? { titulo: "Pediste otra fecha", texto: "EKONO te escribe por WhatsApp para coordinar el día.", paso: 1 }
          : suelo
            ? (ESTADO_SUELO[suelo] ?? ESTADO_SUELO.para_llamar)
          : ((p.tipo === "retiro" ? ESTADO_RETIRO[p.estado] : undefined) ?? ESTADO_CLIENTE[p.estado] ?? ESTADO_CLIENTE.pendiente_de_aprobacion);
  const orden = (Array.isArray(p.ordenes_entrega) ? p.ordenes_entrega[0] : p.ordenes_entrega) as { numero: number } | null | undefined;
  const esperaPago = p.estado === "aprobado_pago_anticipado" && p.forma_pago === "transferencia";
  const total = p.total_estimado == null ? null : Number(p.total_estimado);
  const sinCargo = p.tipo === "retiro" && !total; // el retiro ya está pago con el volquete
  const datosTransferencia = process.env.EKONO_TRANSFERENCIA?.trim();
  const wapp = process.env.EKONO_WAPP ?? "";
  const items = [...(p.pedido_items as { servicio: string; descripcion: string; cantidad: number; creado_en: string }[])].sort((a, b) =>
    a.creado_en.localeCompare(b.creado_en),
  );
  const quien = deQuien(p.nombre_recibe, p.razon_social);
  const nombre = `${p.tipo === "nuevo" ? tituloItems(items) : nombreTipoPedido(p.tipo)} de ${quien}`;
  const titulo = "font-display text-xs font-extrabold uppercase tracking-widest text-verde";
  const pasos = suelo ? PASOS_SUELO : p.tipo === "retiro" ? PASOS_RETIRO : PASOS;
  const origen = (p.pedido_origen as unknown as { codigo_publico: string } | null)?.codigo_publico;

  // Recambio o retiro: solo con volquetes entregados y sin otro pedido de seguimiento en curso.
  const seguimientos = p.estado === "entregado" && volquetesDe(items) ? await seguimientosDe(p.id) : [];
  const volquetes = p.estado === "entregado" ? volquetesQueQuedan(items, seguimientos) : 0;
  const seguimiento = seguimientos.find(estaAbierto) ?? null;

  return (
    <div className="space-y-5">
      <div>
        <p className={titulo}>{suelo ? "Movimiento de suelo" : p.tipo === "nuevo" ? "Tu pedido" : `${nombreTipoPedido(p.tipo)} de volquete`}</p>
        <h1 className="mt-1 font-display text-2xl font-black">{nombre} <span className="whitespace-nowrap text-base font-semibold text-suave">· {p.codigo_corto}</span></h1>
        {origen && <Link href={`/pedido/${origen}`} className="mt-1 inline-block text-sm font-semibold text-verde">Ver el pedido original</Link>}
      </div>

      <section className="rounded-r-xl border-l-4 border-verde bg-aviso p-4">
        <p className="text-lg font-bold">{estado.titulo}</p>
        <p className="mt-1 text-[0.95rem] text-texto/80">{estado.texto}</p>
        {orden && (
          <Link href={rutaOrden(p.codigo_publico)} className="mt-2 inline-block font-semibold text-verde underline">
            Ver la {tituloOrden(p.tipo).toLowerCase()} Nº {numeroOrden(orden.numero)}
          </Link>
        )}
        {estado.paso > 0 && (
          <ol className="mt-4 grid grid-cols-4 gap-1.5" aria-label="Avance del pedido">
            {pasos.map((nombre, i) => (
              <li key={nombre} className="text-center">
                <span className={`block h-1.5 rounded-full ${i < estado.paso ? "bg-verde" : "bg-borde"}`} />
                <span className={`mt-1 block text-xs ${i < estado.paso ? "font-semibold text-verde" : "text-suave"}`}>{nombre}</span>
              </li>
            ))}
          </ol>
        )}
      </section>

      {volquetes > 0 &&
        (seguimiento ? (
          <Link href={`/pedido/${seguimiento.codigo_publico}`} className="block rounded-xl border border-verde bg-white p-4">
            <span className="block font-semibold">Ya pediste el {nombreTipoPedido(seguimiento.tipo).toLowerCase()}</span>
            <span className="mt-0.5 block text-sm text-verde">Ver cómo va →</span>
          </Link>
        ) : (
          <PedirRecambio
            codigo={p.codigo_publico}
            volquetes={volquetes}
            wapp={wapp}
            // Precio del recambio a la vista solo para particulares en San Francisco (igual que al pedir).
            precio={p.tipo_cliente === "particular" && p.es_en_san_francisco ? (await preciosPublicos()).volquete : null}
          />
        ))}

      {propuesta && !p.propuesta_respuesta && (
        <PropuestaFecha
          codigo={p.codigo_publico}
          texto={propuesta}
          whatsapp={wapp ? enlaceWhatsapp(wapp, `Hola EKONO, soy ${quien}. Por mi pedido ${p.codigo_corto} (${tituloItems(items)}): el ${propuesta} no puedo. ¿Qué otro día tienen?`) : null}
        />
      )}

      <section className="rounded-xl border border-borde bg-white p-4">
        <h2 className={titulo}>Detalle</h2>
        <ul className="mt-2 divide-y divide-borde">
          {items.map((i, n) => (
            <li key={n} className="py-2">
              <p className="font-semibold">{cantidadItem(i.cantidad)}{NOMBRE_ITEM[i.servicio] ?? i.servicio}</p>
              <p className="text-sm text-suave">{i.descripcion}</p>
            </li>
          ))}
        </ul>
        <dl className="mt-2 space-y-1 border-t border-borde pt-3 text-[0.95rem]">
          <div className="flex justify-between gap-4"><dt className="text-suave">{suelo ? "Fecha" : p.tipo === "retiro" ? "Retiro" : "Entrega"}</dt><dd className="font-semibold">{consulta ? "A coordinar" : p.lo_antes_posible && p.estado === "pendiente_de_aprobacion" ? "Lo antes posible" : fechaCorta(p.fecha_solicitada)}</dd></div>
          {!sinCargo && <div className="flex justify-between gap-4"><dt className="text-suave">Pago</dt><dd>{suelo ? "A coordinar" : (NOMBRE_PAGO[p.forma_pago] ?? p.forma_pago)}</dd></div>}
          {sinCargo && <div className="flex justify-between gap-4"><dt className="font-bold">Total</dt><dd className="font-display text-lg font-extrabold text-verde">Sin cargo</dd></div>}
          {!sinCargo && total != null && p.estado !== "rechazado" && suelo !== "para_llamar" && (
            <div className="flex justify-between gap-4"><dt className="font-bold">Total</dt><dd className="font-display text-lg font-extrabold text-verde">{pesos(total)}</dd></div>
          )}
        </dl>
      </section>

      {esperaPago && (
        <section className="space-y-3 rounded-xl border-2 border-verde bg-white p-4">
          <h2 className={titulo}>Pago por transferencia</h2>
          {datosTransferencia ? (
            <p className="whitespace-pre-line rounded-lg bg-aviso p-3 text-[0.95rem]">{datosTransferencia}</p>
          ) : (
            <p className="text-[0.95rem] text-texto/80">EKONO te pasa los datos para transferir por WhatsApp.</p>
          )}
          <SubirComprobante codigo={p.codigo_publico} yaSubido={p.comprobante_subido_en} />
        </section>
      )}

      {p.comprobante_subido_en && !esperaPago && p.forma_pago === "transferencia" && (
        <p className="rounded-xl bg-aviso p-3 text-sm text-texto/80">✓ Recibimos tu comprobante de pago.</p>
      )}

      {wapp && (
        <a
          href={enlaceWhatsapp(wapp, `Hola EKONO, soy ${quien}. Te escribo por mi ${suelo ? "consulta de movimiento de suelo" : p.tipo === "nuevo" ? `pedido (${tituloItems(items)})` : `${nombreTipoPedido(p.tipo).toLowerCase()} de volquete`}: ${p.codigo_corto}.`)}
          target="_blank"
          rel="noreferrer"
          className="block w-full rounded-xl border border-borde bg-white py-3.5 text-center font-semibold"
        >
          Consultar por WhatsApp
        </a>
      )}
    </div>
  );
}
