import { Suspense } from "react";
import { exigirChofer } from "@/lib/chofer";
import { claveAvisos } from "@/lib/avisosChofer";
import Avisos from "./Avisos";

export default function AvisosChofer() {
  return (
    <div className="space-y-4">
      <h1 className="font-display text-2xl font-extrabold uppercase">Avisos</h1>
      <Suspense fallback={<p className="text-suave">Cargando…</p>}>
        <Contenido />
      </Suspense>
    </div>
  );
}

async function Contenido() {
  await exigirChofer();
  return <Avisos clave={claveAvisos()} />;
}
