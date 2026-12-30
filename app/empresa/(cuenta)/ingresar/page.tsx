import { Suspense } from "react";
import FormCodigo from "./FormCodigo";

export default function IngresarEmpresa({ searchParams }: PageProps<"/empresa/ingresar">) {
  return (
    <div className="mt-6 rounded-2xl border border-borde bg-white p-6">
      <h1 className="font-display text-2xl font-extrabold uppercase">Ingresar</h1>
      <p className="mt-1 text-suave">
        Abrí el enlace que te mandó EKONO por WhatsApp, o escribí acá el código que viene en el mensaje.
      </p>
      <Suspense>
        <FormCodigo searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
