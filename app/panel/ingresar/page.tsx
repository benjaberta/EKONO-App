import FormIngreso from "./FormIngreso";

export default function IngresarPage() {
  return (
    <div className="mx-auto mt-10 max-w-sm rounded-2xl border border-borde bg-white p-6 shadow-sm">
      <h1 className="font-display text-2xl font-extrabold uppercase">Ingresar</h1>
      <p className="mt-1 text-suave">Panel interno de pedidos.</p>
      <FormIngreso />
    </div>
  );
}
