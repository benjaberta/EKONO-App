"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { crearPedido, crearPedidoEmpresa } from "@/app/actions";
import Link from "next/link";
import GuardarEnlace from "@/components/GuardarEnlace";
import Logo from "@/components/Logo";
import VolqueteLleno, { guardarVolquete } from "@/components/VolqueteLleno";
import { deQuien } from "@/lib/cliente";
import { enlaceWhatsapp } from "@/lib/empresa";
import { IconoAtras, IconoTelefono, IconoUbicacion, IconoWhatsapp } from "@/components/Iconos";
import type { PreciosPublicos } from "@/lib/tarifas";
import { pesos } from "@/lib/panel";
import { ahorroCombo, TITULO_COMBO } from "@/lib/combo";
import ElegirDia from "@/components/ElegirDia";
import { Falta, irAlQueFalta, Campo, fechaLarga, hoyAR, inputCls, Opciones } from "@/components/Formulario";
import {
  type Pedido,
  type Direccion,
  type EmpresaPedido,
  pedidoVacio,
  SERVICIOS,
  CARGAS,
  TIERRAS,
  HORARIOS,
  PAGOS,
  LUGARES_FINDE,
  diaSemana,
  avisoFinde,
  nombreLugarFinde,
  serviciosOrdenados,
  nombreServicio,
  type Servicio,
  necesitaDetalle,
  validarPaso,
  nombreServicios,
  nombreHorario,
  nombrePago,
  lineasPedido,
  M3_POR_VOLQUETE,
  MAX_MESES,
  UBICACIONES,
  PROHIBIDOS,
  TRABAJOS_SUELO,
  MAX_M2,
  nombreTrabajoSuelo,
  soloSuelo,
} from "@/lib/pedido";

type Props = { tel: string; wapp: string; precios?: PreciosPublicos; pie?: React.ReactNode; empresa?: EmpresaPedido };
type PasoId = "servicio" | "detalle" | "direccion" | "fecha" | "pago" | "resumen" | "contacto";


// Datos que se recuerdan en el celular para el próximo pedido (nunca salen del dispositivo).
const CLAVE_DATOS = "ekono:cliente";
const CAMPOS_RECORDADOS = ["nombre", "whatsapp", "tipoCliente", "razonSocial", "cuit", "pago", "calle", "esSanFrancisco", "localidad", "indicaciones"] as const;
type Recordados = Partial<Pick<Pedido, (typeof CAMPOS_RECORDADOS)[number]>>;

function leerRecordados(): Recordados | null {
  try {
    const crudo = JSON.parse(localStorage.getItem(CLAVE_DATOS) ?? "null");
    if (!crudo || typeof crudo !== "object") return null;
    const r: Record<string, unknown> = {};
    for (const k of CAMPOS_RECORDADOS) if (typeof crudo[k] === typeof pedidoVacio[k]) r[k] = crudo[k];
    return Object.keys(r).length ? (r as Recordados) : null;
  } catch {
    return null;
  }
}

// El último pedido completo (sin la fecha), para "Repetir tu último pedido".
const CLAVE_ULTIMO = "ekono:ultimo";
const SIN_REPETIR = new Set<keyof Pedido>(["fecha", "loAntesPosible", "lugarFinde"]);
const IDS_SERVICIO = new Set<string>(SERVICIOS.map((x) => x.id));

function leerUltimo(): Pedido | null {
  try {
    const crudo = JSON.parse(localStorage.getItem(CLAVE_ULTIMO) ?? "null");
    if (!crudo || typeof crudo !== "object") return null;
    if (!Array.isArray(crudo.servicios) || !crudo.servicios.length || !crudo.servicios.every((x: unknown) => typeof x === "string" && IDS_SERVICIO.has(x))) return null;
    if (soloSuelo(crudo.servicios)) return null; // una consulta de suelo no se repite
    if (typeof crudo.calle !== "string" || !crudo.calle.trim()) return null;
    const r: Record<string, unknown> = { ...pedidoVacio };
    for (const k of Object.keys(pedidoVacio) as (keyof Pedido)[]) {
      if (SIN_REPETIR.has(k) || !(k in crudo)) continue;
      const base = pedidoVacio[k], v = crudo[k];
      // Los campos que arrancan en null aceptan null, texto o número.
      if (base === null ? v === null || typeof v === "string" || typeof v === "number" : typeof v === typeof base) r[k] = v;
    }
    return r as Pedido;
  } catch {
    return null;
  }
}

// Últimas obras usadas desde este celular (con su punto en el mapa), para elegirlas con un toque.
const CLAVE_DIRECCIONES = "ekono:direcciones";
const MAX_DIRECCIONES = 4;
const mismaDireccion = (a: Pick<Pedido, "calle" | "localidad">, b: Pick<Pedido, "calle" | "localidad">) =>
  a.calle.trim().toLowerCase() === b.calle.trim().toLowerCase() && a.localidad.trim().toLowerCase() === b.localidad.trim().toLowerCase();

function leerDirecciones(): Direccion[] {
  try {
    const crudo = JSON.parse(localStorage.getItem(CLAVE_DIRECCIONES) ?? "[]");
    if (!Array.isArray(crudo)) return [];
    return crudo
      .filter((d) => d && typeof d.calle === "string" && d.calle.trim() && typeof d.esSanFrancisco === "boolean")
      .map((d) => ({
        calle: d.calle,
        esSanFrancisco: d.esSanFrancisco,
        localidad: typeof d.localidad === "string" ? d.localidad : "",
        indicaciones: typeof d.indicaciones === "string" ? d.indicaciones : "",
        latitud: typeof d.latitud === "number" ? d.latitud : null,
        longitud: typeof d.longitud === "number" ? d.longitud : null,
      }))
      .slice(0, MAX_DIRECCIONES);
  } catch {
    return [];
  }
}

function guardarRecordados(p: Pedido) {
  try {
    const nueva: Direccion = { calle: p.calle, esSanFrancisco: p.esSanFrancisco, localidad: p.localidad, indicaciones: p.indicaciones, latitud: p.latitud, longitud: p.longitud };
    localStorage.setItem(CLAVE_DIRECCIONES, JSON.stringify([nueva, ...leerDirecciones().filter((d) => !mismaDireccion(d, p))].slice(0, MAX_DIRECCIONES)));
    if (!soloSuelo(p.servicios)) localStorage.setItem(CLAVE_ULTIMO, JSON.stringify(Object.fromEntries(Object.entries(p).filter(([k]) => !SIN_REPETIR.has(k as keyof Pedido)))));
    localStorage.setItem(CLAVE_DATOS, JSON.stringify(Object.fromEntries(CAMPOS_RECORDADOS.map((k) => [k, p[k]]))));
  } catch {
    // Sin almacenamiento (modo privado): no pasa nada.
  }
}

/** Cómo se llama cada campo en la franja roja de arriba. */
const NOMBRE_CAMPO: Record<string, string> = {
  servicio: "qué necesitás", volquetesCantidad: "cantidad de volquetes", carga: "qué vas a cargar", cargaOtro: "qué vas a cargar",
  tierraTipo: "tipo de tierra", tierraCantidad: "cantidad de tierra", banosCantidad: "cantidad de baños", banosMeses: "meses del baño",
  sueloTrabajo: "qué trabajo necesitás", sueloM2: "superficie", obradorCantidad: "cantidad de obradores", obradorMeses: "meses del obrador",
  localidad: "localidad", calle: "calle y número", ubicacion: "ubicación", ubicacionVolquete: "dónde dejamos el volquete",
  fecha: "día de entrega", horario: "horario", nombre: "nombre", whatsapp: "WhatsApp",
  razonSocial: "razón social", cuit: "CUIT", pago: "forma de pago",
};

