import "server-only";
import webpush from "web-push";
import { supabaseAdmin } from "@/lib/supabaseServer";
import { hoyArgentina } from "@/lib/guardarPedido";
import { ACCION } from "@/lib/rutas";
import { urlBase } from "@/lib/url";

// Avisos al celular del chofer, aunque tenga la app cerrada. Sin las claves cargadas no se manda nada.

export const claveAvisos = () => (process.env.VAPID_PRIVATE_KEY ? (process.env.VAPID_PUBLIC_KEY ?? null) : null);

type Aviso = { titulo: string; texto: string; url: string; tag: string };

/** Manda el aviso a todos los celulares de esos choferes. Devuelve a cuántos llegó. */
export async function avisarChoferes(choferIds: string[], aviso: Aviso) {
  const publica = claveAvisos();
  if (!publica || !choferIds.length) return 0;
  const db = supabaseAdmin();
  const { data } = await db.from("avisos_chofer").select("id, endpoint, p256dh, auth").in("chofer_id", choferIds);
  const envios = await Promise.all(
    (data ?? []).map(async (s) => {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(aviso), {
          vapidDetails: { subject: urlBase().startsWith("https:") ? urlBase() : "https://ekono-app.vercel.app", publicKey: publica, privateKey: process.env.VAPID_PRIVATE_KEY! },
          TTL: 60 * 60 * 12,
          urgency: "high",
          timeout: 8000,
        });
        return true;
      } catch (e) {
        const codigo = (e as { statusCode?: number }).statusCode;
        // El celular desinstaló la app o sacó el permiso: no se le manda más.
        if (codigo === 404 || codigo === 410) await db.from("avisos_chofer").delete().eq("id", s.id);
        else console.error("aviso al chofer:", codigo ?? (e instanceof Error ? e.message : e));
        return false;
      }
    }),
  );
  return envios.filter(Boolean).length;
}

/** Quiénes van en ese camión ese día (misma regla que camionDelDia). */
async function choferesDelCamion(camionId: string, fecha: string) {
  const db = supabaseAdmin();
  const [{ data: dot }, { data: choferes }] = await Promise.all([
    db.from("dotaciones").select("chofer_id, camion_id").eq("fecha", fecha),
    db.from("choferes").select("id, camion_habitual_id").eq("activo", true).not("acceso_hash", "is", null),
  ]);
  const delDia = dot ?? [];
  const cargado = delDia.some((d) => d.camion_id === camionId);
  return (choferes ?? [])
    .filter((c) => {
      const propio = delDia.find((d) => d.chofer_id === c.id);
      return propio ? propio.camion_id === camionId : !cargado && c.camion_habitual_id === camionId;
    })
    .map((c) => c.id as string);
}

/** "hoy" o "mañana"; null si es otro día (no se avisa). */
function cuando(fecha: string | null) {
  const hoy = hoyArgentina();
  const manana = new Date(Date.parse(`${hoy}T12:00:00Z`) + 86_400_000).toISOString().slice(0, 10);
  return fecha === hoy ? "hoy" : fecha === manana ? "mañana" : null;
}
const enlaceHoja = (dia: "hoy" | "mañana") => (dia === "hoy" ? "/chofer" : "/chofer?dia=manana");

/** La oficina pasó a este camión las paradas de otro: un solo aviso para todas. */
export async function avisarHojaPasada(camionId: string, fecha: string, cantidad: number) {
  const dia = cuando(fecha);
  if (!claveAvisos() || !dia || !cantidad) return;
  try {
    await avisarChoferes(await choferesDelCamion(camionId, fecha), {
      titulo: `${cantidad === 1 ? "1 parada nueva" : `${cantidad} paradas nuevas`} para ${dia}`,
      texto: "Te pasaron las paradas de otro camión.",
      url: enlaceHoja(dia),
      tag: `hoja-${fecha}`,
    });
  } catch (e) {
    console.error("avisarHojaPasada:", e instanceof Error ? e.message : e);
  }
}

/** La oficina sumó una parada a la hoja de hoy o de mañana. Nunca frena ni rompe lo que hizo la oficina. */
export async function avisarParadaNueva(pedidoId: string) {
  if (!claveAvisos()) return;
  try {
    const { data: p } = await supabaseAdmin().from("pedidos").select("tipo, estado, direccion, camion_id, ruta_fecha").eq("id", pedidoId).maybeSingle();
    if (!p?.camion_id || p.estado !== "entrega_confirmada") return;
    const dia = cuando(p.ruta_fecha);
    if (!dia) return;
    const accion = (ACCION[p.tipo] ?? "ENTREGA").toLowerCase();
    await avisarChoferes(await choferesDelCamion(p.camion_id, p.ruta_fecha), {
      titulo: `Parada nueva para ${dia}`,
      texto: `${accion[0].toUpperCase()}${accion.slice(1)} · ${p.direccion}`,
      url: enlaceHoja(dia),
      tag: `hoja-${p.ruta_fecha}`, // varias seguidas: queda una sola en pantalla, la última
    });
  } catch (e) {
    console.error("avisarParadaNueva:", e instanceof Error ? e.message : e);
  }
}
