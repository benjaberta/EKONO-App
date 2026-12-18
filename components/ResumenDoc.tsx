import { EMPRESA } from "@/lib/empresa";
import { type Linea, nombrePeriodo } from "@/lib/cuenta";
import { pesos } from "@/lib/panel";
import Logo from "@/components/Logo";

/** Resumen de cuenta listo para imprimir o guardar en PDF (el mismo formato de siempre). */
export default function ResumenDoc({
  cliente,
  cuit,
  periodo,
  numero,
  emitido,
  lineas,
  total,
}: {
  cliente: string;
  cuit: string;
  periodo: string;
  numero: number;
  emitido: string | null;
  lineas: Linea[];
  total: number;
}) {
  const fecha = emitido
    ? new Date(emitido).toLocaleDateString("es-AR", { timeZone: "America/Argentina/Buenos_Aires", day: "2-digit", month: "2-digit", year: "numeric" })
    : "Borrador";
  const th = "px-2 py-2 text-left text-[11px] font-bold uppercase tracking-wide";
  return (
    <article className="overflow-hidden rounded-2xl border border-borde bg-white print:rounded-none print:border-0">
      <header className="flex items-center justify-between gap-3 bg-verde px-5 py-4 text-white print:bg-white print:text-verde">
        <Logo className="h-10 w-auto" />
        <div className="text-right">
          <p className="font-display text-sm font-extrabold uppercase tracking-wide">Resumen de cuenta</p>
          <p className="font-mono text-sm">Nº {String(numero).padStart(6, "0")}</p>
        </div>
      </header>
      <div className="space-y-4 p-5">
        <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
          <div className="col-span-2 sm:col-span-1">
            <dt className="text-xs font-bold uppercase tracking-widest text-suave">Cliente</dt>
            <dd className="font-semibold">{cliente}</dd>
            <dd className="text-suave">CUIT {cuit.replace(/^(\d{2})(\d{8})(\d)$/, "$1-$2-$3")}</dd>
          </div>
          <div>
            <dt className="text-xs font-bold uppercase tracking-widest text-suave">Período</dt>
            <dd className="font-semibold capitalize">{nombrePeriodo(periodo)}</dd>
          </div>
          <div>
            <dt className="text-xs font-bold uppercase tracking-widest text-suave">Fecha de emisión</dt>
            <dd className="font-semibold">{fecha}</dd>
          </div>
        </dl>
        <p className="text-sm">De nuestra consideración: adjuntamos el detalle de los servicios realizados durante el período indicado.</p>
        {/* En el celular, una tarjeta por línea; en la compu y al imprimir, la tabla. */}
        <ul className="space-y-2 sm:hidden print:hidden">
          {lineas.map((l, i) => (
            <li key={i} className="rounded-xl bg-fondo p-3 text-sm">
              <div className="flex justify-between gap-3">
                <span className="font-semibold">{l.cantidad} × {l.concepto}</span>
                <strong className="whitespace-nowrap">{pesos(l.importe)}</strong>
              </div>
              <p className="text-suave">{l.domicilio}</p>
              <p className="text-xs text-suave">{l.fechas} · {pesos(l.precio)} c/u</p>
            </li>
          ))}
        </ul>
        <div className="hidden overflow-x-auto sm:block print:block">
          <table className="w-full min-w-[560px] border-collapse text-sm">
            <thead className="bg-sel text-verde">
              <tr>
                <th className={th}>Domicilio</th>
                <th className={th}>Concepto</th>
                <th className={`${th} text-right`}>Cant.</th>
                <th className={th}>Fecha(s)</th>
                <th className={`${th} text-right`}>Precio unit.</th>
                <th className={`${th} text-right`}>Importe</th>
              </tr>
            </thead>
            <tbody>
              {lineas.map((l, i) => (
                <tr key={i} className="border-b border-borde align-top">
                  <td className="px-2 py-2">{l.domicilio}</td>
                  <td className="px-2 py-2">{l.concepto}</td>
                  <td className="px-2 py-2 text-right">{l.cantidad}</td>
                  <td className="px-2 py-2 text-xs">{l.fechas}</td>
                  <td className="px-2 py-2 text-right whitespace-nowrap">{pesos(l.precio)}</td>
                  <td className="px-2 py-2 text-right font-semibold whitespace-nowrap">{pesos(l.importe)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="flex justify-end">
          <p className="rounded-xl bg-aviso px-4 py-2 font-display text-lg font-extrabold">TOTAL: {pesos(total)}</p>
        </div>
        <footer className="border-t border-borde pt-3 text-sm">
          <p>Estamos a su entera disposición. Atentamente,</p>
          <p className="mt-2 font-bold">{EMPRESA.razonSocial}</p>
          <p className="text-suave">EKONO · {EMPRESA.direccion}</p>
        </footer>
      </div>
    </article>
  );
}
