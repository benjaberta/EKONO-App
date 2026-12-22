import { Suspense } from "react";
import Link from "next/link";
import { exigirSesion } from "@/lib/sesion";
import { supabaseAdmin } from "@/lib/supabaseServer";
import { fechaNumerica, ITEMS_TARIFA } from "@/lib/cuenta";
import { pesos } from "@/lib/panel";
import FormPrecios from "./FormPrecios";

export default function PreciosPage() {
  return (
    <Suspense fallback={<p className="text-suave">Cargando precios…</p>}>
      <Contenido />
    </Suspense>
  );
}

const caja = "rounded-2xl border border-borde bg-white";

async function Contenido() {
  await exigirSesion();
  const { data, error } = await supabaseAdmin()
    .from("tarifas")
    .select("id, item, precio_unitario, vigente_desde, vigente_hasta")
    .eq("tipo_cliente", "particular")
    .is("empresa_id", null)
    .in("item", ITEMS_TARIFA.map((t) => t.item))
    .order("vigente_desde", { ascending: false });
  if (error) return <p role="alert" className="text-red-700">No se pudieron cargar los precios. Recargá la página.</p>;
  const actuales = Object.fromEntries(data.filter((t) => !t.vigente_hasta).map((t) => [t.item, Number(t.precio_unitario)]));

  return (
    <div className="max-w-2xl space-y-5">
      <div>
        <h1 className="font-display text-2xl font-extrabold uppercase">Precios</h1>
        <p className="mt-1 text-sm text-suave">
          Para particulares: los que se ven en la web y los que sugiere el panel. Los pedidos que ya tienen precio no cambian.
        </p>
      </div>
      <section className={`${caja} p-4`}>
        <FormPrecios actuales={actuales} />
      </section>
      <p className="text-sm text-suave">
        Las tarifas de cada empresa se cambian en <Link href="/panel/empresas" className="font-semibold text-verde">Empresas</Link>.
      </p>
      <section className={caja}>
        <h2 className="border-b border-borde px-4 py-3 text-xs font-extrabold uppercase tracking-widest text-verde">Historial</h2>
        <ul className="divide-y divide-borde">
          {data.map((t) => (
            <li key={t.id} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
              <div>
                <p className="font-semibold">{ITEMS_TARIFA.find((x) => x.item === t.item)?.titulo}</p>
                <p className="text-suave">
                  {t.vigente_hasta ? `${fechaNumerica(t.vigente_desde)} al ${fechaNumerica(t.vigente_hasta)}` : `desde el ${fechaNumerica(t.vigente_desde)}`}
                </p>
              </div>
              <p className={`shrink-0 font-bold ${t.vigente_hasta ? "text-suave" : "text-verde"}`}>{pesos(Number(t.precio_unitario))}</p>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
