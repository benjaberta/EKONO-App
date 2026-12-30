import type { Metadata } from "next";
import { Suspense } from "react";
import PedidoWizard from "@/components/PedidoWizard";
import { datosParaPedir, exigirEmpresa } from "@/lib/portal";

export const metadata: Metadata = { title: "Hacer un pedido · EKONO", robots: { index: false, follow: false } };

export default function PedirEmpresa() {
  return (
    <div className="md:mx-auto md:w-[440px] md:py-10">
      <Suspense fallback={<p className="min-h-dvh bg-white p-5 text-suave md:min-h-0 md:rounded-3xl">Cargando tus datos…</p>}>
        <Contenido />
      </Suspense>
    </div>
  );
}

async function Contenido() {
  const e = await exigirEmpresa();
  return <PedidoWizard tel={process.env.EKONO_TEL ?? ""} wapp={process.env.EKONO_WAPP ?? ""} empresa={await datosParaPedir(e)} />;
}
