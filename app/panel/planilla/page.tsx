import { Suspense } from "react";
import Link from "next/link";
import { exigirSesion } from "@/lib/sesion";
import { supabaseAdmin } from "@/lib/supabaseServer";
import { hoyArgentina } from "@/lib/guardarPedido";
import { esDia, fechaCorta, sumarDias } from "@/lib/panel";
import type { Movimiento } from "@/lib/volquetes";
import Planilla, { type Renglon } from "./Planilla";

export default function PlanillaPage({ searchParams }: PageProps<"/panel/planilla">) {
  return (
    <Suspense fallback={<p className="text-suave">Cargando la planilla…</p>}>
      <Contenido searchParams={searchParams} />
    </Suspense>
  );
}

async function Contenido({ searchParams }: { searchParams: PageProps<"/panel/planilla">["searchParams"] }) {
  await exigirSesion();
  const { fecha: pedida } = await searchParams;
  const hoy = hoyArgentina();
  const fecha = typeof pedida === "string" && esDia(pedida) ? pedida : hoy;
  const { data, error } = await supabaseAdmin()
    .from("movimientos_volquete")
    .select("id, pedido_id, movimiento, numero, sin_numero, domicilio, cliente, chofer")
    .eq("fecha", fecha)
    .order("creado_en")
    .order("renglon");
  if (error) throw new Error(error.message);
  const renglones: Renglon[] = (data ?? []).map((m) => ({
    id: m.id,
    pedidoId: m.pedido_id,
    movimiento: m.movimiento as Movimiento | null,
    numero: m.numero,
    sinNumero: m.sin_numero,
    domicilio: m.domicilio,
    cliente: m.cliente,
    chofer: m.chofer,
  }));
  const dia = (f: string) => `/panel/planilla?fecha=${f}`;
  const flecha = "rounded-full border border-borde bg-white px-3 py-2";

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <Link href="/panel/rutas" className="text-sm font-semibold text-verde print:hidden">← Hojas de ruta</Link>
          <h1 className="font-display text-2xl font-extrabold uppercase">Planilla de volquetes</h1>
          <p className="mt-1 hidden text-sm print:block">EKONO · A&amp;D Tippers S.R.L. · {fecha.split("-").reverse().join("/")}</p>
        </div>
        <div className="flex items-center gap-2 text-sm font-semibold print:hidden">
          <Link href={dia(sumarDias(fecha, -1))} className={flecha} aria-label="Día anterior">←</Link>
          <span className="min-w-32 text-center capitalize">{fecha === hoy ? "Hoy" : fechaCorta(fecha)}</span>
          {fecha < hoy && <Link href={dia(sumarDias(fecha, 1))} className={flecha} aria-label="Día siguiente">→</Link>}
        </div>
      </div>
      <Planilla key={fecha} fecha={fecha} renglones={renglones} />
    </div>
  );
}