/** "Falta: calle y número · WhatsApp". Si está todo cargado pero mal, "Revisá: …". */
function textoFalta(errores: Record<string, string>, p: Pedido) {
  const campos = Object.keys(errores);
  if (!campos.length) return undefined;
  const vacio = campos.some((c) => !String(p[c as keyof Pedido] ?? "").trim());
  return `${vacio ? "Falta" : "Revisá"}: ${campos.map((c) => NOMBRE_CAMPO[c] ?? c).join(" · ")}`;
}

/** Pedido desde el portal: arranca con los datos de la empresa ya completos. */
const pedidoDeEmpresa = (e: EmpresaPedido): Pedido => ({
  ...pedidoVacio, tipoCliente: "empresa", razonSocial: e.razonSocial, cuit: e.cuit, nombre: e.nombre, whatsapp: e.whatsapp,
  pago: e.cuentaCorriente ? "cuenta_corriente" : "transferencia",
});

export default function PedidoWizard({ tel, wapp, precios, pie, empresa }: Props) {
  const [p, setP] = useState<Pedido>(() => (empresa ? pedidoDeEmpresa(empresa) : pedidoVacio));
  const [paso, setPaso] = useState<PasoId>("servicio");
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [envio, setEnvio] = useState<{ ok: boolean; msg?: string; codigo?: string; corto?: string } | null>(null);
  const [enviando, startTransition] = useTransition();
  const tituloRef = useRef<HTMLHeadingElement>(null);
  const [recordados, setRecordados] = useState<Recordados | null>(null);
  const [ultimo, setUltimo] = useState<Pedido | null>(null);
  const [direcciones, setDirecciones] = useState<Direccion[]>(empresa?.direcciones ?? []);
  // Antispam: cuándo empezó a armar el pedido y el campo trampa (oculto: solo lo completan los programas).
  const inicio = useRef(0);
  const trampa = useRef<HTMLInputElement>(null);
  const enPortal = !!empresa;
  const sinPago = !!empresa?.cuentaCorriente; // cuenta corriente: no hay nada que elegir

  // Datos del último pedido hecho desde este celular: completan contacto y pago.
  // La dirección no se completa sola (cambia de obra en obra): se ofrece con un botón.
  useEffect(() => {
    inicio.current = Date.now();
    // En el portal los datos vienen de la cuenta: no se mezclan con los guardados en el celular.
    if (enPortal) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- localStorage solo existe en el navegador
    setUltimo(leerUltimo());
    const r = leerRecordados();
    const dirs = leerDirecciones();
    // Pedidos de antes de la lista: se ofrece la dirección que quedó guardada.
    if (!dirs.length && r?.calle)
      dirs.push({ calle: r.calle, esSanFrancisco: r.esSanFrancisco ?? true, localidad: r.localidad ?? "", indicaciones: r.indicaciones ?? "", latitud: null, longitud: null });
    setDirecciones(dirs);
    if (!r) return;
    setRecordados(r);
    setP((prev) => ({
      ...prev,
      nombre: r.nombre ?? prev.nombre,
      whatsapp: r.whatsapp ?? prev.whatsapp,
      tipoCliente: r.tipoCliente ?? prev.tipoCliente,
      razonSocial: r.razonSocial ?? prev.razonSocial,
      cuit: r.cuit ?? prev.cuit,
      pago: r.pago ?? prev.pago,
    }));
  }, [enPortal]);

  const pasos = useMemo<PasoId[]>(
    () => {
      const todos: PasoId[] =
      // Movimiento de suelo: los datos del trabajo y directo al contacto.
      soloSuelo(p.servicios)
        ? ["servicio", "detalle", "direccion", "contacto"]
      // Sin nada elegido todavía, mostramos 6 pasos (el caso más común).
      : p.servicios.length === 0 || necesitaDetalle(p.servicios)
        ? ["servicio", "detalle", "direccion", "fecha", "pago", "resumen"]
        : ["servicio", "direccion", "fecha", "pago", "resumen"];
      return sinPago ? todos.filter((x) => x !== "pago") : todos;
    },
    [p.servicios, sinPago],
  );
  const idx = pasos.indexOf(paso);

  // Al cambiar de paso, subir al inicio y mover el foco al título (accesibilidad).
  useEffect(() => {
    window.scrollTo({ top: 0 });
    tituloRef.current?.focus({ preventScroll: true });
  }, [paso]);

  const set = <K extends keyof Pedido>(k: K, v: Pedido[K]) => {
    setP((prev) => ({ ...prev, [k]: v }));
    setErrores((prev) => {
      if (!prev[k as string]) return prev;
      const n = { ...prev };
      delete n[k as string];
      return n;
    });
  };

  // Navegación entre pasos sincronizada con el historial del navegador,
  // así el botón/gesto "atrás" del celular vuelve al paso anterior.
  const irA = (destino: PasoId) => {
    setErrores({});
    setEnvio(null);
    setPaso(destino);
    window.history.pushState({ ekonoPaso: destino }, "");
  };

  useEffect(() => {
    const alVolver = (e: PopStateEvent) => {
      const destino = (e.state?.ekonoPaso as PasoId | undefined) ?? "servicio";
      setErrores({});
      setEnvio((prev) => (prev?.ok ? prev : null));
      setPaso(destino);
    };
    window.addEventListener("popstate", alVolver);
    return () => window.removeEventListener("popstate", alVolver);
  }, []);

  const continuar = () => {
    const e = validarPaso(paso, p, hoyAR());
    setErrores(e);
    if (Object.keys(e).length) return irAlQueFalta();
    if (paso === "resumen" || paso === "contacto") {
      startTransition(async () => {
        const r = await (enPortal ? crearPedidoEmpresa : crearPedido)(p, { trampa: trampa.current?.value, ms: Date.now() - inicio.current });
        if (r.ok && !enPortal) guardarRecordados(p);
        if (r.ok && !enPortal && p.servicios.includes("volquete")) guardarVolquete(r.codigo, p.calle);
        setEnvio(r.ok ? { ok: true, codigo: r.codigo, corto: r.corto } : { ok: false, msg: r.error });
      });
      return;
    }
    irA(pasos[idx + 1]);
  };

  const volver = () => {
    if (idx <= 0) return;
    // Si venimos de un paso anterior del historial, usamos "atrás" real; si no, saltamos directo.
    if (window.history.state?.ekonoPaso) window.history.back();
    else irA(pasos[idx - 1]);
  };

  const alternar = (s: Servicio) => {
    setP((prev) => ({
      ...prev,
      servicios: prev.servicios.includes(s) ? prev.servicios.filter((x) => x !== s) : [...prev.servicios, s],
    }));
    setErrores((prev) => (prev.servicio ? {} : prev));
  };
  const tiene = (s: Servicio) => p.servicios.includes(s);

  const telHref = tel ? `tel:${tel}` : "";
  const wappHref = enlaceWhatsapp(wapp, "Hola EKONO, quiero hacer un pedido.");

  const consulta = soloSuelo(p.servicios);

  if (envio?.ok) {
    return (
      <Marco telHref={telHref} wappHref={wappHref} progreso={pasos.length} total={pasos.length} pie={pie}>
        <div className="flex flex-1 flex-col items-center justify-center py-10 text-center">
          <div className="mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-sel text-3xl text-verde" aria-hidden>
            ✓
          </div>
          <h1 ref={tituloRef} tabIndex={-1} className="font-display text-2xl font-black uppercase tracking-tight outline-none">
            {consulta ? "¡Recibimos tu consulta!" : "¡Recibimos tu pedido!"}
          </h1>
          <p className="mt-4 rounded-r-xl border-l-4 border-verde bg-aviso px-5 py-3 text-lg">
            <strong>{nombreServicios(p.servicios)} de {deQuien(p.nombre, p.tipoCliente === "empresa" ? p.razonSocial : null)}</strong>{envio.corto && <span className="whitespace-nowrap text-suave"> · {envio.corto}</span>}
            <span className="block text-sm text-suave">{p.calle.trim()}{!consulta && ` · ${fechaLarga(p.fecha)}`}</span>
          </p>
          {/* El pedido ya está guardado: que no parezca que falta mandar el WhatsApp para que valga. */}
          <p className="mt-5 text-balance text-lg font-bold">Ya está, no tenés que hacer nada más.</p>
          {consulta ? (
            <p className="mt-1 text-suave">
              Te contactamos al {p.whatsapp} para charlar el trabajo, el día y el presupuesto.
            </p>
          ) : (
            <p className="mt-1 text-suave">
              EKONO revisa disponibilidad y precio
              {!p.esSanFrancisco && <>, y el costo del traslado a {p.localidad.trim()}</>}, y te confirma por WhatsApp al {p.whatsapp}.
            </p>
          )}
          <Link
            href={`/pedido/${envio.codigo}`}
            className="mt-6 w-full rounded-xl bg-verde py-5 font-display font-extrabold uppercase tracking-wide text-white shadow-md"
          >
            {consulta ? "Ver mi consulta" : "Seguir mi pedido"}
          </Link>
          {enPortal ? (
            <p className="mt-2 text-sm text-suave">También lo ves en tu cuenta, con el resto de los pedidos.</p>
          ) : (<>
          {/* Para qué le va a servir el enlace, según lo que pidió. */}
          <GuardarEnlace
            codigo={envio.codigo!}
            texto={
              consulta
                ? "Guardá el enlace para ver cómo va tu consulta."
                : `Guardá el enlace: ahí ${[
                    p.pago === "transferencia" && "subís el comprobante de la transferencia",
                    tiene("volquete") && `${p.pago === "transferencia" ? "" : "ves cómo va y "}pedís el retiro cuando ${p.volquetesCantidad > 1 ? "los volquetes estén llenos" : "el volquete esté lleno"}, sin cargo`,
                  ].filter(Boolean).join(" y ") || "ves cómo va tu pedido"}.`
            }
          />
          </>)}
          {!consulta && (
          <>
          <button
            type="button"
            onClick={() => {
              // Mismo servicio, día y datos: solo cambia la obra.
              setP((prev) => ({ ...prev, calle: "", indicaciones: "", latitud: null, longitud: null, ubicacionVolquete: null, lugarFinde: null }));
              if (!enPortal) setDirecciones(leerDirecciones());
              setEnvio(null);
              inicio.current = Date.now();
              setPaso("direccion");
              window.history.replaceState(null, "");
            }}
            className="mt-6 w-full rounded-xl border-2 border-verde bg-sel py-4 font-display font-extrabold uppercase tracking-wide text-verde"
          >
            + Lo mismo en otra dirección
          </button>
          <p className="mt-1 text-sm text-suave">Para otra obra: mismo servicio, día y datos; solo cargás la dirección.</p>
          </>
          )}
          <button
            type="button"
            onClick={() => {
              const r = enPortal ? null : leerRecordados();
              if (!enPortal) {
                setRecordados(r);
                setUltimo(leerUltimo());
                setDirecciones(leerDirecciones());
              }
              setP(empresa ? { ...pedidoDeEmpresa(empresa), nombre: p.nombre, whatsapp: p.whatsapp } : { ...pedidoVacio, nombre: r?.nombre ?? "", whatsapp: r?.whatsapp ?? "", tipoCliente: r?.tipoCliente ?? "particular", razonSocial: r?.razonSocial ?? "", cuit: r?.cuit ?? "", pago: r?.pago ?? "efectivo" });
              setEnvio(null);
              inicio.current = Date.now();
              setPaso("servicio");
              window.history.replaceState(null, "");
            }}
            className="mt-3 w-full rounded-xl border border-borde bg-white py-4 font-semibold"
          >
            Hacer otro pedido
          </button>
          {enPortal && <Link href="/empresa" className="mt-4 font-semibold text-verde">← Volver a mi cuenta</Link>}
          <a
            href={enlaceWhatsapp(
              wapp,
              consulta
                ? `Hola EKONO, soy ${p.nombre.trim()}. Dejé una consulta de movimiento de suelo: ${nombreTrabajoSuelo(p.sueloTrabajo)}${p.sueloM2 ? `, ${p.sueloM2} m² aprox.` : ""}, en ${p.calle.trim()}, ${p.esSanFrancisco ? "San Francisco" : p.localidad.trim()}.`
                : `Hola EKONO, soy ${p.nombre.trim()}. Te escribo por mi pedido ${envio.corto}: ${nombreServicios(p.servicios)} en ${p.calle.trim()}, entrega ${fechaLarga(p.fecha)}.`,
            )}
            target="_blank"
            rel="noreferrer"
            className="mt-6 inline-flex items-center gap-2 py-2 text-[0.95rem] text-suave"
          >
            <IconoWhatsapp className="h-5 w-5 shrink-0 text-verde" />
            <span>¿Alguna duda? <span className="font-semibold text-verde underline">Escribinos por WhatsApp</span></span>
          </a>
        </div>
      </Marco>
    );
  }

  return (
    <Marco falta={textoFalta(errores, p)} telHref={telHref} wappHref={wappHref} progreso={idx + 1} total={pasos.length} pie={pie} onAtras={idx > 0 ? volver : undefined} onIrPaso={(i) => i < idx && irA(pasos[i])}>
      {empresa && paso === "servicio" && (
        <Link href="/empresa" className="mb-4 flex items-center gap-2 rounded-xl bg-aviso px-4 py-3 text-sm">
          <span aria-hidden className="text-verde">←</span>
          <span>Pedido de <strong>{empresa.razonSocial}</strong></span>
        </Link>
      )}
      <p className="font-display text-xs font-extrabold uppercase tracking-widest text-verde">
        Paso {idx + 1} de {pasos.length}
      </p>

      {paso === "servicio" && (
        <Seccion titulo="¿Qué necesitás?" tituloRef={tituloRef}>
          {!enPortal && p.servicios.length === 0 && <VolqueteLleno />}
          {ultimo && p.servicios.length === 0 && (
            <button
              type="button"
              onClick={() => {
                setP({ ...ultimo, fecha: "", loAntesPosible: false, lugarFinde: null });
                  irA("fecha");
              }}
              className="flex w-full items-center justify-between gap-3 rounded-2xl border-2 border-verde bg-sel px-5 py-4 text-left"
            >
              <span>
                <span className="block font-display text-[0.7rem] font-extrabold uppercase tracking-widest text-verde">Pedir de nuevo</span>
                <span className="mt-0.5 block text-lg font-semibold">{nombreServicios(ultimo.servicios)}</span>
                <span className="block text-suave">
                  {ultimo.calle}{!ultimo.esSanFrancisco && ultimo.localidad ? `, ${ultimo.localidad}` : ""}
                </span>
                <span className="mt-1 block text-sm text-suave">Con los mismos datos: solo elegís el día.</span>
              </span>
              <span className="text-2xl text-verde" aria-hidden>›</span>
            </button>
          )}
          {ultimo && p.servicios.length === 0 && <p className="text-sm font-semibold text-suave">O elegí qué necesitás:</p>}
          <Multiple
            nombre="Servicios"
            elegidos={p.servicios}
            opciones={SERVICIOS.map((s) =>
              s.id === "volquete" && precios?.volquete ? { ...s, precio: `Particulares: ${pesos(precios.volquete)} por volquete` }
              : s.id === "obrador" && precios?.obrador ? { ...s, precio: `Particulares: ${pesos(precios.obrador)} por mes` }
              : s.id === "bano" && precios?.bano ? { ...s, precio: `Particulares: ${pesos(precios.bano)} por mes` }
              : s,
            )}
            onAlternar={alternar}
            error={errores.servicio}
          />
          <InvitacionCombo precios={precios} obrador={tiene("obrador")} bano={tiene("bano")} onSumar={alternar} />
        </Seccion>
      )}

      {paso === "detalle" && (
        <Seccion
          titulo={p.servicios.length > 1 ? "Contanos un poco más" : tiene("volquete") ? "¿Qué vas a cargar?" : tiene("tierra") ? "¿Qué tierra necesitás?" : tiene("bano") ? "¿Cuántos baños necesitás?" : tiene("movimiento") ? "¿Qué trabajo necesitás?" : "¿Por cuánto tiempo lo necesitás?"}
          sub="Completá el detalle de lo que elegiste. EKONO te confirma plazo y condiciones."
          tituloRef={tituloRef}
        >
          {tiene("volquete") && (
            <Bloque titulo="Volquete" mostrar={p.servicios.length > 1}>
              <h2 className={p.servicios.length > 1 ? "font-semibold" : "sr-only"}>¿Qué vas a cargar?</h2>
              <Opciones nombre="Qué vas a cargar" valor={p.carga} opciones={CARGAS} onChange={(v) => set("carga", v)} error={errores.carga} />
              {p.carga === "otro" && (
                <Campo id="cargaOtro" etiqueta="¿Qué vas a cargar?" error={errores.cargaOtro}>
                  <input id="cargaOtro" className={inputCls(errores.cargaOtro)} placeholder="Ej.: maderas, muebles viejos, chatarra" maxLength={200}
                    value={p.cargaOtro} aria-invalid={!!errores.cargaOtro} onChange={(e) => set("cargaOtro", e.target.value)} />
                </Campo>
              )}
              <Aviso>Los volquetes de EKONO tienen un único tamaño y se dejan <strong>2 días</strong>. Si lo necesitás menos o más tiempo, lo coordinás con EKONO.</Aviso>
              <p className="text-sm text-suave">¿Necesitás volquetes en distintas obras? Hacé un pedido por dirección: al terminar lo repetís para otra con un toque.</p>
              <p className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-[0.95rem] text-amber-950">
                <strong>No se puede cargar:</strong> {PROHIBIDOS}.
              </p>
            </Bloque>
          )}
          {tiene("bano") && (
            <Bloque titulo="Baño químico" mostrar={p.servicios.length > 1}>
              <Opciones
                nombre="Uso del baño"
                valor={p.esEvento ? "evento" : "obra"}
                opciones={[
                  { id: "obra", titulo: "Para obra" },
                  { id: "evento", titulo: "Para evento" },
                ]}
                onChange={(v) => set("esEvento", v === "evento")}
              />
              <Cantidad etiqueta="Cantidad de baños" valor={p.banosCantidad} onChange={(n) => set("banosCantidad", n)} error={errores.banosCantidad} />
              <Cantidad etiqueta="¿Por cuántos meses?" valor={p.banosMeses} max={MAX_MESES} unidad={(n) => (n === 1 ? "mes" : "meses")}
                onChange={(n) => set("banosMeses", n)} error={errores.banosMeses} />
              <Aviso>El alquiler es mensual.</Aviso>
              {/* A propósito discreto: lo normal es alquilarlo por mes. Menos tiempo no se pide por la app. */}
              <p className="text-sm text-suave">
                ¿Lo necesitás por menos de un mes?{" "}
                <a
                  href={enlaceWhatsapp(
                    wapp,
                    `Hola EKONO, quiero consultar por ${p.banosCantidad === 1 ? "1 baño químico" : `${p.banosCantidad} baños químicos`} para ${p.esEvento ? "un evento" : "una obra"}, por menos de un mes.\n\nFecha: \nCuántos días: \nLugar: `,
                  )}
                  target="_blank"
                  rel="noreferrer"
                  className="font-semibold text-verde underline"
                >
                  Consultanos por WhatsApp
                </a>
              </p>
            </Bloque>
          )}
          {tiene("tierra") && (
            <Bloque titulo="Tierra" mostrar={p.servicios.length > 1}>
              <Opciones
                nombre="Tipo de tierra"
                valor={p.tierraTipo}
                opciones={TIERRAS}
                onChange={(v) => set("tierraTipo", v)}
                error={errores.tierraTipo}
              />
              <Cantidad etiqueta="Cantidad de volquetes de tierra" valor={p.tierraCantidad} onChange={(n) => set("tierraCantidad", n)} error={errores.tierraCantidad} />
              <Aviso>
                Cada volquete trae aprox. {M3_POR_VOLQUETE} m³ de tierra.
              </Aviso>
              <Aviso>
                El precio de la tierra te lo confirmamos por WhatsApp cuando revisamos tu pedido.
              </Aviso>
            </Bloque>
          )}
          {tiene("movimiento") && (
            <Bloque titulo="Movimiento de suelo" mostrar={p.servicios.length > 1}>
              <h2 className={p.servicios.length > 1 ? "font-semibold" : "sr-only"}>¿Qué trabajo necesitás?</h2>
              <Opciones nombre="Tipo de trabajo" valor={p.sueloTrabajo} opciones={TRABAJOS_SUELO} compacto
                onChange={(v) => set("sueloTrabajo", v)} error={errores.sueloTrabajo} />
              <Campo id="sueloM2" etiqueta="Superficie aproximada (opcional)" error={errores.sueloM2}>
                <div className="relative">
                  <input id="sueloM2" type="number" inputMode="numeric" min={1} max={MAX_M2} step={1} className={`${inputCls(errores.sueloM2)} pr-14`}
                    placeholder="Ej.: 300" value={p.sueloM2 ?? ""} aria-invalid={!!errores.sueloM2}
                    onChange={(e) => set("sueloM2", e.target.value === "" ? null : Math.round(Number(e.target.value)))} />
                  <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-suave">m²</span>
                </div>
              </Campo>
              <Campo id="sueloDetalle" etiqueta="Comentario (opcional)">
                <input id="sueloDetalle" maxLength={500} className={inputCls()} placeholder="Ej.: bajar el patio y sacar dos raíces"
                  value={p.sueloDetalle} onChange={(e) => set("sueloDetalle", e.target.value)} />
              </Campo>
              <Aviso>
                <strong>Lo coordinamos charlando.</strong> Con estos datos EKONO te contacta, ven los detalles del trabajo y te pasa el presupuesto.
              </Aviso>
            </Bloque>
          )}
          {tiene("obrador") && (
            <Bloque titulo="Obrador" mostrar={p.servicios.length > 1}>
              <Cantidad etiqueta="Cantidad de obradores" valor={p.obradorCantidad} onChange={(n) => set("obradorCantidad", n)} error={errores.obradorCantidad} />
              <Cantidad etiqueta="¿Por cuántos meses?" valor={p.obradorMeses} max={MAX_MESES} unidad={(n) => (n === 1 ? "mes" : "meses")}
                onChange={(n) => set("obradorMeses", n)} error={errores.obradorMeses} />
              <Aviso>El alquiler es mensual.</Aviso>
            </Bloque>
          )}
        </Seccion>
      )}

      {paso === "direccion" && (
        <Seccion titulo={p.servicios.every((s) => s === "movimiento") ? "¿Dónde es el trabajo?" : "¿Dónde lo dejamos?"} sub="La dirección y las indicaciones nos ayudan a llegar sin vueltas." tituloRef={tituloRef}>
          <Opciones
            nombre="zona"
            valor={p.esSanFrancisco ? "sf" : "otra"}
            opciones={[
              { id: "sf", titulo: "En San Francisco" },
              { id: "otra", titulo: "En otra localidad", desc: "Se suma un costo de traslado a definir. EKONO lo analiza y te avisa por WhatsApp." },
            ]}
            onChange={(v) => set("esSanFrancisco", v === "sf")}
          />
          {!p.esSanFrancisco && (
            <Aviso>
              <strong>Fuera de San Francisco se suma el traslado.</strong> Analizamos cada caso según la distancia y te confirmamos por WhatsApp si llegamos y cuánto cuesta, antes de aprobar el pedido.
            </Aviso>
          )}
          {!p.esSanFrancisco && (
            <Campo id="localidad" etiqueta="Localidad" error={errores.localidad}>
              <input id="localidad" className={inputCls(errores.localidad)} placeholder="Ej.: Frontera" autoComplete="address-level2"
                value={p.localidad} onChange={(e) => set("localidad", e.target.value)} />
            </Campo>
          )}
          {direcciones.some((d) => !mismaDireccion(d, p)) && (
            <div>
              <p className="mb-2 text-sm font-semibold text-suave">Usar una dirección anterior:</p>
              <div className="space-y-2">
                {direcciones.filter((d) => !mismaDireccion(d, p)).map((d) => (
                  <button
                    key={`${d.calle}|${d.localidad}`}
                    type="button"
                    onClick={() => {
                      for (const k of ["calle", "esSanFrancisco", "localidad", "indicaciones", "latitud", "longitud"] as const) set(k, d[k]);
                    }}
                    className="w-full rounded-xl border border-dashed border-verde/60 bg-sel px-4 py-3 text-left text-[0.95rem]"
                  >
                    <span className="font-semibold">{d.calle}{!d.esSanFrancisco && d.localidad ? `, ${d.localidad}` : ""}</span>
                    {d.indicaciones && <span className="block truncate text-sm text-suave">{d.indicaciones}</span>}
                  </button>
                ))}
              </div>
            </div>
          )}
          <Campo id="calle" etiqueta="Calle y número" error={errores.calle}>
            <input id="calle" className={inputCls(errores.calle)} placeholder="Ej.: San Martín 245" autoComplete="street-address"
              value={p.calle} onChange={(e) => set("calle", e.target.value)} />
          </Campo>
          <Campo id="indicaciones" etiqueta="Indicaciones para el chofer (opcional)">
            <textarea id="indicaciones" rows={3} className={inputCls()} placeholder="Ej.: dejar detrás del portón azul. La entrada está junto al almacén."
              value={p.indicaciones} onChange={(e) => set("indicaciones", e.target.value)} />
          </Campo>
          <MarcarUbicacion
            latitud={p.latitud}
            longitud={p.longitud}
            onChange={(lat, lng) => {
              set("latitud", lat);
              set("longitud", lng);
            }}
            error={errores.ubicacion}
          />
          {tiene("volquete") && (
            <div>
              <p className="mb-2 font-semibold">¿Dónde dejamos el volquete?</p>
              <Opciones nombre="Dónde dejamos el volquete" valor={p.ubicacionVolquete} opciones={UBICACIONES}
                onChange={(v) => set("ubicacionVolquete", v)} error={errores.ubicacionVolquete} />
            </div>
          )}
          <Aviso>Agregá referencias visibles, portones, entradas o cualquier detalle importante.</Aviso>
        </Seccion>
      )}

      {paso === "fecha" && (
        <Seccion titulo="¿Cuándo lo necesitás?" sub="Elegí cuándo querés recibirlo. EKONO te confirmará la disponibilidad." tituloRef={tituloRef}>
          <ElegirDia
            fecha={p.fecha}
            etiqueta="Fecha de entrega"
            error={errores.fecha}
            wapp={wapp}
            onChange={(v) => {
              set("fecha", v);
              // Los sábados se entrega solo por la mañana.
              if (/^\d{4}-\d{2}-\d{2}$/.test(v) && diaSemana(v) === 6) set("horario", "manana");
            }}
          />
          {/^\d{4}-\d{2}-\d{2}$/.test(p.fecha) && diaSemana(p.fecha) === 6 && (
            <Aviso>Los sábados entregamos <strong>solo por la mañana</strong>. Recibimos pedidos de lunes a viernes en el horario de atención.</Aviso>
          )}
          {avisoFinde(p) && (
            <div className="space-y-3 rounded-xl border-2 border-amber-400 bg-amber-50 p-4">
              <p className="text-[0.95rem]">
                <strong>📌 Por ordenanza municipal, los volquetes no pueden quedar en la vía pública los fines de semana.</strong>{" "}
                Si lo vas a tener durante el finde, busquemos juntos una solución para que igual lo puedas usar.
              </p>
              <p className="font-semibold">¿Dónde lo podríamos dejar el fin de semana? <span className="font-normal text-suave">(opcional)</span></p>
              <Opciones nombre="Dónde lo dejamos el fin de semana" valor={p.lugarFinde} opciones={LUGARES_FINDE} compacto
                onChange={(v) => set("lugarFinde", v)} />
            </div>
          )}
          <Campo id="horario" etiqueta="¿En qué horario pueden recibirlo?" error={errores.horario}>
            <select id="horario" className={inputCls()} value={p.horario} onChange={(e) => set("horario", e.target.value as Pedido["horario"])}>
              {HORARIOS.map((h) => (
                // Sábado: solo por la mañana.
                <option key={h.id} value={h.id}
                  disabled={/^\d{4}-\d{2}-\d{2}$/.test(p.fecha) && diaSemana(p.fecha) === 6 && h.id !== "manana"}>
                  {h.titulo}
                </option>
              ))}
            </select>
          </Campo>
          <Campo id="nombre" etiqueta="Nombre de quien recibe" error={errores.nombre}>
            <input id="nombre" className={inputCls(errores.nombre)} placeholder="Nombre y apellido" autoComplete="name"
              value={p.nombre} onChange={(e) => set("nombre", e.target.value)} />
          </Campo>
          <Campo id="whatsapp" etiqueta="Número de WhatsApp" error={errores.whatsapp}>
            <input id="whatsapp" type="tel" inputMode="tel" className={inputCls(errores.whatsapp)} placeholder="Con característica, ej. 3564 15-123456"
              autoComplete="tel-national" value={p.whatsapp} onChange={(e) => set("whatsapp", e.target.value)} />
          </Campo>
          <Aviso>
            Lo usamos para asociar tu pedido y avisarte cuando EKONO lo revise.
            {enPortal && empresa.nombre && " Completamos los datos con los de tu último pedido."}
            {recordados?.nombre && " Completamos tus datos con los del último pedido desde este celular."}
          </Aviso>
        </Seccion>
      )}

      {paso === "pago" && (
        <Seccion titulo="¿Cómo pagás?" sub={enPortal ? "Usamos la tarifa acordada con tu empresa." : "Si sos cliente industrial, usamos la tarifa acordada con tu empresa."} tituloRef={tituloRef}>
          {!enPortal && <Opciones
            nombre="tipoCliente"
            valor={p.tipoCliente}
            opciones={[
              { id: "particular", titulo: "Pedido particular" },
              { id: "empresa", titulo: "Empresa o cliente industrial" },
            ]}
            onChange={(v) => {
              set("tipoCliente", v);
              if (v === "particular") set("pago", "efectivo");
            }}
          />}
          {p.tipoCliente === "empresa" && !enPortal && (
            <div className="space-y-4">
              <Campo id="razonSocial" etiqueta="Razón social" error={errores.razonSocial}>
                <input id="razonSocial" className={inputCls(errores.razonSocial)} autoComplete="organization"
                  value={p.razonSocial} onChange={(e) => set("razonSocial", e.target.value)} />
              </Campo>
              <Campo id="cuit" etiqueta="CUIT" error={errores.cuit}>
                <input id="cuit" inputMode="numeric" className={inputCls(errores.cuit)} placeholder="30-12345678-9"
                  value={p.cuit} onChange={(e) => set("cuit", e.target.value)} />
              </Campo>
            </div>
          )}
          {p.tipoCliente === "empresa" ? (
            <>
              {!enPortal && <h2 className="pt-2 text-sm font-semibold">Forma de pago</h2>}
              <Opciones nombre="pago" valor={p.pago} opciones={enPortal ? PAGOS.filter((x) => x.id !== "cuenta_corriente") : PAGOS} onChange={(v) => set("pago", v)} error={errores.pago} />
            </>
          ) : (
            <Aviso>
              <strong>Pagás en efectivo al recibir el servicio.</strong> Si necesitás otra forma de pago, lo coordinamos por WhatsApp.
            </Aviso>
          )}
        </Seccion>
      )}

      {paso === "resumen" && (
        <Seccion titulo="Revisá tu pedido" sub="Si está todo bien, envialo. EKONO lo revisa y te confirma por WhatsApp." tituloRef={tituloRef}>
          <div className="flex items-start justify-between rounded-r-xl border-l-4 border-verde bg-aviso px-4 py-3">
            <div>
              <p className="font-display text-[0.7rem] font-extrabold uppercase tracking-widest text-verde">Cliente</p>
              <p className="mt-0.5 font-bold">
                {p.tipoCliente === "empresa" ? p.razonSocial : p.nombre}
                {p.tipoCliente === "empresa" && <span className="font-normal text-suave"> · CUIT {p.cuit}</span>}
              </p>
            </div>
            {!enPortal && <button type="button" onClick={() => irA(p.tipoCliente === "empresa" ? "pago" : "fecha")} className="text-sm font-semibold text-verde">Cambiar</button>}
          </div>
          <h2 className="border-b border-borde pb-2 font-display text-xs font-extrabold uppercase tracking-widest text-verde">Detalle del pedido</h2>
          <div className="flex items-start justify-between gap-3 rounded-xl border border-borde bg-white px-4 py-3">
            <ul className="flex-1 divide-y divide-borde">
              {lineasPedido(p).map((l) => (
                <li key={l.servicio} className="py-2">
                  <p className="text-lg font-bold">{l.titulo}</p>
                  {l.detalle && <p className="text-suave">{l.detalle}</p>}
                </li>
              ))}
            </ul>
            <button type="button" onClick={() => irA("servicio")} className="pt-2 text-sm font-semibold text-verde">Cambiar</button>
          </div>
          <h2 className="border-b border-borde pb-2 font-display text-xs font-extrabold uppercase tracking-widest text-verde">Entrega y pago</h2>
          <dl className="divide-y divide-borde overflow-hidden rounded-xl border border-borde bg-white">
            <Fila t="Dirección" v={`${p.calle}, ${p.esSanFrancisco ? "San Francisco" : p.localidad}${p.indicaciones ? ` — ${p.indicaciones}` : ""}${p.latitud != null ? " · ubicación marcada en el mapa" : ""}`} irA={() => irA("direccion")} />
            <Fila t="Entrega" v={`${fechaLarga(p.fecha)} · ${nombreHorario(p.horario).toLowerCase()}`} irA={() => irA("fecha")} />
            {avisoFinde(p) && p.lugarFinde && (
              <Fila t="Fin de semana" v={nombreLugarFinde(p.lugarFinde)} irA={() => irA("fecha")} />
            )}
            <Fila t="Recibe" v={`${p.nombre} · ${p.whatsapp}`} irA={() => irA("fecha")} />
            <Fila t="Forma de pago" v={`${nombrePago(p.pago)} · ${p.tipoCliente === "empresa" ? "tarifa de empresa" : "tarifa particular"}`} irA={sinPago ? undefined : () => irA("pago")} />
          </dl>
          <PrecioResumen p={p} precios={precios} />
          {/* Campo trampa: invisible para las personas y fuera del orden del teclado. */}
          <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
            <label htmlFor="sitio_web">No completar este campo</label>
            <input ref={trampa} id="sitio_web" name="sitio_web" type="text" tabIndex={-1} autoComplete="off" defaultValue="" />
          </div>
          {envio && !envio.ok && (
            <p role="alert" className="rounded-xl border border-error/30 bg-error/5 p-3 text-sm text-error">
              {envio.msg}
            </p>
          )}
        </Seccion>
      )}

      {paso === "contacto" && (
        <Seccion titulo="¿Con quién hablamos?" sub="Estos trabajos se coordinan charlando. Dejanos tu contacto y vemos juntos los detalles, el día y el presupuesto." tituloRef={tituloRef}>
          <Campo id="nombre" etiqueta="Tu nombre" error={errores.nombre}>
            <input id="nombre" className={inputCls(errores.nombre)} placeholder="Nombre y apellido" autoComplete="name"
              value={p.nombre} onChange={(e) => set("nombre", e.target.value)} />
          </Campo>
          <Campo id="whatsapp" etiqueta="Número de WhatsApp" error={errores.whatsapp}>
            <input id="whatsapp" type="tel" inputMode="tel" className={inputCls(errores.whatsapp)} placeholder="Con característica, ej. 3564 15-123456"
              autoComplete="tel-national" value={p.whatsapp} onChange={(e) => set("whatsapp", e.target.value)} />
          </Campo>
          {/* Campo trampa: invisible para las personas y fuera del orden del teclado. */}
          <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
            <label htmlFor="sitio_web">No completar este campo</label>
            <input ref={trampa} id="sitio_web" name="sitio_web" type="text" tabIndex={-1} autoComplete="off" defaultValue="" />
          </div>
          {envio && !envio.ok && (
            <p role="alert" className="rounded-xl border border-error/30 bg-error/5 p-3 text-sm text-error">
              {envio.msg}
            </p>
          )}
        </Seccion>
      )}

      <div className="mt-auto flex gap-3 pt-8">
        {idx > 0 && (
          <button type="button" onClick={volver} className="flex items-center gap-2 rounded-xl border border-borde bg-white px-5 py-4 font-semibold hover:border-verde/50">
            <IconoAtras className="h-5 w-5" />
            Volver
          </button>
        )}
        <button
          type="button"
          onClick={continuar}
          disabled={enviando}
          className="flex-1 rounded-xl bg-verde py-4 font-display font-extrabold uppercase tracking-wide text-white transition hover:bg-verde-osc disabled:opacity-60"
        >
          {enviando ? "Enviando…" : paso === "resumen" ? "Enviar pedido" : paso === "contacto" ? "Enviar consulta" : "Continuar"}
        </button>
      </div>

      <div className="mt-5 text-center">
        <p className="text-sm text-suave">¿Querés ayuda para hacer el pedido?</p>
        <a
          href={wappHref}
          target="_blank"
          rel="noreferrer"
          className="mt-2 inline-flex items-center gap-2 rounded-full border border-verde/40 bg-sel px-4 py-2 text-sm font-semibold text-verde transition hover:border-verde"
        >
          <IconoWhatsapp className="h-5 w-5" />
          Escribinos por WhatsApp
        </a>
      </div>
    </Marco>
  );
}

