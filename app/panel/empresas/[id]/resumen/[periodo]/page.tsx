import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { supabaseAdmin } from "@/lib/supabaseServer";
import { exigirSesion } from "@/lib/sesion";
import { esPeriodo, type Linea, nombrePeriodo } from "@/lib/cuenta";
import { pesos } from "@/lib/panel";
import { urlBase } from "@/lib/url";
import ResumenDoc from "@/components/ResumenDoc";
import Imprimir from "@/components/Imprimir";
import Editor from "./Editor";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function ResumenPanel({ params }: PageProps<"/panel/empresas/[id]/resumen/[periodo]">) {
  return (
    <Suspense fallback={<p className="text-suave">Cargando resumen…</p>}>
      <Contenido params={params} />
    </Suspense>
  );
}

async function Contenido({ params }: { params: PageProps<"/panel/empresas/[id]/resumen/[periodo]">["params"] }) {
  await exigirSesion();
  const { id, periodo } = await params;
  if (!UUID.test(id) || !esPeriodo(periodo)) notFound();
  const db = supabaseAdmin();
  const [{ data: e }, { data: r }] = await Promise.all([
    db.from("empresas").select("razon_social, cuit, whatsapp").eq("id", id).maybeSingle(),
    db.from("resumenes_cuenta").select("id, numero, lineas, total, emitido_en").eq("empresa_id", id).eq("periodo", periodo).maybeSingle(),
  ]);
  if (!e || !r) notFound();
  const lineas = r.lineas as Linea[];
  const mensaje = `¡Hola! Ya está el resumen de cuenta de ${nombrePeriodo(periodo)} de ${e.razon_social}: total ${pesos(Number(r.total))}. Lo pueden ver y descargar en su cuenta de EKONO: ${urlBase()}/empresa`;

  return (
    <div className="space-y-4">
      <div className="print:hidden">
        <Link href={`/panel/empresas/${id}`} className="text-sm font-semibold text-verde">← {e.razon_social}</Link>
        <h1 className="mt-1 font-display text-2xl font-extrabold uppercase">Resumen de {nombrePeriodo(periodo)}</h1>
      </div>
      <Editor id={r.id} empresaId={id} periodo={periodo} inicial={lineas} emitido={!!r.emitido_en} whatsapp={e.whatsapp} mensaje={mensaje} />
      <ResumenDoc cliente={e.razon_social} cuit={String(e.cuit).trim()} periodo={periodo} numero={r.numero} emitido={r.emitido_en} lineas={lineas} total={Number(r.total)} />
      <div className="print:hidden"><Imprimir /></div>
    </div>
  );
}
