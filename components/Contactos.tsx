import { EMPRESA, enlaceWhatsapp, formatoCelular } from "@/lib/empresa";
import EstadoAtencion from "@/components/EstadoAtencion";
import { IconoMail, IconoReloj, IconoTelefono, IconoUbicacion, IconoWhatsapp } from "@/components/Iconos";

type Props = { tel: string; wapp: string; oscuro?: boolean };

/** Bloque de contacto con los mismos datos del pie del presupuesto. */
export default function Contactos({ tel, wapp, oscuro = false }: Props) {
  const c = oscuro
    ? { etiqueta: "text-verde-vivo", texto: "text-white", suave: "text-white/65", linea: "border-white/10", icono: "bg-white/[0.06] text-verde-vivo", hover: "hover:bg-white/5" }
    : { etiqueta: "text-verde", texto: "text-texto", suave: "text-suave", linea: "border-lima", icono: "bg-sel text-verde", hover: "hover:bg-sel/60" };

  const filas = [
    wapp && { icono: <IconoWhatsapp />, titulo: "WhatsApp", valor: formatoCelular(wapp), href: enlaceWhatsapp(wapp), externo: true },
    tel && { icono: <IconoTelefono />, titulo: "Teléfono", valor: formatoCelular(tel), href: `tel:${tel}` },
    { icono: <IconoMail />, titulo: "Email", valor: EMPRESA.email, href: `mailto:${EMPRESA.email}` },
    { icono: <IconoUbicacion />, titulo: "Dirección", valor: EMPRESA.direccion, href: EMPRESA.mapsUrl, externo: true },
    {
      icono: <IconoReloj />,
      titulo: "Horario · lunes a viernes",
      valor: EMPRESA.horarios.map((h) => `${h.desde} a ${h.hasta}`).join(" y "),
    },
  ].filter(Boolean) as { icono: React.ReactNode; titulo: string; valor: string; href?: string; externo?: boolean }[];

  return (
    <section aria-label="Contacto" className={`border-t-2 ${c.linea} pt-5`}>
      <div className="flex items-center justify-between gap-3">
        <h2 className={`font-display text-xs font-extrabold uppercase tracking-widest ${c.etiqueta}`}>Contacto</h2>
        <EstadoAtencion oscuro={oscuro} />
      </div>

      <ul className="-mx-2 mt-2">
        {filas.map((f) => {
          const contenido = (
            <>
              <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${c.icono}`}>{f.icono}</span>
              <span className="min-w-0">
                <span className={`block text-xs ${c.suave}`}>{f.titulo}</span>
                <span className={`block break-words text-[0.95rem] font-medium ${c.texto}`}>{f.valor}</span>
              </span>
            </>
          );
          return (
            <li key={f.titulo}>
              {f.href ? (
                <a
                  href={f.href}
                  {...(f.externo ? { target: "_blank", rel: "noreferrer" } : {})}
                  className={`flex items-center gap-3 rounded-xl px-2 py-2 transition ${c.hover}`}
                >
                  {contenido}
                </a>
              ) : (
                <div className="flex items-center gap-3 px-2 py-2">{contenido}</div>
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
