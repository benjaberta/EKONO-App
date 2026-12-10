import PedidoWizard from "@/components/PedidoWizard";
import Contactos from "@/components/Contactos";
import Logo from "@/components/Logo";
import { preciosPublicos } from "@/lib/tarifas";

export default async function Home() {
  // Teléfonos de contacto: se leen en el servidor desde .env.local / Vercel.
  const tel = process.env.EKONO_TEL ?? "";
  const wapp = process.env.EKONO_WAPP ?? "";
  const precios = await preciosPublicos();

  return (
    <div className="md:flex md:min-h-dvh md:items-center md:justify-center md:gap-16 md:p-10">
      <aside className="hidden max-w-sm text-white md:block">
        <Logo className="-ml-2 h-20 w-auto" color="#12a150" linea="#12a150" />
        <h2 className="mt-8 font-display text-4xl font-black uppercase leading-[1.05] tracking-tight">
          Soluciones integrales
          <br />
          <span className="text-verde-vivo">para la construcción</span>
        </h2>
        <p className="mt-5 text-white/70">
          Volquetes, obradores, baños químicos, tierra y movimiento de suelo. Hacé tu pedido en un minuto y EKONO te confirma por WhatsApp.
        </p>
        <ul className="mt-6 space-y-2 font-display text-sm font-bold uppercase tracking-wide text-white/90">
          {["Alquiler de volquetes", "Obradores", "Baños químicos", "Tierra negra, colorada y mezcla", "Movimiento de suelo", "Tarifas acordadas para empresas"].map((t) => (
            <li key={t}><span className="text-verde-vivo">▪</span> {t}</li>
          ))}
        </ul>
        <div className="mt-10">
          <Contactos tel={tel} wapp={wapp} oscuro />
        </div>
      </aside>
      <div className="md:w-[440px] md:shrink-0">
        <PedidoWizard tel={tel} wapp={wapp} precios={precios} pie={<Contactos tel={tel} wapp={wapp} />} />
      </div>
    </div>
  );
}
