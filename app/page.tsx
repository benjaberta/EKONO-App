import PedidoWizard from "@/components/PedidoWizard";
import Contactos from "@/components/Contactos";
import Logo from "@/components/Logo";

export default function Home() {
  // Teléfonos de contacto: se leen en el servidor desde .env.local / Vercel.
  const tel = process.env.EKONO_TEL ?? "";
  const wapp = process.env.EKONO_WAPP ?? "";

  return (
    <div className="md:flex md:min-h-dvh md:items-center md:justify-center md:gap-16 md:p-10">
      <aside className="hidden max-w-sm text-white md:block">
        <div className="inline-block rounded-2xl bg-verde px-6 py-4">
          <Logo className="h-16 w-auto" />
        </div>
        <h2 className="mt-8 font-display text-4xl font-black uppercase leading-[1.05] tracking-tight">
          Todo para tu obra,
          <br />
          <span className="text-lima">en un solo lugar</span>
        </h2>
        <p className="mt-5 text-white/75">
          Volquetes, tierra, obradores y baños químicos. Hacé tu pedido en un minuto y EKONO te confirma por WhatsApp.
        </p>
        <ul className="mt-6 space-y-2 font-display text-sm font-bold uppercase tracking-wide text-white/90">
          <li><span className="text-lima">▪</span> Alquiler de volquetes</li>
          <li><span className="text-lima">▪</span> Obradores con triple cerradura</li>
          <li><span className="text-lima">▪</span> Baños químicos</li>
          <li><span className="text-lima">▪</span> Tarifas acordadas para empresas</li>
        </ul>
        <div className="mt-10">
          <Contactos tel={tel} wapp={wapp} oscuro />
        </div>
      </aside>
      <div className="md:w-[440px] md:shrink-0">
        <PedidoWizard tel={tel} wapp={wapp} pie={<Contactos tel={tel} wapp={wapp} />} />
      </div>
    </div>
  );
}
