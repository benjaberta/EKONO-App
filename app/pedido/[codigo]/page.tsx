import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Logo from "@/components/Logo";
import { supabaseAdmin } from "@/lib/supabaseServer";
import { enlaceWhatsapp } from "@/lib/empresa";
import { cantidadItem, fechaCorta, NOMBRE_ITEM, NOMBRE_PAGO, pesos } from "@/lib/panel";
import { CODIGO_VALIDO } from "@/lib/url";
import SubirComprobante from "./SubirComprobante";

export const metadata: Metadata = {
  title: "Tu pedido · EKONO",
  robots: { index: false, follow: false },
};

// Lo que ve el cliente en cada estado (sin datos personales: solo con el código no se ve nada privado).
const ESTADO_CLIENTE: Record<string, { titulo: string; texto: string; paso: number }> = {
  pendiente_de_aprobacion: { titulo: "Pendiente de aprobación", texto: "EKONO está revisando disponibilidad y precio. Te escribimos por WhatsApp.", paso: 1 },
  aprobado_pago_anticipado: { titulo: "Aprobado · falta el pago", texto: "Transferí el total y subí el comprobante acá abajo para confirmar la entrega.", paso: 2 },
  entrega_confirmada: { titulo: "Entrega confirmada", texto: "Tu pedido está agendado. Te avisamos por WhatsApp cuando salimos.", paso: 3 },
  entregado: { titulo: "Entregado", texto: "¡Gracias por elegir EKONO! Para el retiro o un nuevo servicio, escribinos por WhatsApp.", paso: 4 },
  rechazado: { titulo: "No pudimos tomar el pedido", texto: "Escribinos por WhatsApp y vemos otra fecha u opción.", paso: 0 },
};
const PASOS = ["Recibido", "Aprobado", "Confirmado", "Entregado"];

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
    .select("codigo_publico, estado, forma_pago, fecha_solicitada, lo_antes_posible, total_estimado, comprobante_subido_en, pedido_items(servicio, descripcion, cantidad, creado_en)")
    .eq("codigo_publico", codigo)
    .maybeSingle();
  if (!p) notFound();

  const estado = ESTADO_CLIENTE[p.estado] ?? ESTADO_CLIENTE.pendiente_de_aprobacion;
  const esperaPago = p.estado === "aprobado_pago_anticipado" && p.forma_pago === "transferencia";
  const total = p.total_estimado == null ? null : Number(p.total_estimado);
  const datosTransferencia = process.env.EKONO_TRANSFERENCIA?.trim();
  const wapp = process.env.EKONO_WAPP ?? "";
  const items = [...(p.pedido_items as { servicio: string; descripcion: string; cantidad: number; creado_en: string }[])].sort((a, b) =>
    a.creado_en.localeCompare(b.creado_en),
  );
  const titulo = "font-display text-xs font-extrabold uppercase tracking-widest text-verde";

  return (
    <div className="space-y-5">
      <div>
        <p className={titulo}>Tu pedido</p>
        <h1 className="mt-1 font-display text-3xl font-black tracking-wide">{p.codigo_publico}</h1>
      </div>

      <section className="rounded-r-xl border-l-4 border-verde bg-aviso p-4">
        <p className="text-lg font-bold">{estado.titulo}</p>
        <p className="mt-1 text-[0.95rem] text-texto/80">{estado.texto}</p>
        {estado.paso > 0 && (
          <ol className="mt-4 grid grid-cols-4 gap-1.5" aria-label="Avance del pedido">
            {PASOS.map((nombre, i) => (
              <li key={nombre} className="text-center">
                <span className={`block h-1.5 rounded-full ${i < estado.paso ? "bg-verde" : "bg-borde"}`} />
                <span className={`mt-1 block text-xs ${i < estado.paso ? "font-semibold text-verde" : "text-suave"}`}>{nombre}</span>
              </li>
            ))}
          </ol>
        )}
      </section>

      <section className="rounded-xl border border-borde bg-white p-4">
        <h2 className={titulo}>Detalle</h2>
        <ul className="mt-2 divide-y divide-borde">
          {items.map((i, n) => (
            <li key={n} className="py-2">
              <p className="font-semibold">{cantidadItem(i.servicio, i.cantidad)}{NOMBRE_ITEM[i.servicio] ?? i.servicio}</p>
              <p className="text-sm text-suave">{i.descripcion}</p>
            </li>
          ))}
        </ul>
        <dl className="mt-2 space-y-1 border-t border-borde pt-3 text-[0.95rem]">
          <div className="flex justify-between gap-4"><dt className="text-suave">Entrega</dt><dd className="font-semibold">{p.lo_antes_posible && p.estado === "pendiente_de_aprobacion" ? "Lo antes posible" : fechaCorta(p.fecha_solicitada)}</dd></div>
          <div className="flex justify-between gap-4"><dt className="text-suave">Pago</dt><dd>{NOMBRE_PAGO[p.forma_pago] ?? p.forma_pago}</dd></div>
          {total != null && p.estado !== "rechazado" && (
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
          href={enlaceWhatsapp(wapp, `Hola EKONO, te escribo por el pedido ${p.codigo_publico}.`)}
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
