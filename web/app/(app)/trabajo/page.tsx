"use client";

import { AreaTasksCard, Card, Loading, PageTitle } from "@/components/Cards";
import { useData } from "@/components/DataProvider";
import { addDays, dowShort, shortDate, todayISO } from "@/lib/dates";
import { blocksFor, minutesBetween, mondayOf } from "@/lib/plan";
import { useCalendar } from "@/components/useCalendar";
import { PROJECT_KEYS, PROJECTS, type ProjectKey } from "@/lib/types";

const GOAL_MIN = { low: 180, high: 240 }; // 3–4 h de foco al día
const hm = (min: number) => `${Math.floor(min / 60)}:${String(min % 60).padStart(2, "0")} h`;

// Trabajo: 3 proyectos, 3–4 h de foco al día, oficina lun/mié/vie.
export default function TrabajoPage() {
  const { focus, loading, create, remove } = useData();
  const cal = useCalendar();
  if (loading) return <Loading />;
  const calWeek = cal.available && !cal.loading && !cal.error ? cal.week : null;
  const planFor = (d: string) => blocksFor(d, calWeek);
  const today = todayISO();
  const monday = mondayOf(today, addDays);
  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(monday, i));
  const todayFocus = focus.filter((f) => f.date === today);
  const todayMin = todayFocus.reduce((s, f) => s + f.minutes, 0);
  const weekFocus = focus.filter((f) => f.date >= monday && f.date <= weekDays[6]);

  // Horas planeadas por proyecto esta semana (la revisión del viernes se reparte entre los 3).
  const planned: Record<ProjectKey, number> = { tiktok: 0, dashboards: 0, desempeno: 0 };
  for (const d of weekDays)
    for (const b of planFor(d))
      if (b.kind === "foco") {
        const m = minutesBetween(b.start, b.end);
        if (b.project === "review") PROJECT_KEYS.forEach((k) => (planned[k] += m / 3));
        else if (b.project) planned[b.project] += m;
      }
  const todayPlan = planFor(today).filter((b) => b.kind === "foco");
  const office = planFor(today).some((b) => b.kind === "transporte");
  const pct = Math.min(100, (todayMin / GOAL_MIN.high) * 100);
  const lastUndo = [...todayFocus].sort((a, b) => b.created_at.localeCompare(a.created_at))[0];

  return (
    <>
      <PageTitle title="Trabajo" sub={`${office ? "Hoy vas a la oficina (1 h de ida y 1 h de vuelta)" : "Hoy trabajas desde casa"} · meta: 3–4 h de foco`} />

      <div className="grid-main" style={{ marginBottom: 16 }}>
        <Card style={{ padding: "18px 20px", gap: 12 }}>
          <div style={{ display: "flex", alignItems: "baseline", gap: 10, flexWrap: "wrap" }}>
            <div className="card-title">Foco de hoy</div>
            <span className="small muted">
              {todayPlan.length ? todayPlan.map((b) => `${b.start}–${b.end} ${b.title.replace("Foco · ", "")}`).join(" · ") : "Sin bloque de foco en el plan"}
            </span>
          </div>
          <div style={{ display: "flex", alignItems: "baseline", gap: 10 }}>
            <span style={{ fontSize: 34, fontWeight: 500, letterSpacing: "-0.02em" }}>{hm(todayMin)}</span>
            <span className="muted">
              {todayMin >= GOAL_MIN.high ? "¡Meta cumplida!" : todayMin >= GOAL_MIN.low ? "Ya llegaste a las 3 h" : `faltan ${hm(GOAL_MIN.low - todayMin)} para las 3 h`}
            </span>
          </div>
          <div className="bar" style={{ height: 10 }}>
            <span style={{ width: `${pct}%` }} />
            <i style={{ position: "absolute", top: -2, bottom: -2, left: "75%", width: 2, background: "var(--color-neutral-400)", opacity: 0.5 }} title="3 h" />
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: 10 }}>
            {PROJECT_KEYS.map((k) => {
              const p = PROJECTS[k];
              const mins = todayFocus.filter((f) => f.project === k).reduce((s, f) => s + f.minutes, 0);
              return (
                <div key={k} style={{ display: "flex", flexDirection: "column", gap: 8, padding: 12, borderRadius: "var(--radius-md)", background: "var(--color-neutral-900)" }}>
                  <span style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 14 }}>
                    <i className={p.icon} style={{ fontSize: 18, color: "var(--color-accent)" }} />
                    <span className="ellipsis">{p.short}</span>
                    <span className="small muted" style={{ marginLeft: "auto" }}>
                      {mins ? hm(mins) : "—"}
                    </span>
                  </span>
                  <span style={{ display: "flex", gap: 6 }}>
                    {[30, 60].map((m) => (
                      <button key={m} className="btn btn-secondary" style={{ fontSize: 12, flex: 1 }} onClick={() => create("focus", { date: today, project: k, minutes: m })}>
                        +{m === 60 ? "1 h" : "30 min"}
                      </button>
                    ))}
                  </span>
                </div>
              );
            })}
          </div>
          {lastUndo && (
            <button className="btn btn-ghost" style={{ alignSelf: "flex-start", fontSize: 12 }} onClick={() => remove("focus", lastUndo.id)}>
              <i className="ph ph-arrow-counter-clockwise" /> Deshacer último ({PROJECTS[lastUndo.project].short} +{lastUndo.minutes} min)
            </button>
          )}
        </Card>

        <Card style={{ gap: 10 }}>
          <div className="card-kicker">Esta semana</div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 4, alignItems: "end", height: 90 }} aria-label="Horas de foco por día">
            {weekDays.map((d) => {
              const m = weekFocus.filter((f) => f.date === d).reduce((s, f) => s + f.minutes, 0);
              return (
                <div key={d} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 4, height: "100%", justifyContent: "flex-end" }} title={`${dowShort(d)} ${shortDate(d)}: ${hm(m)}`}>
                  <span style={{ width: "70%", height: `${Math.min(100, (m / GOAL_MIN.high) * 100)}%`, minHeight: 3, borderRadius: 3, background: m >= GOAL_MIN.low ? "var(--color-accent)" : m ? "var(--color-accent-600)" : "var(--color-neutral-800)" }} />
                  <span className="small muted" style={{ fontSize: 10, color: d === today ? "var(--color-accent-300)" : undefined }}>
                    {dowShort(d).slice(0, 2)}
                  </span>
                </div>
              );
            })}
          </div>
          {PROJECT_KEYS.map((k) => {
            const done = weekFocus.filter((f) => f.project === k).reduce((s, f) => s + f.minutes, 0);
            const plan = Math.round(planned[k]);
            return (
              <div key={k} style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                <div style={{ display: "flex", fontSize: 13, gap: 6 }}>
                  <i className={PROJECTS[k].icon} /> <span className="ellipsis">{PROJECTS[k].label}</span>
                  <span className="muted" style={{ marginLeft: "auto", whiteSpace: "nowrap" }}>
                    {hm(done)}
                    {plan ? ` / ${hm(plan)}` : ""}
                  </span>
                </div>
                <div className="bar" style={{ height: 5 }}>
                  <span style={{ width: `${plan ? Math.min(100, (done / plan) * 100) : 0}%`, background: "var(--color-accent-500)" }} />
                </div>
              </div>
            );
          })}
          <div className="small muted">Planeado según {calWeek ? "tu Google Calendar" : "tu plan"} (la revisión del viernes cuenta para los 3).</div>
        </Card>
      </div>

      <AreaTasksCard area="trabajo" title="Pendientes del trabajo" />
    </>
  );
}
