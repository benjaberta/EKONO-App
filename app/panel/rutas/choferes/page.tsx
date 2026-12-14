import { Suspense } from "react";
import Link from "next/link";
import { supabaseAdmin } from "@/lib/supabaseServer";
import { exigirSesion } from "@/lib/sesion";
import Equipo from "./Equipo";

export default function ChoferesPage() {
  return (
    <Suspense fallback={<p className="text-suave">Cargando…</p>}>
      <Contenido />
    </Suspense>
  );
}

async function Contenido() {
  await exigirSesion();
  const db = supabaseAdmin();
  const [{ data: camiones }, { data: choferes }] = await Promise.all([
    db.from("camiones").select("id, nombre, activo").order("orden").order("creado_en"),
    db.from("choferes").select("id, nombre, whatsapp, camion_habitual_id, activo, acceso_creado_en").order("creado_en"),
  ]);
  return (
    <div className="space-y-6">
      <div>
        <Link href="/panel/rutas" className="text-sm font-semibold text-verde">← Hojas de ruta</Link>
        <h1 className="mt-2 font-display text-2xl font-extrabold uppercase">Choferes y camiones</h1>
        <p className="mt-1 text-sm text-suave">Se cargan una sola vez. Cada chofer tiene su camión de siempre; el día que cambia, se ajusta en la hoja de ruta.</p>
      </div>
      <Equipo
        camiones={(camiones ?? []).map((c) => ({ id: c.id, nombre: c.nombre, activo: c.activo }))}
        choferes={(choferes ?? []).map((c) => ({ id: c.id, nombre: c.nombre, whatsapp: c.whatsapp, camionHabitualId: c.camion_habitual_id, activo: c.activo, accesoDesde: c.acceso_creado_en }))}
      />
    </div>
  );
}
