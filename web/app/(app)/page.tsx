"use client";

import { useState } from "react";
import { useData } from "@/components/DataProvider";
import { TaskDialog } from "@/components/forms";
import { AddButton, TaskItem } from "@/components/items";
import { Card, GoToButton, Loading, RemindersCard } from "@/components/Cards";
import { addDays, greeting, nowHM, todayISO } from "@/lib/dates";
import { tasksForToday, upcomingDeadlines } from "@/lib/selectors";
import { useHealth } from "@/components/useHealth";
import { useCalendar } from "@/components/useCalendar";
import { DeadlineList } from "@/components/DeadlineList";
import { CreatineCard } from "@/components/health/Logs";
import { CardMini, DebitMini } from "@/components/os/CreditCard";
import { useTrainingWeek } from "@/components/os/Training";
import { WeightEntry } from "@/components/os/Weight";
import { KIND_STYLE, kindOf, minutesBetween, planFor, type BlockKind } from "@/lib/plan";

type AgendaItem = { id: string; title: string; start: string | null; end: string | null; kind: BlockKind; link: string | null; location: string | null };

const fmtLeft = (min: number) => (min >= 60 ? `${Math.floor(min / 60)} h${min % 60 ? ` ${min % 60} min` : ""}` : `${min} min`);

export default function HoyPage() {
  const { tasks, loading } = useData();
  const [adding, setAdding] = useState(false);
  const [weighing, setWeighing] = useState(false);
  const health = useHealth();
  const cal = useCalendar();
  const week = useTrainingWeek();
  if (loading || !health) return <Loading />;

  const today = todayISO();
  const now = nowHM();
  const fromCalendar = cal.available && !cal.error && !cal.loading;
  const agenda: AgendaItem[] = fromCalendar
    ? cal.events
        .filter((e) => e.date === today)
        .map((e) => ({ id: e.id, title: e.title, start: e.time, end: e.endTime, kind: kindOf(e.title, e.course), link: e.link, location: e.location }))
    : planFor(today).map((b, i) => ({ id: `plan-${i}`, title: b.title, start: b.start, end: b.end, kind: b.kind, link: null, location: null }));
  agenda.sort((a, b) => (a.start ?? "").localeCompare(b.start ?? ""));
  const timed = agenda.filter((a) => a.start && a.kind !== "creatina");
  const current = timed.find((a) => a.start! <= now && (a.end ?? a.start!) > now);
  const next = timed.find((a) => a.start! > now);

  const todays = tasksForToday(tasks, today, todayISO);
  const pending = todays.filter((t) => !t.done_at).length;
  const deadlines = upcomingDeadlines(tasks, today, 4, cal.events, now).filter((d) => d.date <= addDays(today, 10));
  const todayTraining = week.days.find((d) => d.date === today);
  const focusMin = agenda.filter((a) => a.kind === "foco" && a.start && a.end).reduce((s, a) => s + minutesBetween(a.start!, a.end!), 0);
  const office = agenda.some((a) => a.kind === "transporte");

  const dayKind = [
    todayTraining?.padel.planned && "pádel",
    todayTraining?.gym.planned && `gym (${todayTraining.gym.label})`,
    office ? "oficina" : focusMin > 0 && "trabajo desde casa",
  ].filter(Boolean);

  return (
    <>
      <div style={{ display: "flex", flexDirection: "column", gap: 4, marginBottom: 20 }}>
        <h1 className="hello" style={{ fontSize: 32, margin: 0 }}>
          {greeting()}, Diego
        </h1>
        <div style={{ fontSize: 14, color: "var(--color-neutral-400)" }}>
          {dayKind.length ? `Hoy toca ${dayKind.join(" · ")}` : "Día libre en tu plan"}
          {pending > 0 && ` · ${pending} ${pending === 1 ? "pendiente" : "pendientes"}`}
        </div>
      </div>

      <div className="grid-main">
        <div className="stack">
          <div className="hero">
            {current ? (
              <>
                <span className="small muted">Ahora · hasta las {current.end}</span>
                <span style={{ fontSize: 24, fontWeight: 500, display: "flex", alignItems: "center", gap: 10 }}>
                  <i className={KIND_STYLE[current.kind].icon} /> {current.title}
                </span>
                <span className="small muted">
                  Quedan {fmtLeft(minutesBetween(now, current.end ?? now))}
                  {next ? ` · después: ${next.title} a las ${next.start}` : " · es lo último del día"}
                </span>
              </>
            ) : next ? (
              <>
                <span className="small muted">Siguiente · en {fmtLeft(minutesBetween(now, next.start!))}</span>
                <span style={{ fontSize: 24, fontWeight: 500, display: "flex", alignItems: "center", gap: 10 }}>
                  <i className={KIND_STYLE[next.kind].icon} /> {next.title}
                </span>
                <span className="small muted">
                  {next.start}
                  {next.end ? `–${next.end}` : ""}
                  {next.location ? ` · ${next.location}` : ""}
                </span>
              </>
            ) : (
              <>
                <span className="small muted">Agenda</span>
                <span style={{ fontSize: 22, fontWeight: 500 }}>{timed.length ? "Terminaste lo planeado de hoy" : "Nada agendado hoy"}</span>
                <span className="small muted">Mañana: {planFor(addDays(today, 1)).filter((b) => b.kind !== "creatina").map((b) => b.title.replace("Foco · ", "")).slice(0, 3).join(" · ") || "libre"}</span>
              </>
            )}
          </div>

          <Card style={{ padding: "18px 20px", gap: 12 }}>
            <div style={{ display: "flex", alignItems: "baseline", gap: 10, flexWrap: "wrap" }}>
              <div className="card-title">Agenda de hoy</div>
              <span className="small muted">
                {cal.loading ? "Leyendo tu calendario…" : fromCalendar ? "Google Calendar" : cal.error ? "Según tu plan (no pude leer el calendario)" : "Según tu plan"}
              </span>
              {focusMin > 0 && (
                <span className="tag tag-neutral" style={{ marginLeft: "auto" }}>
                  <i className="ph ph-target" style={{ marginRight: 4 }} /> {fmtLeft(focusMin)} de foco
                </span>
              )}
            </div>
            {agenda.length ? (
              <div className="timeline">
                {agenda.map((a) => {
                  const past = !!a.start && (a.end ?? a.start) <= now;
                  const isNow = a === current;
                  const st = KIND_STYLE[a.kind];
                  const body = (
                    <>
                      <span style={{ fontSize: 14, display: "flex", alignItems: "center", gap: 7 }}>
                        <i className={st.icon} style={{ color: st.color, fontSize: 16 }} />
                        <span className="ellipsis">{a.title}</span>
                        {isNow && <span className="tag tag-accent" style={{ padding: "1px 7px", fontSize: 10 }}>Ahora</span>}
                      </span>
                      <span className="small muted">
                        {a.start && a.end ? `${a.start}–${a.end} · ${fmtLeft(minutesBetween(a.start, a.end))}` : "Todo el día"}
                        {a.location ? ` · ${a.location}` : ""}
                      </span>
                    </>
                  );
                  return (
                    <div key={a.id} className={`tl-item${past ? " past" : ""}${isNow ? " now" : ""}`}>
                      <span className="tl-time">{a.start ?? "—"}</span>
                      <span className="tl-rail">
                        <span className="tl-dot" style={{ background: st.color }} />
                      </span>
                      {a.link ? (
                        <a className="tl-body" href={a.link} target="_blank" rel="noopener noreferrer" style={{ display: "flex", flexDirection: "column", color: "inherit", textDecoration: "none" }}>
                          {body}
                        </a>
                      ) : (
                        <div className="tl-body" style={{ display: "flex", flexDirection: "column" }}>
                          {body}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="empty">Nada en tu agenda hoy.</div>
            )}
          </Card>

          <Card style={{ padding: "18px 20px", gap: 8 }}>
            <div style={{ display: "flex", alignItems: "baseline", gap: 10 }}>
              <div className="card-title">Pendientes</div>
              <span className="small muted">
                {todays.length - pending} de {todays.length} hechas
              </span>
              <AddButton label="Tarea" onClick={() => setAdding(true)} />
            </div>
            {todays.map((t) => (
              <TaskItem key={t.id} task={t} />
            ))}
            {!todays.length && <div className="empty">Nada pendiente para hoy.</div>}
          </Card>
        </div>

        <div className="stack">
          <CreatineCard />

          <Card style={{ gap: 10 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <div className="card-kicker">Entreno esta semana</div>
              <GoToButton href="/entreno" label="Ver semana" />
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              <div className="kpi">
                <span className="kpi-label">
                  <i className="ph ph-barbell" /> Gym
                </span>
                <span className="kpi-value">
                  {week.gymDone}
                  <span className="muted" style={{ fontSize: 16 }}>
                    /{week.gymPlanned || 5}
                  </span>
                </span>
              </div>
              <div className="kpi">
                <span className="kpi-label">
                  <i className="ph ph-tennis-ball" /> Pádel
                </span>
                <span className="kpi-value">
                  {week.padelDone}
                  <span className="muted" style={{ fontSize: 16 }}>
                    /{week.padelPlanned || 5}
                  </span>
                </span>
              </div>
            </div>
            {week.makeupNeeded > 0 && (
              <div className="callout" style={{ padding: "8px 10px" }}>
                <i className="ph ph-arrow-u-up-left" />
                <span>Faltaste al gym {week.makeupNeeded === 1 ? "un día" : `${week.makeupNeeded} días`}: repónlo el sábado a las 10:00.</span>
              </div>
            )}
          </Card>

          <Card style={{ gap: 10 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <div className="card-kicker">Peso</div>
              <GoToButton href="/entreno" label="Tendencia" />
            </div>
            <div style={{ display: "flex", alignItems: "baseline", gap: 10, flexWrap: "wrap" }}>
              <span style={{ fontSize: 26, fontWeight: 500, letterSpacing: "-0.02em" }}>{health.view.lastLabel}</span>
              <span className="small muted">{health.view.lastSub}</span>
            </div>
            {health.view.last?.date === today && !weighing ? (
              <div className="small muted">
                <i className="ph-fill ph-check-circle" style={{ color: "var(--color-accent)" }} /> Ya te pesaste hoy · tendencia {health.view.trendLabel}
              </div>
            ) : weighing || !health.view.last ? (
              <WeightEntry onDone={() => setWeighing(false)} autoFocus={weighing} />
            ) : (
              <button className="btn btn-secondary" style={{ alignSelf: "flex-start" }} onClick={() => setWeighing(true)}>
                <i className="ph ph-scales" /> Anotar peso de hoy
              </button>
            )}
          </Card>

          <CardMini />
          <DebitMini />

          {deadlines.length > 0 && (
            <Card>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <div className="card-kicker">Entregas próximas</div>
                <GoToButton href="/uni" label="Universidad" />
              </div>
              <DeadlineList items={deadlines} calendarState={cal} />
            </Card>
          )}
          <RemindersCard limit={4} />
        </div>
      </div>
      {adding && <TaskDialog defaultDate={today} onClose={() => setAdding(false)} />}
    </>
  );
}
