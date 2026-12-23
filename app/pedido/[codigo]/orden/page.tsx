import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Logo from "@/components/Logo";
import { supabaseAdmin } from "@/lib/supabaseServer";
import { EMPRESA } from "@/lib/empresa";
import { NOMBRE_ITEM } from "@/lib/panel";
import { CODIGO_VALIDO } from "@/lib/url";
import { numeroOrden, tituloOrden } from "@/lib/orden";
import Imprimir from "@/components/Imprimir";

export const metadata: Metadata = {
  title: "Orden de entrega · EKONO",
  description: "Tocá para ver tu remito.",
  // La tarjeta que se ve en WhatsApp. Es fija: cuando el chofer la manda, la orden puede no haber llegado todavía.
  openGraph: { type: "website", locale: "es_AR", siteName: "EKONO", title: "Orden de entrega · EKONO", description: "Tocá para ver tu remito." },
  robots: { index: false, follow: false },
};

// La orden de entrega digital (reemplaza al talonario). Se ve con el código del pedido,
// igual que el seguimiento; la oficina se la manda al cliente por WhatsApp.
export default function OrdenPage({ params }: PageProps<"/pedido/[codigo]/orden">) {
  return (
    <div className="mx-auto w-full max-w-md bg-crema md:my-10 md:overflow-hidden md:rounded-3xl md:shadow-2xl print:my-0 print:max-w-none print:bg-white print:shadow-none">
      <Suspense fallback={<p className="p-5 text-suave">Cargando la orden…</p>}>
        <Orden params={params} />
      </Suspense>
    </div>
  );
}

const fechaHora = (iso: string) =>
  new Date(iso).toLocaleString("es-AR", { timeZone: "America/Argentina/Buenos_Aires", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

async function Orden({ params }: { params: PageProps<"/pedido/[codigo]/orden">["params"] }) {
  const { codigo: crudo } = await params;
  const codigo = decodeURIComponent(crudo).toUpperCase();
  if (!CODIGO_VALIDO.test(codigo)) notFound();

  const { data: p } = await supabaseAdmin()
    .from("pedidos")
    .select("codigo_publico, tipo, razon_social, nombre_recibe, direccion, localidad, ubicacion_volquete, pedido_items(servicio, descripcion, cantidad), ordenes_entrega(numero, recibio, firma_png, sin_firma, creado_en, choferes(nombre))")
    .eq("codigo_publico", codigo)
    .maybeSingle();
  if (!p) notFound();
  const o = (Array.isArray(p.ordenes_entrega) ? p.ordenes_entrega[0] : p.ordenes_entrega) as
    | { numero: number; recibio: string | null; firma_png: string | null; sin_firma: string | null; creado_en: string; choferes: { nombre: string } | { nombre: string }[] | null }
    | null
    | undefined;
  if (!o) notFound();
  const chofer = Array.isArray(o.choferes) ? o.choferes[0]?.nombre : o.choferes?.nombre;
  const items = p.pedido_items as { servicio: string; descripcion: string | null; cantidad: number }[];
  const etiqueta = "text-xs font-bold uppercase tracking-widest text-suave";

  return (
    <>
      <header className="flex items-center justify-between gap-3 bg-verde px-5 py-4 text-white print:bg-white print:text-verde">
        <Link href="/" aria-label="Ir al inicio de EKONO">
          <Logo className="h-10 w-auto" />
        </Link>
        <div className="text-right">
          <p className="font-display text-sm font-extrabold uppercase tracking-wide">{tituloOrden(p.tipo)}</p>
          <p className="font-mono text-sm">Nº {numeroOrden(o.numero)}</p>
        </div>
      </header>

      <main className="space-y-4 px-5 py-5">
        <section className="rounded-2xl bg-white p-4">
          <dl className="space-y-2">
            <div>
              <dt className={etiqueta}>Fecha</dt>
              <dd className="font-semibold">{fechaHora(o.creado_en)} h</dd>
            </div>
            <div>
              <dt className={etiqueta}>Señores</dt>
              <dd className="font-semibold">{p.razon_social || p.nombre_recibe}</dd>
            </div>
            <div>
              <dt className={etiqueta}>Domicilio</dt>
              <dd className="font-semibold">
                {p.direccion}
                {p.localidad && p.localidad !== "San Francisco" ? `, ${p.localidad}` : ", San Francisco"}
              </dd>
            </div>
          </dl>
        </section>

        <section className="rounded-2xl bg-white p-4">
          <p className={etiqueta}>Detalle</p>
          <table className="mt-2 w-full text-left">
            <thead>
              <tr className="border-b border-borde text-xs uppercase text-suave">
                <th className="w-14 py-1 font-bold">Cant.</th>
                <th className="py-1 font-bold">Descripción</th>
              </tr>
            </thead>
            <tbody>
              {items.map((it, i) => (
                <tr key={i} className="border-b border-borde/60 last:border-0">
                  <td className="py-2 font-bold">{it.cantidad}</td>
                  <td className="py-2">{it.descripcion || NOMBRE_ITEM[it.servicio] || it.servicio}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {p.ubicacion_volquete && (
            <p className="mt-2 text-sm text-suave">Ubicación: {p.ubicacion_volquete === "calle" ? "en la vía pública" : "adentro del terreno"}</p>
          )}
        </section>

        <section className="rounded-2xl bg-white p-4">
          <p className={etiqueta}>Recibido por</p>
          {o.firma_png ? (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element -- firma guardada como imagen (data URL) */}
              <img src={o.firma_png} alt={`Firma de ${o.recibio}`} className="mt-2 h-28 w-full rounded-lg border border-borde object-contain" />
              <p className="mt-2 border-t border-dashed border-borde pt-1 text-center font-semibold">{o.recibio}</p>
              <p className="text-center text-xs text-suave">Aclaración</p>
            </>
          ) : (
            <p className="mt-2 font-semibold">{o.sin_firma}</p>
          )}
          {chofer && <p className="mt-3 text-sm text-suave">{p.tipo === "retiro" ? "Retiró" : "Entregó"}: {chofer} (EKONO)</p>}
        </section>

        <p className="text-center text-xs text-suave">
          {EMPRESA.razonSocial} · {EMPRESA.direccion} · Pedido {p.codigo_publico}
        </p>
        <Imprimir />
      </main>
    </>
  );
}
