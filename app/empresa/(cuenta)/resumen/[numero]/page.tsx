import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { supabaseAdmin } from "@/lib/supabaseServer";
import { exigirEmpresa } from "@/lib/portal";
import type { Linea } from "@/lib/cuenta";
import ResumenDoc from "@/components/ResumenDoc";
import Imprimir from "@/components/Imprimir";

export default function ResumenEmpresa({ params }: PageProps<"/empresa/resumen/[numero]">) {
  return (
    <Suspense fallback={<p className="text-suave">Cargando el resumen…</p>}>
      <Contenido params={params} />
    </Suspense>
  );
}

async function Contenido({ params }: { params: PageProps<"/empresa/resumen/[numero]">["params"] }) {
  const e = await exigirEmpresa();
  const { numero } = await params;
  if (!/^\d{1,12}$/.test(numero)) notFound();
  const { data: r } = await supabaseAdmin()
    .from("resumenes_cuenta")
    .select("numero, periodo, lineas, total, emitido_en")
    .eq("numero", Number(numero))
    .eq("empresa_id", e.id)
    .not("emitido_en", "is", null)
    .maybeSingle();
  if (!r) notFound();
  return (
    <div className="space-y-4">
      <Link href="/empresa" className="text-sm font-semibold text-verde print:hidden">← Mi cuenta</Link>
      <ResumenDoc cliente={e.razonSocial} cuit={e.cuit} periodo={r.periodo} numero={r.numero} emitido={r.emitido_en} lineas={r.lineas as Linea[]} total={Number(r.total)} />
      <div className="print:hidden"><Imprimir /></div>
    </div>
  );
}
