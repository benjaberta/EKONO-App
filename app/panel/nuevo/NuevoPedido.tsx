"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Campo, hoyAR, InputFecha, inputCls, Opciones } from "@/components/Formulario";
import {
  CARGAS, HORARIOS, M3_POR_VOLQUETE, PAGOS, type Pedido, pedidoVacio, type Servicio, SERVICIOS, serviciosOrdenados,
  TIERRAS, TRABAJOS_SUELO, UBICACIONES, validarPaso, soloSuelo } from "@/lib/pedido";
import { pesos } from "@/lib/panel";
import { cargarPedidoManual, type ClienteAnterior, type EstadoInicial, type Origen } from "../actions";
import BuscarCliente from "./BuscarCliente";

const ORIGENES: { id: Origen; titulo: string }[] = [
  { id: "whatsapp", titulo: "WhatsApp" },
  { id: "telefono", titulo: "Teléfono" },
  { id: "presencial", titulo: "En persona" },
];

// Unidad del precio de cada servicio (igual que en el detalle del pedido).
const UNIDAD: Record<Servicio, string> = {
  volquete: "por volquete",
  obrador: "por mes",
  bano: "por baño y por mes",
  tierra: "por volquete de tierra",
  movimiento: "por el trabajo completo",
};

/** Formulario de una sola pantalla para cargar un pedido a mano desde el panel. */
/** Datos de un cliente anterior volcados en el pedido (lo demás queda como está). */
const conCliente = (p: Pedido, c: ClienteAnterior): Pedido => ({
  ...p,
  nombre: c.nombre,
  whatsapp: c.whatsapp,
  tipoCliente: c.tipoCliente,
  razonSocial: c.razonSocial,
  cuit: c.cuit,
  calle: c.calle,
  esSanFrancisco: c.esSanFrancisco,
  localidad: c.localidad,
  indicaciones: c.indicaciones,
  pago: c.pago,
  ubicacionVolquete: c.ubicacionVolquete ?? p.ubicacionVolquete,
});

