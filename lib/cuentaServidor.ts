import "server-only";
import { supabaseAdmin } from "@/lib/supabaseServer";
import { NOMBRE_ITEM } from "@/lib/panel";
import { type Linea, fechaNumerica, importeDe, restarDia, sumarMeses } from "@/lib/cuenta";

const ZONA = "America/Argentina/Cordoba";
const diaAR = (ts: string) => new Intl.DateTimeFormat("en-CA", { timeZone: ZONA }).format(new Date(ts));
const MENSUALES = new Set(["obrador", "bano"]);

type Item = { servicio: string; descripcion: string | null; cantidad: number; meses: number | null; precio_unitario: number | null };
type PedidoCuenta = { id: string; codigo_publico: string; estado: string; tipo: string | null; direccion: string; localidad: string | null; entregado_en: string | null; pedido_items: Item[] };

/** Pedidos de una empresa (por CUIT) que ya se entregaron alguna vez. */
async function pedidosEntregados(cuit: string) {
  const { data } = await supabaseAdmin()
    .from("pedidos")
    .select("id, codigo_publico, estado, tipo, direccion, localidad, entregado_en, pedido_items(servicio, descripcion, cantidad, meses, precio_unitario)")
    .eq("cuit", cuit.trim())
    .not("entregado_en", "is", null)
    .order("entregado_en");
  return (data ?? []) as PedidoCuenta[];
}

const domicilio = (p: PedidoCuenta) => (p.localidad && p.localidad !== "San Francisco" ? `${p.direccion} (${p.localidad})` : p.direccion);
const precio = (n: number | null) => (n == null ? null : Number(n));

function concepto(it: Item, mensual: boolean) {
  const nombre = NOMBRE_ITEM[it.servicio] ?? it.descripcion ?? it.servicio;
  if (it.servicio.startsWith("tierra_")) return it.descripcion || nombre;
  return mensual ? `Alquiler ${nombre.toLowerCase()} (por mes)` : nombre;
}

/**
 * Líneas sugeridas para el resumen de un mes: lo entregado en ese mes (cada servicio con su
 * precio) y las renovaciones de obradores y baños que siguen en obra y empiezan un mes nuevo.
 * El combo obrador + baño (1 y 1, mismos meses) va en una sola línea, como en los resúmenes de siempre.
 */
export async function lineasDelMes(cuit: string, periodo: string, tarifas: Record<string, number> = {}): Promise<Linea[]> {
  // Si el pedido no tiene precio cargado, se usa la tarifa propia de la empresa.
  const pedidos = (await pedidosEntregados(cuit)).map((p) => ({
    ...p,
    pedido_items: p.pedido_items.map((i) => ({ ...i, precio_unitario: i.precio_unitario ?? tarifas[i.servicio] ?? null })),
  }));
  const lineas: Linea[] = [];
  const delMes = (iso: string) => iso.slice(0, 7) === periodo;

  for (const p of pedidos) {
    const entrega = diaAR(p.entregado_en!);
    const dom = domicilio(p);
    const obrador = p.pedido_items.find((i) => i.servicio === "obrador" && i.cantidad === 1);
    const bano = p.pedido_items.find((i) => i.servicio === "bano" && i.cantidad === 1);
    const combo = obrador && bano && (obrador.meses ?? 1) === (bano.meses ?? 1) ? { meses: obrador.meses ?? 1, precio: obrador.precio_unitario != null && bano.precio_unitario != null ? precio(obrador.precio_unitario)! + precio(bano.precio_unitario)! : null } : null;
    const items = combo ? p.pedido_items.filter((i) => i !== obrador && i !== bano) : p.pedido_items;

    // Lo entregado este mes.
    if (delMes(entrega)) {
      if (combo) {
        const l = { domicilio: dom, concepto: "Alquiler combo (Obrador + Baño químico) (por mes)", cantidad: combo.meses, fechas: `${fechaNumerica(entrega)} - ${fechaNumerica(restarDia(sumarMeses(entrega, combo.meses)))}`, precio: combo.precio, importe: null as number | null };
        l.importe = importeDe(l);
        lineas.push(l);
      }
      for (const it of items) {
        const mensual = MENSUALES.has(it.servicio);
        const meses = mensual ? it.meses ?? 1 : 1;
        const l = {
          domicilio: dom,
          concepto: concepto(it, mensual),
          cantidad: it.cantidad * meses,
          fechas: mensual ? `${fechaNumerica(entrega)} - ${fechaNumerica(restarDia(sumarMeses(entrega, meses)))}` : fechaNumerica(entrega),
          precio: precio(it.precio_unitario),
          importe: null as number | null,
        };
        l.importe = importeDe(l);
        lineas.push(l);
      }
    }

    // Renovaciones: obrador o baño que sigue en obra y arranca un mes nuevo (ya pagado el período inicial).
    if (p.estado === "entregado") {
      const mensuales = combo ? [{ concepto: "Renovación combo (Obrador + Baño químico)", cantidad: 1, meses: combo.meses, precio: combo.precio }] : [];
      for (const it of items.filter((i) => MENSUALES.has(i.servicio)))
        mensuales.push({ concepto: `Renovación alquiler ${(NOMBRE_ITEM[it.servicio] ?? it.servicio).toLowerCase()}`, cantidad: it.cantidad, meses: it.meses ?? 1, precio: precio(it.precio_unitario) });
      for (const m of mensuales) {
        for (let k = m.meses; k < 120; k++) {
          const inicio = sumarMeses(entrega, k);
          if (inicio.slice(0, 7) > periodo) break;
          if (!delMes(inicio)) continue;
          const l = { domicilio: dom, concepto: m.concepto, cantidad: m.cantidad, fechas: `${fechaNumerica(inicio)} - ${fechaNumerica(restarDia(sumarMeses(inicio, 1)))}`, precio: m.precio, importe: null as number | null };
          l.importe = importeDe(l);
          lineas.push(l);
        }
      }
    }
  }

  // Volquetes del mismo domicilio y precio en una sola línea, con sus fechas (como en los resúmenes de siempre).
  const juntas: Linea[] = [];
  for (const l of lineas) {
    const igual = juntas.find((j) => j.domicilio === l.domicilio && j.concepto === l.concepto && j.precio === l.precio && !j.fechas.includes(" - ") && !l.fechas.includes(" - "));
    if (igual) {
      igual.cantidad += l.cantidad;
      igual.fechas = [...new Set([...igual.fechas.split(", "), l.fechas])].join(", ");
      igual.importe = importeDe(igual);
    } else juntas.push({ ...l });
  }
  return juntas.sort((a, b) => a.domicilio.localeCompare(b.domicilio));
}

/** Total emitido, pagado y saldo de una empresa. */
export async function saldoEmpresa(empresaId: string) {
  const db = supabaseAdmin();
  const [{ data: res }, { data: pagos }] = await Promise.all([
    db.from("resumenes_cuenta").select("total").eq("empresa_id", empresaId).not("emitido_en", "is", null),
    db.from("pagos_empresa").select("monto").eq("empresa_id", empresaId),
  ]);
  const facturado = (res ?? []).reduce((n, r) => n + Number(r.total), 0);
  const pagado = (pagos ?? []).reduce((n, r) => n + Number(r.monto), 0);
  return { facturado, pagado, saldo: facturado - pagado };
}
