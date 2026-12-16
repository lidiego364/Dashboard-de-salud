"use client";

import { AreaTasksCard, PageTitle } from "@/components/Cards";
import { CardPanel, OtherSpending } from "@/components/os/CreditCard";
import { WellsFargoSection } from "@/components/fin/WellsFargo";
import { useCard } from "@/components/useLive";

// Finanzas: la tarjeta de crédito BBVA (correos de cada compra), el resto del gasto
// del mes en Lima y, plegada, la cuenta de Wells Fargo de Miami.
export default function FinanzasPage() {
  const card = useCard();
  return (
    <>
      <PageTitle
        title="Finanzas"
        sub={card.syncedAt ? `Leído de tus correos de BBVA a las ${new Date(card.syncedAt).toLocaleTimeString("es-PE", { hour: "2-digit", minute: "2-digit" })}` : "Cada compra con tu tarjeta llega por correo: aquí se suma sola"}
      />
      <CardPanel />
      <OtherSpending />
      <div style={{ marginBottom: 16 }}>
        <AreaTasksCard area="fin" title="Pendientes de dinero" compact />
      </div>
      <details className="fold">
        <summary>
          <i className="ph ph-caret-right" /> <i className="ph ph-bank" /> Cuenta de Miami (Wells Fargo)
        </summary>
        <div style={{ paddingTop: 12 }}>
          <WellsFargoSection />
        </div>
      </details>
    </>
  );
}
