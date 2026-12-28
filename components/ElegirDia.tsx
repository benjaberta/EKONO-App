"use client";

import { useState } from "react";
import { Campo, hoyAR, InputFecha, Opciones } from "@/components/Formulario";
import { enlaceWhatsapp } from "@/lib/empresa";
import { feriado } from "@/lib/feriados";
import { sumarDias } from "@/lib/panel";
import { diaSemana } from "@/lib/pedido";

const DIAS_CORTOS = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];

/** Los próximos 4 días de entrega (sin domingos ni feriados), como botones: "Mañana", "Mié 23"… */
function proximosDias(hoy: string) {
  const dias: { id: string; titulo: string; desc?: string }[] = [];
  for (let n = 1; dias.length < 4 && n < 14; n++) {
    const f = sumarDias(hoy, n);
    const ds = diaSemana(f);
    if (ds === 0 || feriado(f)) continue;
    const nro = Number(f.slice(8));
    dias.push({
      id: f,
      titulo: n === 1 ? `Mañana ${DIAS_CORTOS[ds].toLowerCase()} ${nro}` : `${DIAS_CORTOS[ds]} ${nro}`,
      desc: ds === 6 ? "Solo a la mañana" : undefined,
    });
  }
  return dias;
}

/** El día, con botones para los próximos y "Otro día…". Hoy no se ofrece: lo decide EKONO según el camión, por WhatsApp. */
export default function ElegirDia({ fecha, etiqueta, error, wapp, onChange }: {
  fecha: string;
  etiqueta: string;
  error?: string;
  wapp: string;
  onChange: (fecha: string) => void;
}) {
  const dias = proximosDias(hoyAR());
  const [otro, setOtro] = useState(() => !!fecha && !dias.some((d) => d.id === fecha));
  return (
    <div className="space-y-3">
      <Opciones
        nombre={etiqueta}
        compacto
        valor={otro ? "otro" : dias.some((d) => d.id === fecha) ? fecha : null}
        opciones={[...dias, { id: "otro", titulo: "Otro día…" }]}
        error={otro ? undefined : error}
        onChange={(v) => {
          setOtro(v === "otro");
          onChange(v === "otro" ? "" : v);
        }}
      />
      {otro && (
        <Campo id="fecha" etiqueta={etiqueta} error={error}>
          <InputFecha value={fecha} onChange={onChange} invalido={!!error} desdeManana />
        </Campo>
      )}
      {wapp && (
        <p className="text-sm text-suave">
          ¿Lo necesitás hoy?{" "}
          <a href={enlaceWhatsapp(wapp, "Hola EKONO, necesito un servicio para hoy. ¿Tienen lugar?")} target="_blank" rel="noreferrer" className="font-semibold text-verde underline">
            Escribinos por WhatsApp
          </a>
        </p>
      )}
    </div>
  );
}
