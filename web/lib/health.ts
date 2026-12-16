// Peso: pesajes de Garmin (foto incrustada como window.__GARMIN__ o leídos en
// vivo en claude.ai, lib/health-live.ts) + los que Diego anota a mano.
// Nunca se muestran números inventados.
import { addDays, shortDate, todayISO, TZ } from "./dates";

export type GarminSnapshot = {
  synced_at: string; // ISO con zona
  weights: { date: string; kg: number }[];
  today: { date: string };
};

declare global {
  interface Window {
    __GARMIN__?: GarminSnapshot;
  }
}

export function getSnapshot(): GarminSnapshot | null {
  return (typeof window !== "undefined" && window.__GARMIN__) || null;
}

const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
const fmtKg = (n: number) => n.toFixed(1);
const signed = (n: number, digits = 1) => `${n > 0 ? "+" : n < 0 ? "−" : ""}${Math.abs(n).toFixed(digits)}`;

/** Media de los pesajes de los 7 días que terminan en `date` (incluido). */
export function trendAt(weights: { date: string; kg: number }[], date: string): number | null {
  const from = addDays(date, -6);
  return avg(weights.filter((w) => w.date >= from && w.date <= date).map((w) => w.kg));
}

export type WeightPoint = { date: string; kg: number; source: "garmin" | "manual"; id?: string };

/** Peso: último registro, tendencia de 7 días, ritmo semanal y datos del gráfico.
 *  Junta los pesajes de Garmin y los que anotas a mano. Sin meta: solo la tendencia. */
export function weightView(points: WeightPoint[], ref = todayISO()) {
  const w = [...points].sort((a, b) => a.date.localeCompare(b.date) || (a.source === "manual" ? 1 : -1));
  // Para la tendencia: un valor por día (media si hay varios).
  const perDay = new Map<string, number[]>();
  for (const p of w) perDay.set(p.date, [...(perDay.get(p.date) ?? []), p.kg]);
  const daily = [...perDay].map(([date, kgs]) => ({ date, kg: avg(kgs)! }));

  const last = w.at(-1) ?? null;
  const prevDay = daily.filter((d) => last && d.date < last.date).at(-1) ?? null;
  const trendNow = trendAt(daily, ref);
  const trendWeekAgo = trendAt(daily, addDays(ref, -7));
  const weekly = trendNow !== null && trendWeekAgo !== null ? trendNow - trendWeekAgo : null;
  const first28 = daily.find((d) => d.date >= addDays(ref, -27)) ?? null;

  const chartStart = addDays(ref, -27);
  const inRange = daily.filter((p) => p.date >= chartStart && p.date <= ref);
  return {
    last,
    lastLabel: last ? `${fmtKg(last.kg)} kg` : "—",
    lastSub: last ? `${last.date === ref ? "Hoy" : shortDate(last.date)}${prevDay ? ` · ${signed(last.kg - prevDay.kg)} vs ${shortDate(prevDay.date)}` : ""}` : "Anota tu primer peso",
    trend: trendNow,
    trendLabel: trendNow !== null ? `${fmtKg(trendNow)} kg` : "—",
    weekly,
    weeklyLabel: weekly !== null ? `${signed(weekly, 2)} kg/sem` : "—",
    change28: first28 && last && first28.date < last.date ? last.kg - first28.kg : null,
    chart: { start: chartStart, days: 28, points: inRange, trend: inRange.map((p) => ({ date: p.date, kg: trendAt(daily, p.date)! })) },
    count: w.length,
  };
}

export const LB_PER_KG = 2.20462;
export const toKg = (value: number, unit: "kg" | "lb") => Math.round((unit === "lb" ? value / LB_PER_KG : value) * 100) / 100;

export function syncedLabel(snap: GarminSnapshot) {
  const synced = new Date(snap.synced_at);
  return `${shortDate(todayISO(synced))} ${synced.toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit", timeZone: TZ })}`;
}
