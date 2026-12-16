"use client";

import { AreaTasksCard, PageTitle } from "@/components/Cards";
import { CardPanel, DebitPanel, debitSummary, soles } from "@/components/os/CreditCard";
import { cardSummary } from "@/lib/bbva";
import { todayISO } from "@/lib/dates";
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
      {card.moves.length > 0 && <MonthSplit moves={card.moves} />}
      <SectionTitle icon="ph ph-credit-card" title="Tarjeta de crédito" sub="Lo que gastas aquí lo pagas el 5 de cada mes" />
      <CardPanel />
      <SectionTitle icon="ph ph-bank" title="Tarjeta de débito" sub="Sale directo de tu cuenta" />
      <DebitPanel />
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

function SectionTitle({ icon, title, sub }: { icon: string; title: string; sub: string }) {
  return (
    <div style={{ display: "flex", alignItems: "baseline", gap: 10, flexWrap: "wrap", margin: "28px 0 12px" }}>
      <h3 style={{ margin: 0, fontSize: 20, display: "flex", alignItems: "center", gap: 8 }}>
        <i className={icon} style={{ color: "var(--color-accent)" }} /> {title}
      </h3>
      <span className="small muted">{sub}</span>
    </div>
  );
}

/** Este mes, lado a lado: crédito vs. débito (son plata distinta). */
function MonthSplit({ moves }: { moves: Parameters<typeof cardSummary>[0] }) {
  const ym = todayISO().slice(0, 7);
  const credit = cardSummary(moves).credit.filter((m) => m.date.startsWith(ym) && m.currency === "PEN").reduce((a, m) => a + m.amount, 0);
  const d = debitSummary(moves);
  const total = credit + d.monthTotal + d.plinTotal || 1;
  const parts = [
    { label: "Crédito", value: credit, color: "var(--color-accent)" },
    { label: "Débito", value: d.monthTotal, color: "var(--color-neutral-400)" },
    { label: "Plin / Yape", value: d.plinTotal, color: "var(--color-neutral-700)" },
  ];
  return (
    <section className="card elev-sm" style={{ padding: "16px 18px", gap: 10 }}>
      <div className="card-kicker">Este mes por tarjeta</div>
      <div style={{ display: "flex", height: 10, borderRadius: 5, overflow: "hidden", background: "var(--color-neutral-800)" }}>
        {parts.map((p) => (
          <span key={p.label} style={{ width: `${(p.value / total) * 100}%`, background: p.color }} title={`${p.label}: ${soles(p.value)}`} />
        ))}
      </div>
      <div style={{ display: "flex", gap: 18, flexWrap: "wrap", fontSize: 13 }}>
        {parts.map((p) => (
          <span key={p.label} style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <span style={{ width: 9, height: 9, borderRadius: 2, background: p.color }} /> {p.label} <b style={{ fontWeight: 500 }}>{soles(p.value)}</b>
          </span>
        ))}
      </div>
    </section>
  );
}
