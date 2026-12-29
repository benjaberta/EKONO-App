"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { NOMBRE_ITEM, pesos, waCliente } from "@/lib/panel";
import { ACCION, HORARIO, mapaParada, type Parada, cobraEfectivo } from "@/lib/rutas";
import { reportarProblema } from "./actions";
import { agregarEnvio, descartarEnvio, type Envio, haySenal, reintentarEnvio, usePorEnviar } from "./cola";
import { fotoLista } from "./fotos";
import { useEntregasNuevas } from "./nuevas";
import FirmaOrden from "./FirmaOrden";
import Numeros from "./Numeros";
import { type NumerosVolquete, numeroCargado, volquetesParada } from "@/lib/volquetes";
import { mensajeOrden, numeroOrden, rutaOrden, tituloOrden } from "@/lib/orden";

export type ParadaChofer = Parada & { cobrado: number | null; problema: string | null; orden: number | null; /** Números de los volquetes que hay en esa dirección. */ enObra?: string[] };

/** Modo práctica: las mismas pantallas, pero lo que se marca queda solo en la pantalla. */
export type Practica = { hacer: (id: string, cobrado: number | null) => void; problema: (id: string, motivo: string) => void };

const COLOR: Record<string, string> = {
  nuevo: "bg-emerald-100 text-emerald-900",
  recambio: "bg-sky-100 text-sky-900",
  retiro: "bg-amber-100 text-amber-900",
};
const hecha = (p: Parada) => p.estado === "entregado" || p.estado === "retirado";
const MOTIVOS = ["No había nadie", "El acceso estaba cerrado", "No había lugar", "El cliente lo canceló"];

export default function Paradas({ paradas, soloVer, fecha, base, practica }: { paradas: ParadaChofer[]; soloVer: boolean; fecha: string; base: string; practica?: Practica }) {
  const porEnviar = usePorEnviar();
  const envioDe = (p: Parada) => (soloVer || practica ? undefined : porEnviar.find((e) => e.id === p.id));
  const hechas = paradas.filter((p) => hecha(p) || (envioDe(p) && !envioDe(p)!.error)).length;
  // Adelante lo que falta (al final lo que no se pudo), después lo hecho. El número es el de la hoja.
  const lugar = (p: ParadaChofer) => (hecha(p) ? 3 : envioDe(p) && !envioDe(p)!.error ? 2 : p.problema ? 1 : 0);
  const orden = soloVer ? paradas : [...paradas].sort((a, b) => lugar(a) - lugar(b));
  const proxima = !soloVer && orden.length && lugar(orden[0]) < 2 ? orden[0].id : null;
  const rendir = paradas.reduce((n, p) => n + (hecha(p) ? (p.cobrado ?? 0) : (envioDe(p)?.cobrado ?? 0)), 0);
  const { nuevas, marcarVistas } = useEntregasNuevas(paradas.map((p) => p.id), fecha, !soloVer && !practica);
  if (!paradas.length)
    return <p className="rounded-2xl border border-dashed border-borde bg-white p-5 text-center text-suave">{soloVer ? "Todavía no hay entregas para mañana." : "No tenés entregas por ahora. Si te agregan alguna, aparece acá sola."}</p>;
  return (
    <div className="space-y-3">
      {nuevas.length > 0 && (
        <div role="status" className="flex items-center justify-between gap-3 rounded-2xl border-2 border-amber-400 bg-amber-50 p-4">
          <button type="button" onClick={() => document.getElementById(`entrega-${nuevas[0]}`)?.scrollIntoView({ behavior: "smooth", block: "center" })} className="text-left font-bold">
            🔔 Te {nuevas.length === 1 ? "sumaron 1 parada nueva" : `sumaron ${nuevas.length} paradas nuevas`}
            <span className="block text-sm font-semibold text-verde underline">Ver</span>
          </button>
          <button type="button" onClick={marcarVistas} className="shrink-0 rounded-xl bg-verde px-4 py-2.5 text-sm font-bold text-white">
            Entendido
          </button>
        </div>
      )}
      {!soloVer && (
        <div>
          <div className="flex justify-between text-sm font-semibold">
            <span>{hechas === paradas.length ? "¡Terminaste! 🎉" : `Hechas ${hechas} de ${paradas.length}`}</span>
          </div>
          <div className="mt-1 h-2 overflow-hidden rounded-full bg-white">
            <div className="h-full rounded-full bg-verde transition-all" style={{ width: `${(hechas / paradas.length) * 100}%` }} />
          </div>
        </div>
      )}
      {!soloVer && rendir > 0 && (
        <p className="flex items-baseline justify-between gap-3 rounded-2xl border border-borde bg-white px-4 py-3">
          <span className="font-semibold">💵 Tenés que rendir</span>
          <span className="font-display text-2xl font-extrabold">{pesos(rendir)}</span>
        </p>
      )}
      <ol className="space-y-3">
        {orden.map((p) => (
          <Tarjeta key={p.id} p={p} n={paradas.indexOf(p) + 1} proxima={p.id === proxima} soloVer={soloVer} envio={envioDe(p)} nueva={nuevas.includes(p.id)} base={base} practica={practica} />
        ))}
      </ol>
    </div>
  );
}

