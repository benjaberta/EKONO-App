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
    <div className="md:flex md:min-h-dvh md:items-start md:justify-center md:gap-16 md:p-10">
      <aside className="hidden max-w-sm md:pt-3 text-white md:block">
        {/* Ocupa justo la primera pantalla (3.25rem = lo que hay arriba); el contacto empieza al bajar. */}
        <div className="min-h-[calc(100dvh-3.25rem)] pb-10">
          <Logo className="-ml-2 h-20 w-auto" color="#12a150" linea="#12a150" />
          <h2 className="mt-8 font-display text-4xl font-black uppercase leading-[1.05] tracking-tight">
            Soluciones integrales
            <br />
            <span className="text-verde-vivo">para la construcción</span>
          </h2>
          <p className="mt-5 text-white/70">
            Hacé tu pedido en un minuto y EKONO te confirma por WhatsApp.
          </p>
          <ul className="mt-7 space-y-3 font-display text-base font-semibold text-white/90">
            {["Volquetes", "Obradores", "Baños químicos", "Tierra", "Movimiento de suelo"].map((t) => (
              <li key={t} className="flex items-center gap-3"><span aria-hidden className="size-1.5 shrink-0 rounded-full bg-verde-vivo" />{t}</li>
            ))}
          </ul>
        </div>
        <Contactos tel={tel} wapp={wapp} oscuro />
      </aside>
      <div className="md:w-[440px] md:shrink-0">
        <PedidoWizard tel={tel} wapp={wapp} precios={precios} pie={<Contactos tel={tel} wapp={wapp} />} />
      </div>
    </div>
  );
}
