"use client";

import { useState } from "react";
import { Card, Loading, PageTitle } from "@/components/Cards";
import { useData } from "@/components/DataProvider";
import { CreatineCard } from "@/components/health/Logs";
import { useTrainingWeek, WeekGrid } from "@/components/os/Training";
import { WeightCard } from "@/components/os/Weight";
import { addDays, dowShort, shortDate } from "@/lib/dates";
import type { Activity } from "@/lib/activities";

const KIND_LABEL: Record<Activity["kind"], { label: string; icon: string }> = {
  gym: { label: "Gym", icon: "ph ph-barbell" },
  padel: { label: "Pádel", icon: "ph ph-tennis-ball" },
  cardio: { label: "Cardio", icon: "ph ph-heartbeat" },
  otro: { label: "Sin tipo", icon: "ph ph-timer" },
};

// Entreno: pádel (mañana) y gym (tarde) de lunes a viernes, reposición el sábado,
// peso en kg y creatina.
export default function EntrenoPage() {
  const { loading, training, create } = useData();
  const [offset, setOffset] = useState(0);
  const week = useTrainingWeek(offset);
  if (loading) return <Loading />;
  const recent = week.acts.items.slice(0, 12);

  return (
    <>
      <PageTitle title="Entreno y peso" sub={week.fromCalendar ? "Lo que reservaste en tu calendario vs. lo que registró tu Garmin · si faltas al gym, repones el sábado" : "Pádel y gym de lunes a viernes · si faltas al gym, repones el sábado"} />

      <div className="kpis" style={{ marginBottom: 16 }}>
        <Card style={{ gap: 2 }}>
          <span className="kpi-label">Gym esta semana</span>
          <span className="kpi-value">
            {week.gymDone}/{week.gymPlanned}
          </span>
          <span className="kpi-sub">{week.missedGym ? `${week.missedGym} faltado${week.missedGym > 1 ? "s" : ""}` : "Sin faltas"}</span>
        </Card>
        <Card style={{ gap: 2 }}>
          <span className="kpi-label">Pádel esta semana</span>
          <span className="kpi-value">
            {week.padelDone}/{week.padelPlanned}
          </span>
          <span className="kpi-sub">{week.fromCalendar ? "Según tu calendario" : "Según tu plan"}</span>
        </Card>
        <Card style={{ gap: 2 }}>
          <span className="kpi-label">Tiempo entrenado</span>
          <span className="kpi-value">{week.acts.available ? `${Math.floor(week.minutes / 60)} h ${week.minutes % 60}` : "—"}</span>
          <span className="kpi-sub">{week.acts.available ? "Según Garmin, esta semana" : "Se lee de Garmin en claude.ai"}</span>
        </Card>
        <Card style={{ gap: 2 }}>
          <span className="kpi-label">Reposición sábado</span>
          <span className="kpi-value" style={{ color: week.makeupNeeded ? "var(--color-accent-300)" : undefined }}>
            {week.makeupNeeded ? "Sí" : "No"}
          </span>
          <span className="kpi-sub">{week.makeupNeeded ? "Gym 10:00–11:30" : "Vas al día"}</span>
        </Card>
      </div>

      <Card style={{ padding: "18px 20px", gap: 12, marginBottom: 16 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <div className="card-title">Semana del {shortDate(week.monday)}</div>
          <div style={{ marginLeft: "auto", display: "flex", gap: 4 }}>
            <button className="btn btn-ghost btn-icon" aria-label="Semana anterior" onClick={() => setOffset((o) => o - 1)}>
              <i className="ph ph-caret-left" />
            </button>
            {offset !== 0 && (
              <button className="btn btn-ghost" style={{ fontSize: 12 }} onClick={() => setOffset(0)}>
                Esta semana
              </button>
            )}
            <button className="btn btn-ghost btn-icon" aria-label="Semana siguiente" onClick={() => setOffset((o) => o + 1)}>
              <i className="ph ph-caret-right" />
            </button>
          </div>
        </div>
        <WeekGrid week={week} />
        <div className="small muted">
          <i className="ph ph-watch" /> Se marca solo cuando Garmin registra <b>Entreno de fuerza</b> o <b>Pádel</b>. Si usaste “Actividad por tiempo”, toca el día para marcarlo.
          {week.acts.error && <span style={{ color: "var(--color-accent-300)" }}> · {week.acts.error}</span>}
        </div>
      </Card>

      <div className="grid-main">
        <div className="stack">
          <WeightCard />
        </div>
        <div className="stack">
          <CreatineCard />
          <Card style={{ gap: 2 }}>
            <div className="card-kicker" style={{ marginBottom: 4 }}>
              Últimas actividades de Garmin
            </div>
            {week.acts.loading && <div className="empty">Leyendo Garmin…</div>}
            {!week.acts.available && <div className="empty">Abre Diego OS en claude.ai para ver tus actividades.</div>}
            {recent.map((a) => {
              const k = KIND_LABEL[a.kind];
              const marked = (kind: "gym" | "padel") => training.some((t) => t.date === a.date && t.kind === kind);
              return (
                <div key={a.id} className="list-row">
                  <span className="icon-pill">
                    <i className={k.icon} />
                  </span>
                  <span style={{ display: "flex", flexDirection: "column", minWidth: 0, flex: 1 }}>
                    <span className="ellipsis" style={{ fontSize: 14 }}>
                      {a.name}
                    </span>
                    <span className="small muted">
                      {dowShort(a.date)} {shortDate(a.date)} · {a.time} · {a.minutes} min{a.avgHr ? ` · ${a.avgHr} ppm` : ""}
                    </span>
                  </span>
                  {a.kind === "otro" ? (
                    <span style={{ display: "flex", gap: 4 }}>
                      {(["padel", "gym"] as const).map((kind) => (
                        <button
                          key={kind}
                          className="btn btn-secondary"
                          style={{ fontSize: 11, padding: "3px 7px" }}
                          disabled={marked(kind)}
                          onClick={() => create("training", { date: a.date, kind })}
                          title={`Contar como ${kind === "gym" ? "gym" : "pádel"} el ${shortDate(a.date)}`}
                        >
                          {marked(kind) ? <i className="ph ph-check" /> : null} {kind === "gym" ? "Gym" : "Pádel"}
                        </button>
                      ))}
                    </span>
                  ) : (
                    <span className="tag tag-neutral">{k.label}</span>
                  )}
                </div>
              );
            })}
            {week.acts.available && !week.acts.loading && !recent.length && <div className="empty">Sin actividades en las últimas 4 semanas.</div>}
            {recent.length > 0 && <div className="small muted" style={{ paddingTop: 6 }}>Desde el {shortDate(addDays(week.today, -27))}</div>}
          </Card>
        </div>
      </div>
    </>
  );
}