/* ---------- Piezas de UI ---------- */

function Marco({
  children, falta, telHref, wappHref, progreso, total, pie, onAtras, onIrPaso,
}: {
  children: React.ReactNode;
  falta?: string;
  telHref: string;
  wappHref: string;
  progreso: number;
  total: number;
  pie?: React.ReactNode;
  onAtras?: () => void;
  onIrPaso?: (i: number) => void;
}) {
  const circulo = "flex h-10 w-10 items-center justify-center rounded-full border border-white/50 transition hover:bg-white/10";
  return (
    <div className="flex min-h-dvh w-full flex-col bg-crema md:min-h-0 md:overflow-hidden md:rounded-3xl md:shadow-2xl">
      <header className="sticky top-0 z-10 bg-verde px-5 pb-4 pt-[max(1rem,env(safe-area-inset-top))] text-white md:static">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            {onAtras && (
              <button type="button" onClick={onAtras} aria-label="Volver al paso anterior" className={`${circulo} -ml-1`}>
                <IconoAtras className="h-5 w-5" />
              </button>
            )}
            <Logo className="h-11 w-auto" />
          </div>
          <div className="flex items-center gap-2">
            {telHref && (
              <a href={telHref} aria-label="Llamar a EKONO" className={circulo}>
                <IconoTelefono className="h-5 w-5" />
              </a>
            )}
            <a href={wappHref} target="_blank" rel="noreferrer" aria-label="Escribir a EKONO por WhatsApp" className={circulo}>
              <IconoWhatsapp className="h-5 w-5" />
            </a>
          </div>
        </div>
        <div className="mt-4 flex gap-1.5" role="progressbar" aria-valuemin={1} aria-valuemax={total} aria-valuenow={progreso} aria-label="Progreso del pedido">
          {Array.from({ length: total }, (_, i) =>
            onIrPaso && i < progreso - 1 ? (
              // Los pasos ya hechos se pueden tocar para volver a ellos.
              <button key={i} type="button" onClick={() => onIrPaso(i)} aria-label={`Volver al paso ${i + 1}`} className="group -my-2 flex-1 py-2">
                <span className="block h-1 rounded-full bg-white transition group-hover:bg-lima" />
              </button>
            ) : (
              <span key={i} className={`h-1 flex-1 rounded-full ${i < progreso ? "bg-white" : "bg-white/30"}`} />
            ),
          )}
        </div>
        {falta && (
          // Pegada al encabezado: sigue a la vista mientras se completa lo que falta.
          <button type="button" onClick={irAlQueFalta} className="-mx-5 -mb-4 mt-4 block w-[calc(100%+2.5rem)] bg-error px-5 py-2.5 text-left text-[0.95rem] font-semibold">
            {falta}
          </button>
        )}
      </header>
      <main className="flex flex-1 flex-col px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-6">{children}
        {pie && <div className="mt-10 md:hidden">{pie}</div>}
      </main>
    </div>
  );
}

