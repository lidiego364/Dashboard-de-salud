"use client";

import { useData } from "@/components/DataProvider";
import { useActivities } from "@/components/useLive";
import { addDays, dayNum, dowShort, todayISO } from "@/lib/dates";
import { blocksFor, inPlan, mondayOf } from "@/lib/plan";
import { useCalendar } from "@/components/useCalendar";
import type { Activity } from "@/lib/activities";

export type DayTraining = {
  date: string;
  gym: { planned: boolean; label: string | null; done: boolean; via: "garmin" | "manual" | null; manualId: string | null };
  padel: { planned: boolean; done: boolean; via: "garmin" | "manual" | null; manualId: string | null };
  /** Actividades sin tipo claro (Actividad por tiempo) de ese día. */
  unknown: Activity[];
};

/** Semana de entreno (lun–dom): lo planeado vs. lo hecho (Garmin o marcado a mano). */
export function useTrainingWeek(offsetWeeks = 0) {
  const { training, create, remove } = useData();
  const acts = useActivities();
  const cal = useCalendar();
  const today = todayISO();
  const monday = addDays(mondayOf(today, addDays), offsetWeeks * 7);
  // El calendario solo cubre esta semana y las 2 siguientes; para otras semanas se usa el plan.
  const calOk = cal.available && !cal.loading && !cal.error && offsetWeeks >= 0 && offsetWeeks <= 2;
  const days: DayTraining[] = Array.from({ length: 7 }, (_, i) => {
    const date = addDays(monday, i);
    const plan = blocksFor(date, calOk ? cal.week : null);
    // "Gym de reposición" del sábado no cuenta como planeado: solo si faltaste.
    const gymPlan = plan.find((b) => b.kind === "gym" && !/reposici/i.test(b.title));
    const dayActs = acts.items.filter((a) => a.date === date);
    const manGym = training.find((t) => t.date === date && t.kind === "gym") ?? null;
    const manPadel = training.find((t) => t.date === date && t.kind === "padel") ?? null;
    const gGym = dayActs.some((a) => a.kind === "gym");
    const gPadel = dayActs.some((a) => a.kind === "padel");
    return {
      date,
      gym: { planned: !!gymPlan, label: gymPlan ? gymPlan.title.replace(/^Gym \u00b7 /, "").replace(/ - P[A\u00c1]DEL ARENA$/i, "") : null, done: gGym || !!manGym, via: gGym ? "garmin" : manGym ? "manual" : null, manualId: manGym?.id ?? null },
      padel: { planned: plan.some((b) => b.kind === "padel"), done: gPadel || !!manPadel, via: gPadel ? "garmin" : manPadel ? "manual" : null, manualId: manPadel?.id ?? null },
      unknown: dayActs.filter((a) => a.kind === "otro"),
    };
  });
  const weekdays = days.slice(0, 5);
  const gymPlanned = days.filter((d) => d.gym.planned).length;
  const gymDone = days.filter((d) => d.gym.done).length; // el sábado cuenta como reposición
  const padelPlanned = days.filter((d) => d.padel.planned).length;
  const padelDone = days.filter((d) => d.padel.done).length;
  const missedGym = weekdays.filter((d) => d.gym.planned && !d.gym.done && d.date < today).length;
  const saturday = days[5];
  const makeupNeeded = Math.max(0, missedGym - (saturday.gym.done ? 1 : 0));
  const minutes = acts.items.filter((a) => a.date >= monday && a.date <= addDays(monday, 6)).reduce((s, a) => s + a.minutes, 0);

  const toggle = (d: DayTraining, kind: "gym" | "padel") => {
    const slot = d[kind];
    if (slot.via === "garmin") return; // lo registró el reloj: no se desmarca a mano
    if (slot.manualId) remove("training", slot.manualId);
    else create("training", { date: d.date, kind });
  };

  return { fromCalendar: calOk, monday, days, today, gymPlanned, gymDone, padelPlanned, padelDone, missedGym, makeupNeeded, minutes, acts, toggle, inPlan: inPlan(monday) || inPlan(addDays(monday, 6)) };
}

function Chip({ label, icon, done, missed, via, onClick }: { label: string; icon: string; done: boolean; missed: boolean; via: string | null; onClick: () => void }) {
  return (
    <button
      className={`chip-toggle${done ? " done" : missed ? " missed" : ""}`}
      onClick={onClick}
      aria-pressed={done}
      title={via === "garmin" ? "Registrado por tu Garmin" : done ? "Marcado a mano · toca para desmarcar" : "Toca para marcarlo como hecho"}
    >
      <i className={done ? "ph-fill ph-check-circle" : icon} />
      <span className="ellipsis">{label}</span>
      {via === "garmin" && <i className="ph ph-watch" style={{ marginLeft: "auto", fontSize: 12 }} />}
    </button>
  );
}

/** Grilla lun–dom con pádel y gym por día. */
export function WeekGrid({ week, compact = false }: { week: ReturnType<typeof useTrainingWeek>; compact?: boolean }) {
  return (
    <div className="week">
      {week.days.map((d) => {
        const isToday = d.date === week.today;
        const past = d.date < week.today;
        const sat = d.date === week.days[5].date;
        return (
          <div key={d.date} className={`day-col${isToday ? " today" : ""}`}>
            <div style={{ display: "flex", alignItems: "baseline", gap: 5 }}>
              <span className="small muted" style={{ textTransform: "uppercase", letterSpacing: "0.06em", fontSize: 10 }}>
                {dowShort(d.date)}
              </span>
              <span style={{ fontSize: 15, fontWeight: 500, color: isToday ? "var(--color-accent-300)" : undefined }}>{dayNum(d.date)}</span>
            </div>
            {d.padel.planned || d.padel.done ? (
              <Chip label="Pádel" icon="ph ph-tennis-ball" done={d.padel.done} missed={past && d.padel.planned && !d.padel.done} via={d.padel.via} onClick={() => week.toggle(d, "padel")} />
            ) : null}
            {d.gym.planned || d.gym.done ? (
              <Chip label={d.gym.label ?? (sat ? "Reposición" : "Gym")} icon="ph ph-barbell" done={d.gym.done} missed={past && d.gym.planned && !d.gym.done} via={d.gym.via} onClick={() => week.toggle(d, "gym")} />
            ) : sat && week.makeupNeeded > 0 ? (
              <Chip label="Reposición" icon="ph ph-arrow-u-up-left" done={false} missed={false} via={null} onClick={() => week.toggle(d, "gym")} />
            ) : null}
            {!compact && d.unknown.length > 0 && (
              <span className="small muted" title={d.unknown.map((a) => `${a.time} · ${a.name} · ${a.minutes} min`).join("\n")}>
                <i className="ph ph-question" /> {d.unknown.length} sin tipo
              </span>
            )}
            {!d.padel.planned && !d.gym.planned && !d.padel.done && !d.gym.done && !(sat && week.makeupNeeded > 0) && (
              <span className="small muted">Descanso</span>
            )}
          </div>
        );
      })}
    </div>
  );
}
