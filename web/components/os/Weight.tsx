"use client";

import { useState } from "react";
import { useData } from "@/components/DataProvider";
import { useHealth } from "@/components/useHealth";
import { WeightChart } from "@/components/WeightChart";
import { Card } from "@/components/Cards";
import { shortDate, todayISO } from "@/lib/dates";
import { LB_PER_KG, toKg } from "@/lib/health";

const UNIT_KEY = "diego-os:weight-unit";
const savedUnit = (): "kg" | "lb" => {
  try {
    return localStorage.getItem(UNIT_KEY) === "lb" ? "lb" : "kg";
  } catch {
    return "kg";
  }
};

/** Anotar el peso en kg o lb (siempre se guarda y se muestra en kg). */
export function WeightEntry({ onDone, autoFocus = false }: { onDone?: () => void; autoFocus?: boolean }) {
  const { create } = useData();
  const [unit, setUnit] = useState<"kg" | "lb">(savedUnit);
  const [value, setValue] = useState("");
  const [date, setDate] = useState(todayISO());
  const n = Number(value.replace(",", "."));
  const kg = n > 0 ? toKg(n, unit) : null;
  const valid = kg !== null && kg > 30 && kg < 250;

  const pickUnit = (u: "kg" | "lb") => {
    setUnit(u);
    try {
      localStorage.setItem(UNIT_KEY, u);
    } catch {}
  };

  return (
    <form
      style={{ display: "flex", flexDirection: "column", gap: 8 }}
      onSubmit={(e) => {
        e.preventDefault();
        if (!valid) return;
        create("weights", { date, kg: kg! });
        setValue("");
        onDone?.();
      }}
    >
      <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
        <input
          className="input"
          type="number"
          inputMode="decimal"
          step="0.1"
          min="0"
          placeholder={unit === "kg" ? "Ej. 85.4" : "Ej. 188.2"}
          aria-label={`Peso en ${unit}`}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          autoFocus={autoFocus}
          style={{ width: 120, flex: "1 1 100px" }}
        />
        <div className="seg" role="radiogroup" aria-label="Unidad">
          {(["kg", "lb"] as const).map((u) => (
            <label key={u} className="seg-opt">
              <input type="radio" name="weight-unit" checked={unit === u} onChange={() => pickUnit(u)} />
              {u}
            </label>
          ))}
        </div>
        <button className="btn btn-primary" disabled={!valid}>
          Guardar
        </button>
      </div>
      <div className="small muted" style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
        {kg !== null && unit === "lb" ? <span>= {kg.toFixed(1)} kg</span> : kg !== null ? <span>= {(kg * LB_PER_KG).toFixed(1)} lb</span> : <span>Se guarda en kg</span>}
        <span style={{ marginLeft: "auto" }}>
          <input className="input" type="date" aria-label="Fecha del pesaje" value={date} max={todayISO()} onChange={(e) => setDate(e.target.value || todayISO())} style={{ padding: "3px 6px", fontSize: 12 }} />
        </span>
      </div>
    </form>
  );
}

/** Tarjeta de peso: números, gráfico de 28 días, anotar y lista. */
export function WeightCard() {
  const health = useHealth();
  const { remove } = useData();
  const [showAll, setShowAll] = useState(false);
  if (!health) return null;
  const v = health.view;
  const recent = [...health.points].sort((a, b) => b.date.localeCompare(a.date)).slice(0, showAll ? 30 : 5);

  return (
    <Card style={{ padding: "18px 20px", gap: 14 }}>
      <div style={{ display: "flex", alignItems: "baseline", gap: 10, flexWrap: "wrap" }}>
        <div className="card-title">Peso</div>
        <span className="small muted">
          {health.loading
            ? "Leyendo Garmin…"
            : health.points.some((p) => p.source === "garmin")
              ? `Garmin · ${health.synced}`
              : "Tu Garmin no tiene pesajes recientes: anótalos aquí"}
        </span>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 12 }}>
        <div className="kpi">
          <span className="kpi-label">Último</span>
          <span className="kpi-value">{v.lastLabel}</span>
          <span className="kpi-sub">{v.lastSub}</span>
        </div>
        <div className="kpi">
          <span className="kpi-label">Tendencia 7 días</span>
          <span className="kpi-value" style={{ color: "var(--color-accent-300)" }}>
            {v.trendLabel}
          </span>
          <span className="kpi-sub">El número que importa</span>
        </div>
        <div className="kpi">
          <span className="kpi-label">Ritmo</span>
          <span className="kpi-value" style={{ fontSize: 20, paddingTop: 6 }}>
            {v.weeklyLabel}
          </span>
          <span className="kpi-sub">{v.change28 !== null ? `${v.change28 > 0 ? "+" : ""}${v.change28.toFixed(1)} kg en 28 días` : "Faltan pesajes"}</span>
        </div>
      </div>
      {v.chart.points.length > 1 ? (
        <WeightChart {...v.chart} />
      ) : (
        <div className="empty">Con 2 pesajes o más aparece el gráfico de los últimos 28 días.</div>
      )}
      <div style={{ borderTop: "1px solid var(--color-divider)", paddingTop: 12 }}>
        <div className="card-kicker" style={{ marginBottom: 8 }}>
          Anotar peso
        </div>
        <WeightEntry />
      </div>
      {recent.length > 0 && (
        <div>
          {recent.map((p, i) => (
            <div key={`${p.source}-${p.id ?? p.date}-${i}`} className="list-row" style={{ padding: "6px 0" }}>
              <span className="small muted" style={{ width: 54 }}>
                {shortDate(p.date)}
              </span>
              <span style={{ fontSize: 14, fontVariantNumeric: "tabular-nums" }}>{p.kg.toFixed(1)} kg</span>
              <span className="small muted">({(p.kg * LB_PER_KG).toFixed(1)} lb)</span>
              <span className="small muted" style={{ marginLeft: "auto" }}>
                {p.source === "garmin" ? <><i className="ph ph-watch" /> Garmin</> : "A mano"}
              </span>
              {p.source === "manual" && p.id && (
                <button className="btn btn-ghost btn-icon" aria-label="Borrar pesaje" onClick={() => remove("weights", p.id!)} style={{ width: 26, height: 26 }}>
                  <i className="ph ph-trash" style={{ fontSize: 14, color: "var(--color-neutral-500)" }} />
                </button>
              )}
            </div>
          ))}
          {health.points.length > 5 && (
            <button className="btn btn-ghost" style={{ fontSize: 12 }} onClick={() => setShowAll((s) => !s)}>
              {showAll ? "Ver menos" : `Ver ${Math.min(30, health.points.length)} pesajes`}
            </button>
          )}
        </div>
      )}
    </Card>
  );
}