function Seccion({ titulo, sub, children, tituloRef }: { titulo: string; sub?: string; children: React.ReactNode; tituloRef: React.Ref<HTMLHeadingElement> }) {
  return (
    <section className="mt-2 space-y-4">
      <div>
        <h1 ref={tituloRef} tabIndex={-1} className="font-display text-[1.7rem] font-extrabold leading-tight tracking-tight outline-none">
          {titulo}
        </h1>
        {sub && <p className="mt-2 text-suave">{sub}</p>}
      </div>
      {children}
    </section>
  );
}


/** Botonera de selección múltiple: cada opción se marca y desmarca con un tilde. */
function Multiple<T extends string>({
  nombre, elegidos, opciones, onAlternar, error,
}: {
  nombre: string;
  elegidos: T[];
  opciones: { id: T; titulo: string; desc?: string; precio?: string }[];
  onAlternar: (v: T) => void;
  error?: string;
}) {
  return (
    <div>
      <Falta>{error}</Falta>
      <div role="group" aria-label={nombre} className="space-y-3">
        {opciones.map((o) => {
          const activo = elegidos.includes(o.id);
          return (
            <button
              key={o.id}
              type="button"
              role="checkbox"
              aria-checked={activo}
              onClick={() => onAlternar(o.id)}
              className={`flex w-full items-start gap-4 rounded-2xl border px-5 py-4 text-left transition ${
                activo ? "border-verde bg-sel ring-1 ring-verde" : `${error ? "border-error/50" : "border-borde"} bg-white hover:border-verde/40`
              }`}
            >
              <span
                aria-hidden
                className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md border-2 transition ${
                  activo ? "border-verde bg-verde text-white" : "border-borde bg-white"
                }`}
              >
                {activo && (
                  <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M5 12l5 5L20 7" />
                  </svg>
                )}
              </span>
              <span>
                <span className="block text-lg font-semibold">{o.titulo}</span>
                {o.desc && <span className="mt-1 block text-[0.95rem] text-suave">{o.desc}</span>}
                {o.precio && <span className="mt-1.5 block text-[0.95rem] font-semibold text-verde">{o.precio}</span>}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Bloque de un servicio dentro del paso de detalle (el título solo se ve si hay varios). */
function Bloque({ titulo, mostrar, children }: { titulo: string; mostrar: boolean; children: React.ReactNode }) {
  if (!mostrar) return <div className="space-y-4">{children}</div>;
  return (
    <div className="space-y-4 rounded-2xl border border-borde bg-white/60 p-4">
      <h2 className="border-b border-borde pb-2 font-display text-xs font-extrabold uppercase tracking-widest text-verde">{titulo}</h2>
      {children}
    </div>
  );
}

function Cantidad({ etiqueta, valor, onChange, error, max = 50, unidad }: {
  etiqueta: string; valor: number; onChange: (n: number) => void; error?: string; max?: number; unidad?: (n: number) => string;
}) {
  const btn = "h-14 w-14 rounded-xl border border-borde bg-white text-2xl font-semibold disabled:opacity-40";
  return (
    <div>
      <p className="mb-2 font-semibold">{etiqueta}</p>
      <Falta>{error}</Falta>
      <div className="flex items-center gap-4">
        <button type="button" className={btn} aria-label="Restar" disabled={valor <= 1} onClick={() => onChange(Math.max(1, valor - 1))}>−</button>
        <span className="min-w-10 text-center text-2xl font-bold" aria-live="polite">
          {valor}
          {unidad && <span className="ml-1.5 text-base font-semibold text-texto/70">{unidad(valor)}</span>}
        </span>
        <button type="button" className={btn} aria-label="Sumar" disabled={valor >= max} onClick={() => onChange(Math.min(max, valor + 1))}>+</button>
      </div>
    </div>
  );
}



/** Botón "Usar mi ubicación": guarda el punto exacto para que el chofer llegue directo. */
function MarcarUbicacion({ latitud, longitud, onChange, error }: {
  latitud: number | null; longitud: number | null; onChange: (lat: number | null, lng: number | null) => void; error?: string;
}) {
  const [buscando, setBuscando] = useState(false);
  const [problema, setProblema] = useState("");
  const marcada = latitud != null && longitud != null;

  const buscar = () => {
    if (!("geolocation" in navigator)) return setProblema("Tu celular no permite compartir la ubicación desde acá.");
    setBuscando(true);
    setProblema("");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setBuscando(false);
        onChange(Math.round(pos.coords.latitude * 1e6) / 1e6, Math.round(pos.coords.longitude * 1e6) / 1e6);
      },
      (e) => {
        setBuscando(false);
        setProblema(e.code === e.PERMISSION_DENIED ? "No diste permiso para usar la ubicación. Podés seguir sin marcarla." : "No pudimos obtener tu ubicación. Probá de nuevo o seguí sin marcarla.");
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 },
    );
  };

  return (
    <div>
      {marcada ? (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-verde bg-sel px-4 py-3">
          <span className="flex items-center gap-2 font-semibold text-verde">
            <IconoUbicacion className="h-5 w-5" /> Ubicación marcada
          </span>
          <span className="flex gap-3 text-sm font-semibold">
            <a href={`https://www.google.com/maps/search/?api=1&query=${latitud},${longitud}`} target="_blank" rel="noreferrer" className="text-verde">Ver</a>
            <button type="button" onClick={() => onChange(null, null)} className="text-suave">Quitar</button>
          </span>
        </div>
      ) : (
        <button type="button" onClick={buscar} disabled={buscando}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-borde bg-white px-4 py-3 font-semibold text-verde hover:border-verde/50 disabled:opacity-60">
          <IconoUbicacion className="h-5 w-5" />
          {buscando ? "Buscando tu ubicación…" : "Usar mi ubicación (opcional)"}
        </button>
      )}
      <p className="mt-1.5 text-sm text-suave">Si estás en el lugar de la entrega, marcala: el chofer llega directo.</p>
      {(problema || error) && <p role="alert" className="mt-1 text-sm text-error">{problema || error}</p>}
    </div>
  );
}

function Aviso({ children }: { children: React.ReactNode }) {
  return <p className="rounded-xl bg-aviso p-4 text-[0.95rem] text-texto/80">{children}</p>;
}

function Fila({ t, v, irA }: { t: string; v: string; irA?: () => void }) {
  return (
    <div className="flex items-start gap-3 px-4 py-3">
      <div className="flex-1">
        <dt className="text-xs font-semibold uppercase tracking-wide text-suave">{t}</dt>
        <dd className="mt-0.5">{v}</dd>
      </div>
      {irA && <button type="button" onClick={irA} className="text-sm font-semibold text-verde">Cambiar</button>}
    </div>
  );
}


/**
 * Precio en el resumen, servicio por servicio (particulares en San Francisco tienen la tarifa a la vista).
 * Tierra y movimiento de suelo los confirma EKONO.
 */
function PrecioResumen({ p, precios }: { p: Pedido; precios?: PreciosPublicos }) {
  const fuera = !p.esSanFrancisco;
  const particular = p.tipoCliente === "particular";
  const mes = (n: number) => (n === 1 ? "1 mes" : `${n} meses`);
  const lineas = serviciosOrdenados(p.servicios).map((s) => {
    const v = particular ? (s === "volquete" ? precios?.volquete : s === "obrador" ? precios?.obrador : s === "bano" ? precios?.bano : null) : null;
    const titulo = nombreServicio(s);
    if (!particular) return { titulo, valor: "Tarifa de tu empresa" };
    if (s === "tierra" || s === "movimiento") return { titulo, valor: "Te lo confirmamos" };
    if (v == null) return { titulo, valor: "Lo confirma EKONO" };
    if (s === "obrador") {
      const n = p.obradorCantidad;
      return { titulo, valor: pesos(v * n * p.obradorMeses), detalle: `${n === 1 ? "" : `${n} obradores × `}${mes(p.obradorMeses)} × ${pesos(v)}` };
    }
    if (s === "bano") {
      const n = p.banosCantidad;
      return { titulo, valor: pesos(v * n * p.banosMeses), detalle: `${n === 1 ? "1 baño" : `${n} baños`} × ${mes(p.banosMeses)} × ${pesos(v)}` };
    }
    return { titulo, valor: pesos(v) };
  });
  const combo = particular && p.servicios.includes("obrador") && p.servicios.includes("bano") && precios
    ? ahorroCombo(precios, p.obradorMeses, p.banosMeses, Math.min(p.obradorCantidad, p.banosCantidad))
    : null;
  if (combo && combo.meses > 0)
    lineas.push({ titulo: "Combo obrador + baño", valor: `− ${pesos(combo.total)}`, detalle: `${mes(combo.meses)} × ${pesos(combo.porMes)} de descuento` });
  // Total cuando todo lo pedido tiene precio a la vista (volquete, obrador y baño).
  const conPrecio = particular && p.servicios.every((s) => s === "volquete" || s === "obrador" || s === "bano");
  const total = conPrecio && precios
    ? (p.servicios.includes("volquete") && precios.volquete ? precios.volquete : 0) +
      (p.servicios.includes("obrador") && precios.obrador ? precios.obrador * p.obradorCantidad * p.obradorMeses : 0) +
      (p.servicios.includes("bano") && precios.bano ? precios.bano * p.banosCantidad * p.banosMeses : 0) -
      (combo?.total ?? 0)
    : 0;
  const notas = [
    particular && p.servicios.includes("tierra") && "La tierra depende de la disponibilidad: EKONO te confirma el precio por WhatsApp.",
    particular && p.servicios.includes("movimiento") && "El movimiento de suelo se presupuesta después de charlarlo.",
    fuera && "EKONO analiza el traslado según la distancia y te confirma el total por WhatsApp antes de aprobar el pedido.",
  ].filter(Boolean);
  return (
    <div className="space-y-1 rounded-xl bg-aviso px-4 py-3">
      {(particular ? lineas : [{ titulo: "Precio", valor: "Tarifa de tu empresa" }]).map((l) => (
        <div key={l.titulo}>
          <div className="flex items-center justify-between gap-3">
            <span className="font-bold">{l.titulo}</span>
            <span className="text-right font-display font-extrabold text-verde">{l.valor}</span>
          </div>
          {"detalle" in l && l.detalle && <p className="text-right text-xs text-texto/60">{l.detalle}</p>}
        </div>
      ))}
      {total > 0 && lineas.length > 1 && (
        <div className="flex items-center justify-between gap-3 border-t border-verde/20 pt-1">
          <span className="font-bold">Total</span>
          <span className="text-right font-display text-lg font-extrabold text-verde">{pesos(total)}</span>
        </div>
      )}
      {fuera && (
        <div className="flex items-center justify-between gap-3">
          <span className="font-bold">Traslado a {p.localidad.trim() || "tu localidad"}</span>
          <span className="text-right font-display font-extrabold text-verde">A definir</span>
        </div>
      )}
      {notas.length > 0 && <p className="pt-1 text-sm text-texto/70">{notas.join(" ")}</p>}
    </div>
  );
}

/**
 * Invitación al combo obrador + baño químico en el primer paso: quien pide uno suele necesitar
 * el otro. Con uno solo elegido, ofrece sumar el otro con el precio del combo.
 */
function InvitacionCombo({ precios, obrador, bano, onSumar }: { precios?: PreciosPublicos; obrador: boolean; bano: boolean; onSumar: (s: Servicio) => void }) {
  if (!precios?.obrador || !precios.bano || !precios.combo) return null;
  const sueltos = precios.obrador + precios.bano;
  if (precios.combo >= sueltos) return null;
  if (obrador && bano)
    return (
      <div role="status" className="mt-4 rounded-xl border-2 border-verde bg-sel px-4 py-3">
        <p className="font-bold text-verde">✓ {TITULO_COMBO}</p>
        <p className="text-[0.95rem]">
          Particulares: <strong>{pesos(precios.combo)} por mes</strong> los dos juntos.
        </p>
      </div>
    );
  // Aparece recién cuando eligen obrador o baño: al que pide otra cosa no le suma.
  if (!obrador && !bano) return null;
  const falta: Servicio = obrador ? "bano" : "obrador";
  return (
    <div className={"mt-4 rounded-xl border-2 border-amber-400 bg-amber-50 px-4 py-3"}>
      <p className="font-bold">
        {falta === "bano" ? "¿Le sumás un baño químico?" : "¿Le sumás un obrador?"}
      </p>
      <p className="text-[0.95rem]">
        Obrador + baño químico juntos: <strong>{pesos(precios.combo)} por mes</strong> en vez de {pesos(sueltos)}.
      </p>
      <button type="button" onClick={() => onSumar(falta)} className="mt-2 rounded-lg bg-verde px-4 py-2 text-sm font-bold text-white">
        + Sumar {falta === "bano" ? "baño químico" : "obrador"}
      </button>
    </div>
  );
}
