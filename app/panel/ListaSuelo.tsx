import Link from "next/link";
import { diaAR, fechaCorta, hoyAR, pesos, tituloDia, waCliente } from "@/lib/panel";
import { detalleSuelo, ETAPAS_SUELO, type EtapaSuelo, mensajeSuelo } from "@/lib/suelo";
import { supabaseAdmin } from "@/lib/supabaseServer";
import { urlPedidoCliente } from "@/lib/url";

type Fila = {
  id: string;
  codigo_publico: string;
  codigo_corto: string;
  razon_social: string | null;
  tipo_cliente: string;
  nombre_recibe: string;
  whatsapp: string;
  direccion: string;
  localidad: string | null;
  fecha_solicitada: string;
  total_estimado: number | null;
  creado_en: string;
  visto_en: string | null;
  suelo_etapa: EtapaSuelo;
  pedido_items: { descripcion: string | null }[];
};

const LIMITE = 200;

/** Pestaña de movimiento de suelo: consultas y trabajos, con sus propias etapas. */
export default async function ListaSuelo({ etapa, cuenta }: { etapa: EtapaSuelo; cuenta: Record<string, number> }) {
  const hoy = hoyAR();
  const agendado = etapa === "agendado";
  const { data, error } = await supabaseAdmin()
    .from("pedidos")
    .select("id, codigo_publico, codigo_corto, razon_social, tipo_cliente, nombre_recibe, whatsapp, direccion, localidad, fecha_solicitada, total_estimado, creado_en, visto_en, suelo_etapa, pedido_items(descripcion)")
    .eq("suelo_etapa", etapa)
    // Agendados: el trabajo más próximo arriba. El resto: lo último que entró arriba.
    .order(agendado ? "fecha_solicitada" : "creado_en", { ascending: agendado })
    .limit(LIMITE);
  const lista = (data ?? []) as Fila[];

  return (
    <section className="mt-4" aria-label="Movimiento de suelo">
      <nav aria-label="Etapas de movimiento de suelo" className="flex flex-wrap gap-2">
        {ETAPAS_SUELO.map((e) => (
          <Link
            key={e.id}
            href={`/panel?vista=suelo&etapa=${e.id}`}
            aria-current={e.id === etapa ? "page" : undefined}
            className={`rounded-full border px-3 py-1.5 text-sm font-semibold ${e.id === etapa ? "border-tierra bg-tierra text-white" : "border-borde bg-white hover:border-tierra/50"}`}
          >
            {e.corto} <span className={e.id === etapa ? "text-white/80" : "text-suave"}>{cuenta[e.id] ?? 0}</span>
          </Link>
        ))}
      </nav>

      {error && <p role="alert" className="mt-6 text-error">No se pudieron cargar las consultas.</p>}
      {!error && lista.length === 0 && (
        <p className="mt-6 rounded-2xl border border-dashed border-borde bg-white p-8 text-center text-suave">
          {etapa === "para_llamar" ? "No hay consultas para llamar." : "No hay trabajos en esta etapa."}
        </p>
      )}

      <ul className="mt-4 space-y-3">
        {lista.map((p) => {
          const d = detalleSuelo(p.pedido_items[0]?.descripcion);
          const wa = waCliente(p.whatsapp);
          const total = p.total_estimado == null ? null : Number(p.total_estimado);
          const texto = mensajeSuelo({ nombre: p.nombre_recibe, etapa: p.suelo_etapa, trabajo: d.trabajo, total, fecha: p.fecha_solicitada, urlCliente: urlPedidoCliente(p.codigo_publico) });
          return (
            <li key={p.id} className={`overflow-hidden rounded-2xl border border-l-4 border-l-tierra bg-white ${p.visto_en ? "border-borde" : "border-tierra ring-1 ring-tierra"}`}>
              <Link href={`/panel/${p.id}`} className="block p-4 hover:bg-tierra/5">
                <span className="flex flex-wrap items-center justify-between gap-2">
                  <span className="flex items-center gap-2 font-display text-lg font-extrabold">
                    🚜 {d.trabajo}{d.superficie && ` · ${d.superficie.replace(" aprox.", "")}`}
                    {!p.visto_en && <span className="rounded bg-tierra px-1.5 py-0.5 font-sans text-xs font-bold uppercase text-white">Nueva</span>}
                  </span>
                  <span className="text-sm text-suave">
                    {agendado ? <strong className="text-texto">{fechaCorta(p.fecha_solicitada)}</strong> : `Entró: ${tituloDia(diaAR(p.creado_en), hoy).toLowerCase()}`}
                  </span>
                </span>
                <span className="mt-1 block font-semibold">
                  {p.tipo_cliente === "industrial" ? `🏭 ${p.razon_social} (${p.nombre_recibe})` : p.nombre_recibe}
                </span>
                <span className="block text-sm text-suave">{p.direccion}, {p.localidad ?? "San Francisco"}</span>
                {d.comentario && <span className="mt-1 line-clamp-3 block text-[0.95rem] italic">“{d.comentario}”</span>}
                <span className="mt-1 flex justify-between gap-2 text-sm text-suave">
                  <span>{p.codigo_corto}</span>
                  {total != null && <strong className="text-texto">{pesos(total)}</strong>}
                </span>
              </Link>
              <div className="grid grid-cols-2 border-t border-borde text-center font-semibold text-tierra">
                <a href={`tel:+${wa}`} className="border-r border-borde py-3 hover:bg-tierra/5">Llamar</a>
                <a href={`https://wa.me/${wa}?text=${encodeURIComponent(texto)}`} target="_blank" rel="noreferrer" className="py-3 hover:bg-tierra/5">WhatsApp</a>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