export default function NuevoPedido({ precioVolquete, cliente }: { precioVolquete: number | null; cliente?: ClienteAnterior | null }) {
  const router = useRouter();
  const [p, setP] = useState<Pedido>(() => {
    const base: Pedido = { ...pedidoVacio, loAntesPosible: true, ubicacionVolquete: "calle" };
    return cliente ? conCliente(base, cliente) : base;
  });
  const [elegido, setElegido] = useState<string | null>(cliente ? cliente.nombre : null);
  const [origen, setOrigen] = useState<Origen>("whatsapp");
  const [estado, setEstado] = useState<EstadoInicial>("entrega_confirmada");
  const [precios, setPrecios] = useState<Partial<Record<Servicio, string>>>({});
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [guardando, startTransition] = useTransition();

  const set = <K extends keyof Pedido>(k: K, v: Pedido[K]) => setP((x) => ({ ...x, [k]: v }));
  const otraObra = () => {
    setP((x) => ({ ...x, calle: "", esSanFrancisco: true, localidad: "", indicaciones: "", latitud: null, longitud: null }));
    setTimeout(() => document.getElementById("calle")?.focus(), 0);
  };
  const tiene = (s: Servicio) => p.servicios.includes(s);
  const alternar = (s: Servicio) => {
    setP((x) => ({ ...x, servicios: x.servicios.includes(s) ? x.servicios.filter((y) => y !== s) : [...x.servicios, s] }));
    // Movimiento de suelo solo: arranca como consulta para llamar; el resto, como entrega confirmada.
    const quedan = p.servicios.includes(s) ? p.servicios.filter((y) => y !== s) : [...p.servicios, s];
    if (soloSuelo(quedan) !== soloSuelo(p.servicios)) setEstado(soloSuelo(quedan) ? "pendiente_de_aprobacion" : "entrega_confirmada");
    // Precio sugerido del volquete para particulares (el mismo que ve el cliente en la app).
    if (s === "volquete" && precioVolquete && p.tipoCliente === "particular" && precios.volquete == null)
      setPrecios((x) => ({ ...x, volquete: String(precioVolquete) }));
  };
  const numero = (s: string | undefined) => (s == null || s.trim() === "" ? null : Number(s.replace(/\./g, "").replace(",", ".")));
  const entero = (s: string) => (s === "" ? 0 : Math.floor(Number(s)));

  const elegidos = serviciosOrdenados(p.servicios);
  const cantidad = (s: Servicio) =>
    s === "volquete" ? p.volquetesCantidad : s === "bano" ? p.banosCantidad * p.banosMeses : s === "obrador" ? p.obradorCantidad * p.obradorMeses : s === "tierra" ? p.tierraCantidad : 1;
  const total = elegidos.length && elegidos.every((s) => numero(precios[s]) != null)
    ? elegidos.reduce((n, s) => n + (numero(precios[s]) ?? 0) * cantidad(s), 0)
    : null;

  const estados: { id: EstadoInicial; titulo: string; desc: string }[] = soloSuelo(p.servicios) ? [
    { id: "pendiente_de_aprobacion", titulo: "Para llamar", desc: "Falta hablar con el cliente o pasarle el precio." },
    { id: "entrega_confirmada", titulo: "Ya hablado, con precio", desc: "Con fecha queda agendado; sin fecha, presupuestado." },
  ] : [
    { id: "entrega_confirmada", titulo: "Entrega confirmada", desc: "Ya está acordado con el cliente." },
    ...(p.pago === "transferencia" ? [{ id: "aprobado_pago_anticipado" as const, titulo: "Aprobado · espera pago", desc: "Falta que transfiera." }] : []),
    { id: "pendiente_de_aprobacion", titulo: "Pendiente", desc: "Falta revisar precio o disponibilidad." },
  ];

  const guardar = () => {
    const e = Object.assign({}, ...["servicio", "detalle", "direccion", "fecha", "pago"].map((paso) => validarPaso(paso, p, hoyAR(), true)));
    for (const s of elegidos) {
      const v = numero(precios[s]);
      if (v != null && (!Number.isFinite(v) || v < 0)) e[`precio_${s}`] = "Precio inválido.";
      else if (v == null && estado !== "pendiente_de_aprobacion") e[`precio_${s}`] = "Cargá el precio (o guardalo como pendiente).";
    }
    setErrores(e);
    if (Object.keys(e).length) {
      setError("Revisá los campos marcados.");
      return;
    }
    setError("");
    const valores = Object.fromEntries(elegidos.flatMap((s) => (numero(precios[s]) == null ? [] : [[s, numero(precios[s])]])));
    startTransition(async () => {
      const r = await cargarPedidoManual(p, origen, estado === "aprobado_pago_anticipado" && p.pago !== "transferencia" ? "entrega_confirmada" : estado, valores);
      if (r.ok) router.push(`/panel/${r.id}`);
      else setError(r.error);
    });
  };

  const seccion = "space-y-4 rounded-xl border border-borde bg-white p-4";
  const titulo = "font-display text-xs font-extrabold uppercase tracking-widest text-verde";
  const num = (id: string, etiqueta: string, valor: number, onChange: (n: number) => void) => (
    <Campo id={id} etiqueta={etiqueta} error={errores[id]}>
      <input id={id} type="number" inputMode="numeric" min={1} max={50} className={inputCls(errores[id])} value={valor || ""}
        onChange={(e) => onChange(entero(e.target.value))} />
    </Campo>
  );
  const precio = (s: Servicio) => (
    <Campo id={`precio_${s}`} etiqueta={`Precio $ ${UNIDAD[s]}`} error={errores[`precio_${s}`]}>
      <input id={`precio_${s}`} inputMode="numeric" className={inputCls(errores[`precio_${s}`])} placeholder="Ej.: 85000"
        value={precios[s] ?? ""} onChange={(e) => setPrecios((x) => ({ ...x, [s]: e.target.value }))} />
    </Campo>
  );

  return (
    <div className="mt-6 grid gap-6 md:grid-cols-2">
      <div className="space-y-6">
        <BuscarCliente
          onElegir={(c) => {
            setP((x) => conCliente(x, c));
            setElegido(c.tipoCliente === "empresa" ? c.razonSocial : c.nombre);
            setErrores({});
          }}
        />
        {elegido && (
          <div role="status" className="-mt-3 space-y-2 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-900">
            <p>
              ✓ Datos de <strong>{elegido}</strong> cargados
              {p.calle ? <> con la dirección <strong>{p.calle}</strong></> : <>, sin dirección</>}.
            </p>
            {p.calle && (
              // Mismo cliente, otra obra: se conservan sus datos y se carga una dirección nueva.
              <button type="button" onClick={otraObra} className="rounded-lg border border-emerald-700/30 bg-white px-3 py-1.5 font-semibold">
                Es para otra obra · cargar otra dirección
              </button>
            )}
          </div>
        )}
        <section className={seccion}>
          <h2 className={titulo}>Cliente</h2>
          <div>
            <p className="mb-2 font-semibold">Entró por</p>
            <Opciones nombre="Entró por" compacto valor={origen} opciones={ORIGENES} onChange={setOrigen} />
          </div>
          <Opciones nombre="Tipo de cliente" compacto valor={p.tipoCliente}
            opciones={[{ id: "particular", titulo: "Particular" }, { id: "empresa", titulo: "Empresa" }]}
            onChange={(v) => setP((x) => ({ ...x, tipoCliente: v, pago: v === "particular" && x.pago === "cuenta_corriente" ? "efectivo" : x.pago }))} />
          {p.tipoCliente === "empresa" && (
            <>
              <Campo id="razonSocial" etiqueta="Razón social" error={errores.razonSocial}>
                <input id="razonSocial" className={inputCls(errores.razonSocial)} value={p.razonSocial} onChange={(e) => set("razonSocial", e.target.value)} />
              </Campo>
              <Campo id="cuit" etiqueta="CUIT" error={errores.cuit}>
                <input id="cuit" inputMode="numeric" className={inputCls(errores.cuit)} placeholder="30-12345678-9" value={p.cuit} onChange={(e) => set("cuit", e.target.value)} />
              </Campo>
            </>
          )}
          <Campo id="nombre" etiqueta="Nombre de quien recibe" error={errores.nombre}>
            <input id="nombre" className={inputCls(errores.nombre)} value={p.nombre} onChange={(e) => set("nombre", e.target.value)} />
          </Campo>
          <Campo id="whatsapp" etiqueta="WhatsApp o teléfono" error={errores.whatsapp}>
            <input id="whatsapp" inputMode="tel" className={inputCls(errores.whatsapp)} placeholder="3564 15-123456" value={p.whatsapp} onChange={(e) => set("whatsapp", e.target.value)} />
          </Campo>
        </section>

        <section className={seccion}>
          <h2 className={titulo}>Dirección y entrega</h2>
          <Campo id="calle" etiqueta="Calle y número" error={errores.calle}>
            <input id="calle" className={inputCls(errores.calle)} value={p.calle} onChange={(e) => set("calle", e.target.value)} />
          </Campo>
          <Opciones nombre="Localidad" compacto valor={p.esSanFrancisco ? "sf" : "otra"}
            opciones={[{ id: "sf", titulo: "San Francisco" }, { id: "otra", titulo: "Otra localidad" }]}
            onChange={(v) => set("esSanFrancisco", v === "sf")} />
          {!p.esSanFrancisco && (
            <Campo id="localidad" etiqueta="Localidad" error={errores.localidad}>
              <input id="localidad" className={inputCls(errores.localidad)} value={p.localidad} onChange={(e) => set("localidad", e.target.value)} />
            </Campo>
          )}
          <Campo id="indicaciones" etiqueta="Indicaciones (opcional)">
            <input id="indicaciones" className={inputCls()} placeholder="Ej.: portón verde" value={p.indicaciones} onChange={(e) => set("indicaciones", e.target.value)} />
          </Campo>
          <Opciones nombre="Cuándo" compacto valor={p.loAntesPosible ? "ya" : "fecha"}
            opciones={[{ id: "ya", titulo: "Lo antes posible" }, { id: "fecha", titulo: "Fecha" }]}
            onChange={(v) => set("loAntesPosible", v === "ya")} />
          {!p.loAntesPosible && (
            <Campo id="fecha" etiqueta="Fecha de entrega" error={errores.fecha}>
              <InputFecha value={p.fecha} onChange={(v) => set("fecha", v)} invalido={!!errores.fecha} conFeriados />
            </Campo>
          )}
          <Campo id="horario" etiqueta="Horario">
            <select id="horario" className={inputCls()} value={p.horario} onChange={(e) => set("horario", e.target.value as Pedido["horario"])}>
              {HORARIOS.map((h) => <option key={h.id} value={h.id}>{h.titulo}</option>)}
            </select>
          </Campo>
        </section>
      </div>

      <div className="space-y-6">
        <section className={seccion}>
          <h2 className={titulo}>Servicios</h2>
          <div className="grid grid-cols-2 gap-2" role="group" aria-label="Servicios">
            {SERVICIOS.map((s) => (
              <button key={s.id} type="button" role="checkbox" aria-checked={tiene(s.id)} onClick={() => alternar(s.id)}
                className={`rounded-xl border px-3 py-3 text-left font-semibold ${tiene(s.id) ? "border-verde bg-sel ring-1 ring-verde" : "border-borde bg-white"}`}>
                {tiene(s.id) ? "✓ " : ""}{s.titulo}
              </button>
            ))}
          </div>
          {errores.servicio && <p role="alert" className="text-sm text-error">{errores.servicio}</p>}

          {tiene("volquete") && (
            <div className="space-y-3 border-t border-borde pt-4">
              <p className="font-bold">Volquete</p>
              {num("volquetesCantidad", "Cantidad", p.volquetesCantidad, (n) => set("volquetesCantidad", n))}
              <Opciones nombre="Carga" compacto valor={p.carga} opciones={CARGAS.map(({ id, titulo }) => ({ id, titulo }))} onChange={(v) => set("carga", v)} error={errores.carga} />
              {p.carga === "otro" && (
                <Campo id="cargaOtro" etiqueta="¿Qué carga?" error={errores.cargaOtro}>
                  <input id="cargaOtro" className={inputCls(errores.cargaOtro)} value={p.cargaOtro} onChange={(e) => set("cargaOtro", e.target.value)} />
                </Campo>
              )}
              <Opciones nombre="Dónde se deja" compacto valor={p.ubicacionVolquete} opciones={UBICACIONES.map(({ id, titulo }) => ({ id, titulo }))}
                onChange={(v) => set("ubicacionVolquete", v)} error={errores.ubicacionVolquete} />
              {precio("volquete")}
            </div>
          )}
          {tiene("obrador") && (
            <div className="space-y-3 border-t border-borde pt-4">
              <p className="font-bold">Obrador</p>
              <div className="grid grid-cols-2 gap-3">
                {num("obradorCantidad", "Cantidad", p.obradorCantidad, (n) => set("obradorCantidad", n))}
                {num("obradorMeses", "Meses", p.obradorMeses, (n) => set("obradorMeses", n))}
              </div>
              {precio("obrador")}
            </div>
          )}
          {tiene("bano") && (
            <div className="space-y-3 border-t border-borde pt-4">
              <p className="font-bold">Baño químico</p>
              <div className="grid grid-cols-2 gap-3">
                {num("banosCantidad", "Cantidad", p.banosCantidad, (n) => set("banosCantidad", n))}
                {num("banosMeses", "Meses", p.banosMeses, (n) => set("banosMeses", n))}
              </div>
              <Opciones nombre="Para" compacto valor={p.esEvento ? "evento" : "obra"}
                opciones={[{ id: "obra", titulo: "Obra" }, { id: "evento", titulo: "Evento" }]} onChange={(v) => set("esEvento", v === "evento")} />
              {precio("bano")}
            </div>
          )}
          {tiene("tierra") && (
            <div className="space-y-3 border-t border-borde pt-4">
              <p className="font-bold">Tierra</p>
              <Opciones nombre="Tipo de tierra" compacto valor={p.tierraTipo} opciones={TIERRAS.map(({ id, titulo }) => ({ id, titulo }))}
                onChange={(v) => set("tierraTipo", v)} error={errores.tierraTipo} />
              {num("tierraCantidad", `Volquetes (${M3_POR_VOLQUETE} m³ c/u)`, p.tierraCantidad, (n) => set("tierraCantidad", n))}
              {precio("tierra")}
            </div>
          )}
          {tiene("movimiento") && (
            <div className="space-y-3 border-t border-borde pt-4">
              <p className="font-bold">Movimiento de suelo</p>
              <Opciones nombre="Trabajo" compacto valor={p.sueloTrabajo} opciones={TRABAJOS_SUELO} onChange={(v) => set("sueloTrabajo", v)} error={errores.sueloTrabajo} />
              <Campo id="sueloM2" etiqueta="m² aproximados (opcional)" error={errores.sueloM2}>
                <input id="sueloM2" inputMode="numeric" className={inputCls(errores.sueloM2)} value={p.sueloM2 ?? ""}
                  onChange={(e) => set("sueloM2", e.target.value === "" ? null : Math.floor(Number(e.target.value)))} />
              </Campo>
              <Campo id="sueloDetalle" etiqueta="Detalle (opcional)">
                <input id="sueloDetalle" className={inputCls()} value={p.sueloDetalle} onChange={(e) => set("sueloDetalle", e.target.value)} />
              </Campo>
              {precio("movimiento")}
            </div>
          )}
        </section>

        <section className={seccion}>
          <h2 className={titulo}>Pago y estado</h2>
          <Opciones nombre="Forma de pago" compacto valor={p.pago}
            opciones={PAGOS.filter((x) => x.id !== "cuenta_corriente" || p.tipoCliente === "empresa").map(({ id, titulo }) => ({ id, titulo }))}
            onChange={(v) => set("pago", v)} error={errores.pago} />
          <div>
            <p className="mb-2 font-semibold">Guardar como</p>
            <Opciones nombre="Guardar como" valor={estados.some((x) => x.id === estado) ? estado : "entrega_confirmada"} opciones={estados} onChange={setEstado} />
          </div>
          <div className="flex items-center justify-between rounded-xl bg-aviso px-4 py-3">
            <span className="font-bold">Total</span>
            <span className="font-display text-lg font-extrabold text-verde">{total == null ? "Falta precio" : pesos(total)}</span>
          </div>
          {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-error">{error}</p>}
          <button type="button" disabled={guardando} onClick={guardar}
            className="w-full rounded-xl bg-verde py-4 font-display font-extrabold uppercase tracking-wide text-white disabled:opacity-50">
            {guardando ? "Guardando…" : "Guardar pedido"}
          </button>
          <p className="text-xs text-suave">No se manda mail. Después de guardar, mandale al cliente el enlace del pedido con &quot;Escribir al cliente&quot;.</p>
        </section>
      </div>
    </div>
  );
}
