"use client";

import { useState } from "react";
import { Card } from "@/components/Cards";
import { useCard } from "@/components/useLive";
import { CARD, cardSummary, refreshCard, type CardMove } from "@/lib/bbva";
import { relativeDays, shortDate, todayISO } from "@/lib/dates";
import { FIN_CATEGORIES } from "@/lib/types";

export const soles = (n: number, cents = true) =>
  `S/ ${n.toLocaleString("es-PE", { minimumFractionDigits: cents ? 2 : 0, maximumFractionDigits: cents ? 2 : 0 })}`;

/** Recomendación: usar menos del 30 % de la línea. */
const SAFE_PCT = 30;

function Unavailable({ state }: { state: ReturnType<typeof useCard> }) {
  if (!state.available) return <div className="empty">Abre Diego OS en claude.ai para leer los correos de tu tarjeta BBVA.</div>;
  if (state.loading && !state.moves.length) return <div className="empty">Leyendo los correos de BBVA…</div>;
  if (state.error) return <div className="empty">{state.error}</div>;
  return null;
}

/** Barra de uso de la línea con la marca del 30 %. */
function UsageBar({ pct }: { pct: number }) {
  const color = pct > 70 ? "#b3261e" : pct > SAFE_PCT ? "var(--color-accent)" : "#3f9a5b";
  return (
    <div className="bar" style={{ height: 10 }} aria-label={`Usas el ${pct.toFixed(0)} % de tu línea`}>
      <span style={{ width: `${Math.max(pct, 1.5)}%`, background: color }} />
      <i style={{ position: "absolute", top: -2, bottom: -2, left: `${SAFE_PCT}%`, width: 2, background: "var(--color-neutral-400)", opacity: 0.5 }} title="30 %: lo recomendable" />
    </div>
  );
}

