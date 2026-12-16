// Plan del 14 dic al 14 ene (Lima): el mismo que está en Google Calendar.
// Sirve para saber qué entreno/foco tocaba cada día aunque el calendario no
// se pueda leer, y para clasificar los eventos del calendario por tipo.
import { dayOfWeek } from "./dates";
import { PROJECT_KEYS, PROJECTS, type ProjectKey } from "./types";

export const PLAN_RANGE = { from: "2026-12-14", to: "2027-01-14" };
export const HOLIDAYS = ["2026-12-25", "2027-01-01"];

export type BlockKind = "padel" | "gym" | "transporte" | "foco" | "creatina" | "uni" | "otro";
export type Block = { kind: BlockKind; title: string; start: string; end: string; project?: ProjectKey | "review" };

const GYM_SPLIT = ["", "Push", "Pull", "Legs", "Pecho y espalda", "Hombros + brazos"];

export const inPlan = (d: string) => d >= PLAN_RANGE.from && d <= PLAN_RANGE.to;

/** Bloques planeados de un día (vacío fuera del rango del plan). */
export function planFor(date: string): Block[] {
  if (!inPlan(date)) return [];
  const dow = dayOfWeek(date); // 0 dom … 6 sáb
  const holiday = HOLIDAYS.includes(date);
  const out: Block[] = [];
  if (date >= "2026-12-13") out.push({ kind: "creatina", title: "Tomar creatina", start: "08:15", end: "08:20" });
  if (holiday) return out;
  if (dow >= 1 && dow <= 5) {
    out.push({ kind: "padel", title: "Pádel", start: "07:00", end: "08:00" });
    out.push({ kind: "gym", title: `Gym · ${GYM_SPLIT[dow]}`, start: "17:00", end: "18:30" });
  }
  if (dow === 1 || dow === 3 || dow === 5) {
    out.push({ kind: "transporte", title: "Ida a la oficina", start: "09:45", end: "10:45" });
    out.push({ kind: "transporte", title: "Vuelta a casa", start: "15:15", end: "16:15" });
  }
  if (dow === 1) out.push({ kind: "foco", title: "Foco · Plataforma de creación de dashboards", start: "10:45", end: "15:15", project: "dashboards" });
  if (dow === 2 || dow === 4) out.push({ kind: "foco", title: "Foco · Community manager TikTok", start: "09:30", end: "13:00", project: "tiktok" });
  if (dow === 3) out.push({ kind: "foco", title: "Foco · Página de medición de desempeño", start: "10:45", end: "15:15", project: "desempeno" });
  if (dow === 5) out.push({ kind: "foco", title: "Foco · Revisión de los 3 proyectos", start: "10:45", end: "15:15", project: "review" });
  return out.sort((a, b) => a.start.localeCompare(b.start));
}

/** Sábado: gym de reposición (solo si faltaste un día). */
export const MAKEUP = { title: "Gym de reposición", start: "10:00", end: "11:30" };

/** Tipo de un evento del calendario por su título. */
export function kindOf(title: string, course?: string | null): BlockKind {
  const t = title.toLowerCase();
  // Clases del gym que reservas por la app (Reform en Pádel Arena: "Reform: Wellness (Cubierta) - PÁDEL ARENA").
  if (/reform|wellness|pilates|funcional|crossfit|spinning|hiit/.test(t)) return "gym";
  if (/p[a\u00e1]del/.test(t)) return "padel";
  if (/\bgym\b|gimnasio/.test(t)) return "gym";
  if (/^ida |vuelta a casa|oficina|tr[a\u00e1]fico|transporte/.test(t)) return "transporte";
  if (/^foco\b/.test(t)) return "foco";
  if (/creatina/.test(t)) return "creatina";
  if (course || /^estudiar:/.test(t)) return "uni";
  return "otro";
}

export const KIND_STYLE: Record<BlockKind, { icon: string; label: string; color: string }> = {
  padel: { icon: "ph ph-tennis-ball", label: "Pádel", color: "var(--color-accent-600)" },
  gym: { icon: "ph ph-barbell", label: "Gym", color: "var(--color-accent)" },
  transporte: { icon: "ph ph-car-profile", label: "Transporte", color: "var(--color-neutral-600)" },
  foco: { icon: "ph ph-target", label: "Foco", color: "var(--color-neutral-200)" },
  creatina: { icon: "ph ph-pill", label: "Creatina", color: "var(--color-accent-400)" },
  uni: { icon: "ph ph-graduation-cap", label: "Universidad", color: "var(--color-neutral-400)" },
  otro: { icon: "ph ph-calendar-blank", label: "Evento", color: "var(--color-neutral-400)" },
};

export const minutesBetween = (a: string, b: string) => {
  const [ah, am] = a.split(":").map(Number);
  const [bh, bm] = b.split(":").map(Number);
  return bh * 60 + bm - (ah * 60 + am);
};

/** Lunes de la semana de `date`. */
export function mondayOf(date: string, addDaysFn: (d: string, n: number) => string): string {
  const dow = dayOfWeek(date);
  return addDaysFn(date, dow === 0 ? -6 : 1 - dow);
}

type CalLike = { date: string; time: string | null; endTime: string | null; title: string; course: string | null };

/** Bloques de un día: del calendario si se pudo leer (lo que de verdad reservaste),
 *  si no, del plan fijo. */
export function blocksFor(date: string, cal: CalLike[] | null): Block[] {
  if (!cal) return planFor(date);
  return cal
    .filter((e) => e.date === date && e.time && e.endTime)
    .map((e) => {
      const kind = kindOf(e.title, e.course);
      const project = kind === "foco" ? (/revisi/i.test(e.title) ? "review" : PROJECT_KEYS.find((k) => PROJECTS[k].match.test(e.title))) : undefined;
      return { kind, title: e.title.trim(), start: e.time!, end: e.endTime!, ...(project ? { project } : {}) } as Block;
    })
    .sort((a, b) => a.start.localeCompare(b.start));
}
