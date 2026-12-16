// Entrenos de Garmin (get_activities_by_date): gym = strength_training,
// pádel = paddelball. Las "Actividad por tiempo" (stop_watch) no se sabe qué
// fueron: se muestran para que puedas marcarlas a mano.
import { addDays, todayISO } from "./dates";
import { explainMcpError, GARMIN_SERVER, getCapability, readTool } from "./claude-runtime";

export type ActivityKind = "gym" | "padel" | "cardio" | "otro";
export type Activity = {
  id: string;
  name: string;
  type: string;
  kind: ActivityKind;
  date: string; // hora local del reloj
  time: string;
  minutes: number;
  calories: number | null;
  avgHr: number | null;
};

export function activityKind(type: string, name = ""): ActivityKind {
  const t = `${type} ${name}`.toLowerCase();
  if (/strength|fuerza|weight/.test(t)) return "gym";
  if (/padel|paddel|p[a\u00e1]del|tennis|pickle/.test(t)) return "padel";
  if (/cardio|run|walk|bike|cycl|surf|swim|elliptical|hiit/.test(t)) return "cardio";
  return "otro";
}

/* eslint-disable @typescript-eslint/no-explicit-any */
export function parseActivities(payload: any): Activity[] {
  const out: Activity[] = [];
  for (const a of payload?.activities ?? []) {
    const st = String(a?.start_time ?? "");
    if (!/^\d{4}-\d{2}-\d{2}/.test(st)) continue;
    out.push({
      id: String(a.id),
      name: String(a.name ?? a.type ?? "Actividad"),
      type: String(a.type ?? ""),
      kind: activityKind(String(a.type ?? ""), String(a.name ?? "")),
      date: st.slice(0, 10),
      time: st.slice(11, 16),
      minutes: Math.round(Number(a.duration_seconds ?? 0) / 60),
      calories: a.calories != null ? Math.round(Number(a.calories)) : null,
      avgHr: a.avg_hr_bpm != null ? Math.round(Number(a.avg_hr_bpm)) : null,
    });
  }
  return out.sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));
}

export type ActivitiesState = { available: boolean; loading: boolean; items: Activity[]; error: string | null };
let state: ActivitiesState = { available: false, loading: false, items: [], error: null };
const listeners = new Set<(s: ActivitiesState) => void>();
let started = false;
const emit = (s: ActivitiesState) => {
  state = s;
  listeners.forEach((fn) => fn(s));
};
export const getActivitiesState = () => state;

export function subscribeActivities(fn: (s: ActivitiesState) => void) {
  listeners.add(fn);
  if (!started) {
    started = true;
    void load();
  }
  return () => listeners.delete(fn);
}

async function load() {
  const mcp = await getCapability("mcp");
  if (!mcp) return;
  emit({ ...state, available: true, loading: true });
  const today = todayISO();
  try {
    const payload = await readTool(mcp, GARMIN_SERVER, "get_activities_by_date", { start_date: addDays(today, -27), end_date: today, page_size: 100 });
    emit({ available: true, loading: false, items: parseActivities(payload), error: null });
  } catch (err) {
    emit({ available: true, loading: false, items: [], error: explainMcpError(err, "Garmin") });
  }
}
