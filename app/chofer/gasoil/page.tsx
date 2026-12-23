import { Suspense } from "react";
import { supabaseAdmin } from "@/lib/supabaseServer";
import { hoyArgentina } from "@/lib/guardarPedido";
import { camionDelDia, exigirChofer } from "@/lib/chofer";
import FormGasoil, { MisCargas } from "./FormGasoil";

export default function GasoilChofer() {
  return (
    <Suspense fallback={<p className="text-suave">Cargando…</p>}>
      <Contenido />
    </Suspense>
  );
}

async function Contenido() {
  const ch = await exigirChofer();
  const hoy = hoyArgentina();
  const db = supabaseAdmin();
  const camion = await camionDelDia(ch, hoy);
  const [{ data: cargas }, { data: ultimo }, { data: camiones }] = await Promise.all([
    db.from("cargas_gasoil").select("id, fecha, litros, importe, desde_app, camiones(nombre)").eq("chofer_id", ch.id).order("fecha", { ascending: false }).order("creado_en", { ascending: false }).limit(5),
    camion ? db.from("cargas_gasoil").select("km").eq("camion_id", camion.id).not("km", "is", null).order("km", { ascending: false }).limit(1).maybeSingle() : { data: null },
    camion ? { data: [camion] } : db.from("camiones").select("id, nombre").eq("activo", true).order("nombre"),
  ]);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-extrabold uppercase">Cargar gasoil</h1>
        {camion && <p className="text-sm text-suave">{camion.nombre}</p>}
      </div>
      <FormGasoil camiones={camiones ?? []} fijo={camion?.id ?? null} ultimoKm={ultimo?.km ?? null} />
      <MisCargas
        cargas={(cargas ?? []).map((c) => {
          const k = Array.isArray(c.camiones) ? c.camiones[0] : (c.camiones as { nombre: string } | null);
          return { id: c.id, fecha: c.fecha, litros: Number(c.litros), importe: c.importe == null ? null : Number(c.importe), camion: k?.nombre ?? "", borrable: c.desde_app && c.fecha === hoy };
        })}
      />
    </div>
  );
}