/** Resumen corto para "Hoy". */
export function CardMini() {
  const state = useCard();
  const empty = <Unavailable state={state} />;
  const s = cardSummary(state.moves);
  return (
    <Card style={{ gap: 10 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <div className="card-kicker">Tarjeta BBVA ·{CARD.last4}</div>
        <span className="small muted" style={{ marginLeft: "auto" }}>
          Pagas el {shortDate(s.due)} · {relativeDays(s.due).toLowerCase()}
        </span>
      </div>
      {state.moves.length || (state.available && !state.loading && !state.error) ? (
        <>
          <div style={{ display: "flex", alignItems: "baseline", gap: 8, flexWrap: "wrap" }}>
            <span style={{ fontSize: 26, fontWeight: 500, letterSpacing: "-0.02em" }}>{soles(s.debt)}</span>
            <span className="small muted">de {soles(CARD.limit, false)} usados · te quedan {soles(s.available)}</span>
          </div>
          <UsageBar pct={s.usedPct} />
          {s.credit[0] && (
            <div className="small muted ellipsis">
              Último: {s.credit[0].merchant} · {soles(s.credit[0].amount)} · {relativeDays(s.credit[0].date).toLowerCase()}
            </div>
          )}
        </>
      ) : (
        empty
      )}
    </Card>
  );
}

function MoveRow({ m }: { m: CardMove }) {
  const cat = FIN_CATEGORIES[m.category];
  return (
    <div className="list-row">
      <span className="icon-pill">
        <i className={cat.icon} />
      </span>
      <span style={{ display: "flex", flexDirection: "column", minWidth: 0, flex: 1 }}>
        <span className="ellipsis" style={{ fontSize: 14 }}>
          {m.merchant}
        </span>
        <span className="small muted">
          {shortDate(m.date)}
          {m.time ? ` · ${m.time}` : ""} · {cat.label}
          {m.kind === "consumo" && m.card && m.card !== CARD.last4 ? ` · ·${m.card}` : ""}
        </span>
      </span>
      <span style={{ fontSize: 14, fontVariantNumeric: "tabular-nums", color: m.kind === "pago" ? "#3f9a5b" : undefined, whiteSpace: "nowrap" }}>
        {m.kind === "pago" ? "−" : ""}
        {m.currency === "USD" ? `US$ ${m.amount.toFixed(2)}` : soles(m.amount)}
      </span>
    </div>
  );
}

/** Panel completo de la tarjeta de crédito (Finanzas). */
export function CardPanel() {
  const state = useCard();
  const today = todayISO();
  const s = cardSummary(state.moves, today);
  const [showAll, setShowAll] = useState(false);
  const ready = state.moves.length > 0 || (state.available && !state.loading && !state.error);
  const byCat = new Map<string, number>();
  for (const m of s.credit) if (m.currency === "PEN") byCat.set(m.category, (byCat.get(m.category) ?? 0) + m.amount);
  const cats = [...byCat].sort((a, b) => b[1] - a[1]);
  const totalCredit = cats.reduce((a, [, v]) => a + v, 0);
  const pagos = state.moves.filter((m) => m.kind === "pago" && m.date >= CARD.start);

  return (
    <>
      <div className="grid-main" style={{ marginBottom: 16 }}>
        <Card style={{ padding: "20px 22px", gap: 14 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            <i className="ph ph-credit-card" style={{ fontSize: 20, color: "var(--color-accent)" }} />
            <div className="card-title">
              BBVA {CARD.name} ·{CARD.last4}
            </div>
            <button className="btn btn-ghost" style={{ marginLeft: "auto", fontSize: 12 }} onClick={refreshCard} disabled={state.loading || !state.available}>
              <i className={state.loading ? "ph ph-arrows-clockwise" : "ph ph-arrow-clockwise"} /> {state.loading ? "Leyendo…" : "Actualizar"}
            </button>
          </div>
          {!ready ? (
            <Unavailable state={state} />
          ) : (
            <>
              <div className="kpis" style={{ gridTemplateColumns: "repeat(3, minmax(0, 1fr))" }}>
                <div className="kpi">
                  <span className="kpi-label">Debes hoy</span>
                  <span className="kpi-value">{soles(s.debt)}</span>
                  <span className="kpi-sub">{s.spentUSD > 0 ? `+ US$ ${s.spentUSD.toFixed(2)} en dólares` : "Consumos − pagos"}</span>
                </div>
                <div className="kpi">
                  <span className="kpi-label">Disponible</span>
                  <span className="kpi-value">{soles(s.available)}</span>
                  <span className="kpi-sub">de {soles(CARD.limit, false)}</span>
                </div>
                <div className="kpi">
                  <span className="kpi-label">Fecha de pago</span>
                  <span className="kpi-value" style={{ color: s.daysToDue <= 5 && s.debt > 0 ? "var(--color-accent-300)" : undefined }}>
                    {shortDate(s.due)}
                  </span>
                  <span className="kpi-sub">{s.daysToDue === 0 ? "Hoy" : `En ${s.daysToDue} días`}</span>
                </div>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                <div className="small muted" style={{ display: "flex" }}>
                  <span>Usas el {s.usedPct.toFixed(0)} % de tu línea</span>
                  <span style={{ marginLeft: "auto" }}>Ideal: menos de {SAFE_PCT} % ({soles((CARD.limit * SAFE_PCT) / 100, false)})</span>
                </div>
                <UsageBar pct={s.usedPct} />
              </div>
              <div className="small muted">
                Esta semana: {soles(s.week)} · {s.lastPay ? `último pago ${soles(s.lastPay.amount)} el ${shortDate(s.lastPay.date)}` : "todavía no hay pagos"}
              </div>
            </>
          )}
        </Card>

        <div className="stack">
          <div className="callout">
            <i className="ph ph-warning-circle" />
            <div>
              <b>Paga siempre el total, no el mínimo.</b> Tu tarjeta tiene TEA de {CARD.tea}% (TCEA {CARD.tcea}%): si dejas saldo, los intereses casi duplican la deuda en un año. Pagando el total antes del {CARD.payDay} no pagas nada de interés.
            </div>
          </div>
          <Card style={{ gap: 6 }}>
            <div className="card-kicker">Reglas para esta tarjeta</div>
            <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13, lineHeight: 1.55 }}>
              <li>Úsala solo para lo que ya tienes en tu cuenta.</li>
              <li>Mantén el uso debajo de {soles((CARD.limit * SAFE_PCT) / 100, false)} para cuidar tu historial.</li>
              <li>Paga apenas llegue el estado de cuenta (el {CARD.payDay} es el límite).</li>
              <li>Membresía: {soles(CARD.membership, false)} al año. Pregunta si la exoneran por consumo mínimo.</li>
            </ul>
          </Card>
        </div>
      </div>

      {ready && (
        <div className="grid-main" style={{ marginBottom: 16 }}>
          <Card style={{ gap: 4 }}>
            <div style={{ display: "flex", alignItems: "baseline", gap: 8, marginBottom: 4 }}>
              <div className="card-title">Consumos con la tarjeta de crédito</div>
              <span className="small muted">{s.credit.length} desde que la activaste</span>
            </div>
            {s.credit.slice(0, showAll ? 200 : 8).map((m) => (
              <MoveRow key={m.id} m={m} />
            ))}
            {!s.credit.length && <div className="empty">Sin consumos todavía.</div>}
            {s.credit.length > 8 && (
              <button className="btn btn-ghost" style={{ alignSelf: "flex-start", fontSize: 12 }} onClick={() => setShowAll((x) => !x)}>
                {showAll ? "Ver menos" : `Ver los ${s.credit.length}`}
              </button>
            )}
          </Card>
          <div className="stack">
            <Card style={{ gap: 8 }}>
              <div className="card-kicker">¿En qué se va?</div>
              {cats.map(([c, v]) => (
                <div key={c} style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                  <div style={{ display: "flex", fontSize: 13 }}>
                    <span>
                      <i className={FIN_CATEGORIES[c as keyof typeof FIN_CATEGORIES].icon} /> {FIN_CATEGORIES[c as keyof typeof FIN_CATEGORIES].label}
                    </span>
                    <span style={{ marginLeft: "auto", fontVariantNumeric: "tabular-nums" }}>{soles(v)}</span>
                  </div>
                  <div className="bar" style={{ height: 5 }}>
                    <span style={{ width: `${(v / totalCredit) * 100}%`, background: "var(--color-accent-500)" }} />
                  </div>
                </div>
              ))}
              {!cats.length && <div className="empty">Aparece cuando haya consumos.</div>}
            </Card>
            <Card style={{ gap: 4 }}>
              <div className="card-kicker">Pagos a la tarjeta</div>
              {pagos.map((m) => (
                <MoveRow key={m.id} m={m} />
              ))}
              {!pagos.length && <div className="empty">Todavía no hay pagos.</div>}
            </Card>
          </div>
        </div>
      )}
    </>
  );
}

/** Gasto del mes fuera de la tarjeta de crédito: débito BBVA y Plin. */
export function OtherSpending() {
  const state = useCard();
  const ym = todayISO().slice(0, 7);
  const [showAll, setShowAll] = useState(false);
  if (!state.moves.length) return null;
  const month = state.moves.filter((m) => m.date.startsWith(ym));
  const debit = month.filter((m) => m.kind === "consumo" && m.card !== CARD.last4);
  const plin = month.filter((m) => m.kind === "plin");
  const credit = month.filter((m) => m.kind === "consumo" && m.card === CARD.last4);
  const sum = (xs: CardMove[]) => xs.filter((m) => m.currency === "PEN").reduce((a, m) => a + m.amount, 0);
  const list = [...debit, ...plin].sort((a, b) => (b.date + (b.time ?? "")).localeCompare(a.date + (a.time ?? "")));
  return (
    <Card style={{ gap: 10, marginBottom: 16 }}>
      <div style={{ display: "flex", alignItems: "baseline", gap: 8, flexWrap: "wrap" }}>
        <div className="card-title">Todo lo que gastaste este mes</div>
        <span className="small muted">Correos de BBVA</span>
      </div>
      <div className="kpis">
        <div className="kpi">
          <span className="kpi-label">Total</span>
          <span className="kpi-value">{soles(sum(credit) + sum(debit) + sum(plin), false)}</span>
        </div>
        <div className="kpi">
          <span className="kpi-label">Tarjeta de crédito</span>
          <span className="kpi-value" style={{ fontSize: 22 }}>{soles(sum(credit), false)}</span>
        </div>
        <div className="kpi">
          <span className="kpi-label">Débito</span>
          <span className="kpi-value" style={{ fontSize: 22 }}>{soles(sum(debit), false)}</span>
        </div>
        <div className="kpi">
          <span className="kpi-label">Plin / Yape</span>
          <span className="kpi-value" style={{ fontSize: 22 }}>{soles(sum(plin), false)}</span>
        </div>
      </div>
      <details className="fold" open={showAll} onToggle={(e) => setShowAll((e.target as HTMLDetailsElement).open)}>
        <summary className="small muted">
          <i className="ph ph-caret-right" /> Débito y Plin ({list.length})
        </summary>
        {list.map((m) => (
          <MoveRow key={m.id} m={m} />
        ))}
      </details>
    </Card>
  );
}
