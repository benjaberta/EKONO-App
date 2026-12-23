import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import HojasViejas from "@/components/HojasViejas";
import { supabaseAdmin } from "@/lib/supabaseServer";
import { exigirSesion } from "@/lib/sesion";
import { hoyArgentina } from "@/lib/guardarPedido";
import { DIAS_HOJAS, hojasDe } from "@/lib/hojas";

export default function HojasChoferPage({ params }: PageProps<"/panel/rutas/choferes/[id]">) {
  return (
    <Suspense fallback={<p className="text-suave">Cargando…</p>}>
      <Contenido params={params} />
    </Suspense>
  );
}

async function Contenido({ params }: { params: PageProps<"/panel/rutas/choferes/[id]">["params"] }) {
  await exigirSesion();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { data: c } = await supabaseAdmin().from("choferes").select("id, nombre, camion_habitual_id").eq("id", id).maybeSingle();
  if (!c) notFound();
  const hojas = await hojasDe({ id: c.id, nombre: c.nombre, camionHabitualId: c.camion_habitual_id }, true);
  return (
    <div className="max-w-2xl space-y-4">
      <div>
        <Link href="/panel/rutas" className="text-sm font-semibold text-verde">← Hojas de ruta</Link>
        <h1 className="mt-2 font-display text-2xl font-extrabold uppercase">{c.nombre}</h1>
        <p className="text-sm text-suave">Sus hojas de los últimos {DIAS_HOJAS} días.</p>
      </div>
      <HojasViejas hojas={hojas} hoy={hoyArgentina()} panel />
    </div>
  );
}