function Tarjeta({ p, n, proxima, soloVer, envio, nueva, base, practica }: { p: ParadaChofer; envio?: Envio; n: number; proxima: boolean; soloVer: boolean; nueva: boolean; base: string; practica?: Practica }) {
  const router = useRouter();
  const [pendiente, empezar] = useTransition();
  const [paso, setPaso] = useState<"" | "cobro" | "firma" | "retiro" | "problema">("");
  const [abierta, setAbierta] = useState(false); // las que no son la próxima se abren al tocarlas
  const [aviso, setAviso] = useState(""); // solo en práctica: qué haría el botón de verdad
  // Lo cobrado se elige antes de firmar la orden.
  const [cobrado, setCobrado] = useState<number | null>(null);
  const [monto, setMonto] = useState(p.total != null ? String(p.total) : "");
  const [motivo, setMotivo] = useState("");
  const [error, setError] = useState("");
  // El número pintado de cada volquete que deja o se lleva. Si ya se sabe cuál está ahí, viene puesto.
  const cuantos = volquetesParada(p.tipo, p.items);
  const conocidos = p.enObra ?? [];
  const [numeros, setNumeros] = useState<NumerosVolquete>(() => ({
    deja: Array(cuantos.deja).fill(""),
    lleva: conocidos.length === cuantos.lleva ? [...conocidos] : Array(cuantos.lleva).fill(""),
  }));
  const conNumeros = [...numeros.deja, ...numeros.lleva].every(numeroCargado);
  const pedirNumeros = (
    <>
      <Numeros titulo={p.tipo === "recambio" ? "El que dejás" : "Número del volquete"} valores={numeros.deja} onCambio={(deja) => setNumeros((n) => ({ ...n, deja }))} />
      <Numeros titulo={p.tipo === "recambio" ? "El que te llevás" : "Número del volquete que te llevás"} valores={numeros.lleva} conocidos={conocidos} onCambio={(lleva) => setNumeros((n) => ({ ...n, lleva }))} />
    </>
  );
  const listo = hecha(p);
  const efectivo = cobraEfectivo(p);
  const esRetiro = p.tipo === "retiro";
  const verbo = esRetiro ? "Retirado" : "Entregado";
  const que = p.items.map((it) => `${it.cantidad > 1 ? `${it.cantidad}× ` : ""}${NOMBRE_ITEM[it.servicio] ?? it.servicio}`).join(" + ");
  // WhatsApp al cliente con la orden (se arma antes: el enlace no depende del número).
  const waOrden = (firmado: boolean) => (practica ? "#" : `https://wa.me/${waCliente(p.whatsapp)}?text=${encodeURIComponent(mensajeOrden(base, p, firmado))}`);

  const correr = (f: () => Promise<{ ok: boolean; error?: string }>) =>
    empezar(async () => {
      setError("");
      try {
        const r = await f();
        if (!r.ok) setError(r.error ?? "No se pudo guardar.");
        else setPaso("");
      } catch {
        return setError("No hay señal. Probá de nuevo en un rato o llamá a la oficina.");
      }
      if (await haySenal()) router.refresh();
    });

  // La entrega se guarda primero en el celular y de ahí se manda: sin señal no se pierde.
  const hacer = (cobro: number | null, orden: Envio["orden"], conFoto = false) => {
    if (practica) {
      setPaso("");
      return practica.hacer(p.id, cobro);
    }
    if (conFoto) fotoLista(p.id);
    agregarEnvio({ id: p.id, codigo: p.codigo, direccion: p.direccion, cobrado: cobro, orden, volquetes: numeros, hechoEn: new Date().toISOString() });
    setPaso("");
  };
  const avisar = () => {
    if (!practica) return correr(() => reportarProblema(p.id, motivo));
    setPaso("");
    practica.problema(p.id, motivo.trim());
  };
  /** En práctica no se llama ni se escribe a nadie: se cuenta qué pasaría. */
  const enPractica = (texto: string) => (practica ? (e: React.MouseEvent) => (e.preventDefault(), setAviso(texto)) : undefined);
  const guardada = !!envio && !envio.error;

  // Con un paso empezado no se cierra, aunque la oficina cambie el orden.
  const desplegada = proxima || soloVer || abierta || paso !== "";

  const boton = "flex-1 whitespace-nowrap rounded-xl border border-borde bg-white px-2 py-3 text-center text-sm font-bold";

  // Hecha: una línea. Al tocarla se ve la orden.
  if (listo)
    return (
      <li id={`entrega-${p.id}`} className="scroll-mt-4 rounded-2xl border border-emerald-200 bg-white">
        <details open={!!practica && !esRetiro}>
          <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-3 [&::-webkit-details-marker]:hidden">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-verde text-sm font-bold text-white">✓</span>
            <span className="min-w-0 flex-1 truncate font-semibold">{p.direccion}</span>
            <span className="shrink-0 text-sm font-bold text-suave">{efectivo ? (p.cobrado != null ? pesos(p.cobrado) : "No cobraste") : verbo}</span>
          </summary>
          <div className="space-y-1 border-t border-borde px-4 py-3 text-sm">
            <p className="font-semibold">{que} · {p.nombre}</p>
            {practica && !esRetiro && <p>Con un pedido real, acá se abre WhatsApp con la orden lista: solo tocás Enviar.</p>}
            {p.orden != null && (
              <p className="flex flex-wrap items-center gap-x-4 gap-y-1 font-bold">
                <span className="text-suave">{tituloOrden(p.tipo)} Nº {numeroOrden(p.orden)}</span>
                <a href={rutaOrden(p.codigo)} target="_blank" rel="noreferrer" className="py-1 text-verde underline">Ver</a>
                <a href={waOrden(false)} target="_blank" rel="noreferrer" className="py-1 text-verde underline">Volver a mandar</a>
              </p>
            )}
          </div>
        </details>
      </li>
    );

  return (
    <li id={`entrega-${p.id}`} className={`scroll-mt-4 rounded-2xl border bg-white p-4 ${p.problema ? "border-red-300" : nueva ? "border-2 border-amber-400" : proxima ? "border-2 border-verde" : "border-borde"}`}>
      <div className="flex items-start gap-3">
        <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full font-bold ${proxima ? "bg-verde text-white" : "bg-[#f5f8f5]"}`}>{n}</span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            {proxima && <span className="w-full font-display text-xs font-extrabold uppercase tracking-widest text-verde">Próxima</span>}
            {nueva && <span className="rounded-md bg-amber-400 px-2 py-0.5 text-xs font-extrabold tracking-wide text-amber-950">NUEVA</span>}
            <span className={`rounded-md px-2 py-0.5 text-xs font-extrabold tracking-wide ${COLOR[p.tipo] ?? COLOR.nuevo}`}>{ACCION[p.tipo] ?? "ENTREGA"}</span>
            <span className="font-bold">{que}</span>
          </div>
          <p className={`mt-1 font-semibold leading-snug ${proxima ? "text-2xl" : "text-lg"}`}>{p.direccion}{p.localidad && p.localidad !== "San Francisco" ? `, ${p.localidad}` : ""}</p>
          {p.indicaciones && <p className="mt-0.5 font-medium">{p.indicaciones}</p>}
          <p className="mt-1 text-texto/80">
            {p.nombre}
            {p.ubicacionVolquete ? ` · ${p.ubicacionVolquete === "calle" ? "en la calle" : "adentro del terreno"}` : ""}
            {HORARIO[p.horario] ? ` · ${HORARIO[p.horario]}` : ""}
          </p>
          {efectivo ? (
            <div className="mt-2 rounded-xl border-2 border-amber-400 bg-amber-50 px-3 py-2 text-amber-950">
              <p className="text-xs font-extrabold uppercase tracking-widest">💵 Cobrar al {esRetiro ? "retirar" : "entregar"}</p>
              <p className="font-display text-2xl font-extrabold">{p.total != null ? pesos(p.total) : "Preguntá el monto"}</p>
              <p className="text-xs font-semibold">en efectivo</p>
            </div>
          ) : (
            <div className="mt-2 rounded-xl border-2 border-emerald-300 bg-emerald-50 px-3 py-2 text-emerald-900">
              <p className="text-xs font-extrabold uppercase tracking-widest">✅ No cobrar</p>
              <p className="text-sm font-semibold">{p.formaPago === "transferencia" ? "Paga por transferencia" : p.formaPago === "efectivo" ? "Sin cargo" : "Cuenta corriente"}</p>
            </div>
          )}
          {p.problema && <p className="mt-2 text-sm font-semibold text-red-700">Avisaste: {p.problema.replace(/^[^:]*:\s*/, "")}</p>}
        </div>
      </div>

      {guardada && (
        <p className="mt-3 rounded-lg bg-sky-50 px-3 py-2 text-sm font-bold text-sky-950">✓ {verbo} · guardado en el celular, enviando a la oficina…</p>
      )}
      {envio?.error && (
        <div role="alert" className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">
          <p className="font-bold">No se pudo guardar: {envio.error}</p>
          <div className="mt-1 flex gap-4 font-bold">
            <button type="button" onClick={() => reintentarEnvio(p.id)}>Reintentar</button>
            <button type="button" onClick={() => descartarEnvio(p.id)} className="text-suave">Cargarla de nuevo</button>
          </div>
        </div>
      )}

      {!envio && !desplegada && (
        <button type="button" onClick={() => setAbierta(true)} className="mt-3 w-full rounded-xl border border-borde py-2.5 text-sm font-bold">
          Hacer esta ahora
        </button>
      )}
      {!envio && desplegada && (
        <>
          <div className="mt-3 flex flex-wrap gap-2">
            <a href={mapaParada(p)} target="_blank" rel="noreferrer" className={`${boton} basis-full`}>📍 Cómo llegar</a>
            <a href={practica ? "#" : `tel:+${waCliente(p.whatsapp)}`} onClick={enPractica("Con un pedido real, este botón llama al cliente.")} className={boton}>📞 Llamar</a>
            <a href={practica ? "#" : `https://wa.me/${waCliente(p.whatsapp)}`} onClick={enPractica("Con un pedido real, este botón abre el WhatsApp del cliente.")} target="_blank" rel="noreferrer" className={boton}>💬 WhatsApp</a>
          </div>
          {aviso && <p role="status" className="mt-2 rounded-lg bg-sky-50 px-3 py-2 text-sm font-semibold text-sky-950">{aviso}</p>}

          {!soloVer && paso === "" && (
            <div className="mt-3 flex gap-2">
              <button
                type="button"
                disabled={pendiente}
                onClick={() => (efectivo ? setPaso("cobro") : esRetiro ? setPaso("retiro") : setPaso("firma"))}
                className="flex-[2] rounded-xl bg-verde px-4 py-3.5 font-display font-extrabold uppercase tracking-wide text-white disabled:opacity-50"
              >
                ✓ {verbo}
              </button>
              <button type="button" onClick={() => setPaso("problema")} className="flex-1 rounded-xl border border-red-300 px-3 py-3 text-sm font-bold text-red-700">
                No se pudo
              </button>
            </div>
          )}

          {paso === "cobro" && (
            <div className="mt-3 space-y-2 rounded-xl bg-amber-50 p-3">
              <p className="font-bold">¿Cuánto cobraste en efectivo?</p>
              <div className="flex items-center gap-2">
                <span className="text-lg font-bold">$</span>
                <input
                  inputMode="numeric"
                  value={monto}
                  onChange={(e) => setMonto(e.target.value.replace(/\D/g, ""))}
                  className="w-full rounded-lg border border-borde bg-white px-3 py-3 text-lg font-bold"
                  aria-label="Monto cobrado"
                />
              </div>
              <button type="button" disabled={pendiente || !monto} onClick={() => (setCobrado(Number(monto)), setPaso(esRetiro ? "retiro" : "firma"))} className="w-full rounded-xl bg-verde px-4 py-3.5 font-display font-extrabold uppercase tracking-wide text-white disabled:opacity-50">
                Cobré {monto ? pesos(Number(monto)) : ""} · {verbo}
              </button>
              <div className="flex justify-between text-sm font-semibold">
                <button type="button" disabled={pendiente} onClick={() => (setCobrado(null), setPaso(esRetiro ? "retiro" : "firma"))} className="text-suave">{verbo}, pero no cobré</button>
                <button type="button" onClick={() => setPaso("")} className="text-suave">Volver</button>
              </div>
            </div>
          )}

          {paso === "retiro" && (
            <div className="mt-3 space-y-2 rounded-xl bg-[#f5f8f5] p-3">
              <p className="font-bold">¿Ya cargaste {cuantos.lleva === 1 && p.items.length === 1 ? "el volquete" : cuantos.lleva > 1 && p.items.length === 1 ? `los ${cuantos.lleva} volquetes` : que} en el camión?</p>
              {pedirNumeros}
              <button type="button" disabled={!conNumeros} onClick={() => hacer(efectivo ? cobrado : null, null)} className="disabled:opacity-50 w-full rounded-xl bg-verde px-4 py-3.5 font-display font-extrabold uppercase tracking-wide text-white">
                Sí, retirado
              </button>
              <button type="button" onClick={() => setPaso("")} className="w-full py-2 text-sm font-semibold text-suave">Todavía no</button>
            </div>
          )}

          {paso === "firma" && (
            <FirmaOrden
              p={p}
              verbo={verbo}
              numeros={pedirNumeros}
              conNumeros={conNumeros}
              pendiente={pendiente}
              whatsapp={waOrden}
              practica={!!practica}
              onConfirmar={(orden, conFoto) => hacer(efectivo ? cobrado : null, orden, conFoto)}
              onVolver={() => setPaso(efectivo ? "cobro" : "")}
            />
          )}

          {paso === "problema" && (
            <div className="mt-3 space-y-2 rounded-xl bg-red-50 p-3">
              <p className="font-bold">¿Qué pasó?</p>
              <div className="flex flex-wrap gap-2">
                {MOTIVOS.map((m) => (
                  <button key={m} type="button" onClick={() => setMotivo(m)} className={`rounded-full border px-3 py-1.5 text-sm font-semibold ${motivo === m ? "border-red-700 bg-red-700 text-white" : "border-red-200 bg-white"}`}>
                    {m}
                  </button>
                ))}
              </div>
              <input value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="U otra cosa…" maxLength={280} className="w-full rounded-lg border border-borde bg-white px-3 py-2.5" aria-label="Qué pasó" />
              <button type="button" disabled={pendiente || motivo.trim().length < 3} onClick={avisar} className="w-full rounded-xl bg-red-700 px-4 py-3 font-bold text-white disabled:opacity-50">
                Avisar a la oficina
              </button>
              <button type="button" onClick={() => setPaso("")} className="w-full text-sm font-semibold text-suave">Volver</button>
            </div>
          )}
          {error && <p role="alert" className="mt-2 text-sm font-semibold text-red-700">{error}</p>}
        </>
      )}
    </li>
  );
}
