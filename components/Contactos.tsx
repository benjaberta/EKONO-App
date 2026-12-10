import { EMPRESA, enlaceWhatsapp, formatoCelular } from "@/lib/empresa";
import EstadoAtencion from "@/components/EstadoAtencion";
import { IconoInstagram, IconoMail, IconoReloj, IconoTelefono, IconoUbicacion, IconoWhatsapp } from "@/components/Iconos";

type Props = { tel: string; wapp: string; oscuro?: boolean };

/** Bloque de contacto con los mismos datos del pie del presupuesto. */
export default function Contactos({ tel, wapp, oscuro = false }: Props) {
  const c = oscuro
    ? { etiqueta: "text-verde-vivo", texto: "text-white", suave: "text-white/65", linea: "border-white/10", icono: "bg-white/[0.06] text-verde-vivo", hover: "hover:bg-white/5" }
    : { etiqueta: "text-verde", texto: "text-texto", suave: "text-suave", linea: "border-lima", icono: "bg-sel text-verde", hover: "hover:bg-sel/60" };

  // "https://www.instagram.com/ekono.soluciones/" → "ekono.soluciones"
  const usuarioInstagram = EMPRESA.instagram.replace(/\/+$/, "").split("/").pop();
  // "07:30" → "7:30", "13:00" → "13": así entra en una línea al lado del estado.
  const hora = (h: string) => h.replace(/^0/, "").replace(/:00$/, "");
  const horario = EMPRESA.horarios.map((h) => `${hora(h.desde)}–${hora(h.hasta)}`).join(" y ") + " h";

  const filas = [
    wapp && { icono: <IconoWhatsapp />, titulo: "WhatsApp", valor: formatoCelular(wapp), href: enlaceWhatsapp(wapp), externo: true },
    tel && { icono: <IconoTelefono />, titulo: "Teléfono", valor: formatoCelular(tel), href: `tel:${tel}` },
    { icono: <IconoInstagram />, titulo: "Instagram", valor: `@${usuarioInstagram}`, href: EMPRESA.instagram, externo: true },
    { icono: <IconoMail />, titulo: "Email", valor: EMPRESA.email, href: `mailto:${EMPRESA.email}` },
    { icono: <IconoUbicacion />, titulo: "Dirección", valor: EMPRESA.direccion, href: EMPRESA.mapsUrl, externo: true },
  ].filter(Boolean) as { icono: React.ReactNode; titulo: string; valor: string; href?: string; externo?: boolean }[];

  return (
    <section aria-label="Contacto" className={`border-t-2 ${c.linea} pt-5`}>
      <div className="flex items-start justify-between gap-3">
        <h2 className={`pt-1.5 font-display text-xs font-extrabold uppercase tracking-widest ${c.etiqueta}`}>Contacto</h2>
        <div className="flex flex-col items-end gap-1">
          <EstadoAtencion oscuro={oscuro} />
          <p className={`flex items-center gap-1 whitespace-nowrap text-xs ${c.suave}`}>
            <IconoReloj className="h-3.5 w-3.5 shrink-0" />
            Lun a vie · {horario}
          </p>
        </div>
      </div>

      <ul className="-mx-2 mt-2">
        {filas.map((f) => {
          const contenido = (
            <>
              <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${c.icono}`}>{f.icono}</span>
              {/* Sin etiqueta visible: el ícono ya dice qué es. El título queda para lectores de pantalla. */}
              <span className={`min-w-0 break-words text-[0.95rem] font-medium ${c.texto}`}>
                <span className="sr-only">{f.titulo}: </span>
                {f.valor}
              </span>
            </>
          );
          return (
            <li key={f.titulo}>
              {f.href ? (
                <a
                  href={f.href}
                  {...(f.externo ? { target: "_blank", rel: "noreferrer" } : {})}
                  className={`flex items-center gap-3 rounded-xl px-2 py-1.5 transition ${c.hover}`}
                >
                  {contenido}
                </a>
              ) : (
                <div className="flex items-center gap-3 px-2 py-1.5">{contenido}</div>
              )}
            </li>
          );
        })}
      </ul>

      <div className={`mt-3 flex flex-wrap items-center justify-between gap-2 text-sm ${c.suave}`}>
        <span>{EMPRESA.razonSocial}</span>
        <span className={`font-display font-extrabold ${c.etiqueta}`}>{EMPRESA.lema}</span>
      </div>
    </section>
  );
}
