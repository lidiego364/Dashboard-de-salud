// Tarjeta BBVA (Lima): cada compra llega por correo de procesos@bbva.com.pe
// ("Has realizado un consumo con tu tarjeta BBVA"). Aquí se leen esos correos,
// los pagos de la tarjeta ("Constancia Pago de Tarjetas propias") y los Plin, y
// se calcula cuánto debes, cuánto te queda y cuándo pagar.
import { addDays, daysBetween, todayISO } from "./dates";
import { explainMcpError, getCapability, readTool, type Mcp } from "./claude-runtime";
import { GMAIL_SERVER } from "./finance-live";
import type { FinCategory } from "./types";

/** Datos del contrato (constancia del 10 dic 2026). */
export const CARD = {
  last4: "7371",
  name: "Visa BFREE",
  limit: 500, // S/
  payDay: 5,
  tea: 99.99,
  tcea: 125.58,
  membership: 75,
  start: "2026-12-10",
};

export type CardMove = {
  id: string;
  kind: "consumo" | "pago" | "plin";
  date: string; // YYYY-MM-DD (hora de Lima según el correo)
  time: string | null;
  amount: number; // siempre positivo
  currency: "PEN" | "USD";
  merchant: string;
  card: string | null; // últimos 4 dígitos
  category: FinCategory;
};

const num = (s: string) => Number(s.replace(/,/g, ""));
const dmy = (s: string) => {
  const m = s.match(/(\d{2})\/(\d{2})\/(\d{4})/);
  return m ? `${m[3]}-${m[2]}-${m[1]}` : null;
};
const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

/** Categoría rápida por nombre del comercio (los de Lima que más salen). */
export function cardCategory(merchant: string): FinCategory {
  const m = merchant.toLowerCase();
  if (/padel|p[a\u00e1]del|gym|smart ?fit|protein|ivern|farmacia|inkafarma|mifarma|boticas/.test(m)) return "salud";
  if (/uber|cabify|indriver|didi|apparka|parking|estacion|grifo|repsol|primax|peaje/.test(m)) return "transporte";
  if (/rappi|pedidosya|starbucks|cafe|caf[e\u00e9]|pizza|burger|kfc|bembos|polo|toku|qombo|taktiko|oleo|restaurant|cevich|chifa|sushi|vendomatica/.test(m)) return "comida";
  if (/wong|plaza ?vea|tottus|metro|vivanda|listo|tambo|oxxo|mass|makro/.test(m)) return "super";
  if (/netflix|spotify|apple|google|youtube|disney|hbo|prime|claude|openai|chatgpt/.test(m)) return "suscripciones";
  if (/cine|cineplanet|cinemark|teleticket|joinnus/.test(m)) return "entretenimiento";
  if (/reform|falabella|ripley|oechsle|saga|zara|h&m|adidas|nike|amazon/.test(m)) return "compras";
  return "otros";
}

/** Un correo (asunto + snippet) → movimiento. null si no es uno que contemos (rechazos, avisos). */
export function parseBbvaMessage(id: string, subject: string, snippet: string, dateISO: string): CardMove | null {
  const s = snippet.replace(/\s+/g, " ");
  if (/rechazad/i.test(subject) || /rechazad/i.test(s)) return null;

  const consumo = s.match(/Comercio:\s*(.+?)\s+Monto:\s*([\d.,]+)\s*(?:\|\s*)?Moneda:\s*([A-Z]{3})\s*(?:\|\s*)?Fecha:\s*(\d{2}\/\d{2}\/\d{4})\s*(?:\|\s*)?(?:Hora:\s*(\d{2}:\d{2}))?/i);
  if (consumo && /consumo/i.test(subject + s)) {
    const card = s.match(/terminada en \*?(\d{4})/i)?.[1] ?? null;
    const merchant = consumo[1].trim();
    return {
      id,
      kind: "consumo",
      date: dmy(consumo[4]) ?? dateISO,
      time: consumo[5] ?? null,
      amount: num(consumo[2]),
      currency: consumo[3].toUpperCase() === "USD" ? "USD" : "PEN",
      merchant,
      card,
      category: cardCategory(merchant),
    };
  }

  if (/pago de tarjetas propias/i.test(subject) || /pagar tarjetas propias/i.test(s)) {
    const m = s.match(/Importe abonado\s*(S\/|US\$|\$)\s*([\d.,]+)/i) ?? s.match(/Importe transferido\s*(S\/|US\$|\$)\s*([\d.,]+)/i);
    if (!m) return null;
    return { id, kind: "pago", date: dateISO, time: null, amount: num(m[2]), currency: m[1] === "S/" ? "PEN" : "USD", merchant: "Pago de tarjeta", card: null, category: "transferencias" };
  }

  if (/plin/i.test(subject)) {
    const m = s.match(/Plineaste\s*S\/\s*([\d.,]+)\s*a\s+(.+?)\s+Detalles/i);
    if (!m) return null;
    const f = s.match(/Fecha y hora:\s*(\d{1,2}) de (\w+), (\d{4}) (\d{2}:\d{2})/i);
    const mi = f ? MESES.indexOf(f[2].toLowerCase()) : -1;
    const date = f && mi >= 0 ? `${f[3]}-${String(mi + 1).padStart(2, "0")}-${f[1].padStart(2, "0")}` : dateISO;
    return { id, kind: "plin", date, time: f?.[4] ?? null, amount: num(m[1]), currency: "PEN", merchant: `Plin a ${titleCase(m[2])}`, card: null, category: "transferencias" };
  }
  return null;
}

const titleCase = (s: string) => s.toLowerCase().replace(/(^|\s)\S/g, (c) => c.toUpperCase());

/* eslint-disable @typescript-eslint/no-explicit-any */
/** Mensajes de una respuesta de search_threads o get_thread. */
export function movesFromMessages(messages: any[]): CardMove[] {
  const out: CardMove[] = [];
  for (const msg of messages ?? []) {
    const d = msg?.date ? todayISO(new Date(msg.date)) : todayISO();
    const mv = parseBbvaMessage(String(msg?.id ?? ""), String(msg?.subject ?? ""), String(msg?.snippet ?? ""), d);
    if (mv) out.push(mv);
  }
  return out;
}

/** Siguiente fecha de pago (el 5 de cada mes). */
export function nextPayDate(today = todayISO()): string {
  const [y, m, d] = today.split("-").map(Number);
  if (d <= CARD.payDay) return `${y}-${String(m).padStart(2, "0")}-${String(CARD.payDay).padStart(2, "0")}`;
  return m === 12 ? `${y + 1}-01-0${CARD.payDay}` : `${y}-${String(m + 1).padStart(2, "0")}-0${CARD.payDay}`;
}

/** Resumen de la tarjeta de crédito a partir de los movimientos. */
export function cardSummary(moves: CardMove[], today = todayISO()) {
  const credit = moves.filter((m) => m.kind === "consumo" && m.card === CARD.last4 && m.date >= CARD.start);
  const pagos = moves.filter((m) => m.kind === "pago" && m.date >= CARD.start);
  const spentPEN = credit.filter((m) => m.currency === "PEN").reduce((a, m) => a + m.amount, 0);
  const spentUSD = credit.filter((m) => m.currency === "USD").reduce((a, m) => a + m.amount, 0);
  const paid = pagos.filter((m) => m.currency === "PEN").reduce((a, m) => a + m.amount, 0);
  const debt = Math.max(0, Math.round((spentPEN - paid) * 100) / 100);
  const lastPay = [...pagos].sort((a, b) => b.date.localeCompare(a.date))[0] ?? null;
  const sinceLastPay = lastPay ? credit.filter((m) => m.date >= lastPay.date) : credit;
  const due = nextPayDate(today);
  const weekAgo = addDays(today, -6);
  return {
    debt,
    available: Math.max(0, CARD.limit - debt),
    usedPct: Math.min(100, (debt / CARD.limit) * 100),
    spentUSD,
    paid,
    lastPay,
    credit: [...credit].sort((a, b) => (b.date + (b.time ?? "")).localeCompare(a.date + (a.time ?? ""))),
    sinceLastPay,
    week: credit.filter((m) => m.date >= weekAgo).reduce((a, m) => a + (m.currency === "PEN" ? m.amount : 0), 0),
    due,
    daysToDue: daysBetween(today, due),
  };
}

// ── lectura en vivo desde Gmail ─────────────────────────────────────────────
export type CardState = { available: boolean; loading: boolean; moves: CardMove[]; error: string | null; syncedAt: string | null };

let state: CardState = { available: false, loading: false, moves: [], error: null, syncedAt: null };
const listeners = new Set<(s: CardState) => void>();
let started = false;
const emit = (s: CardState) => {
  state = s;
  listeners.forEach((fn) => fn(s));
};
export const getCardState = () => state;

export function subscribeCard(fn: (s: CardState) => void) {
  listeners.add(fn);
  if (!started) {
    started = true;
    void loadCard();
  }
  return () => listeners.delete(fn);
}

export function refreshCard() {
  void loadCard(true);
}

async function loadCard(refresh = false) {
  const mcp = await getCapability("mcp");
  if (!mcp) return;
  emit({ ...state, available: true, loading: true, error: null });
  try {
    const moves = await fetchMoves(mcp, refresh ? 0 : 3 * 60_000);
    emit({ available: true, loading: false, moves, error: null, syncedAt: new Date().toISOString() });
    void saveCardSnapshot(moves);
  } catch (err) {
    emit({ ...state, available: true, loading: false, error: explainMcpError(err, "Gmail") });
  }
}

async function fetchMoves(mcp: Mcp, staleMs: number): Promise<CardMove[]> {
  // Desde 45 días atrás (o desde que se activó la tarjeta): consumos de todas las
  // tarjetas BBVA, pagos y Plin. Gmail agrupa varios correos en un hilo y la
  // búsqueda solo trae 5 por hilo: los hilos más largos se leen completos.
  const from = [CARD.start, addDays(todayISO(), -45)].sort()[0].replace(/-/g, "/");
  const query = `from:procesos@bbva.com.pe after:${from} subject:(consumo OR "tarjetas propias" OR PLIN)`;
  const byId = new Map<string, CardMove>();
  let pageToken: string | undefined;
  for (let page = 0; page < 4; page++) {
    const res: any = await readTool(mcp, GMAIL_SERVER, "search_threads", { query, pageSize: 50, view: "THREAD_VIEW_MINIMAL", ...(pageToken ? { pageToken } : {}) }, staleMs);
    for (const th of res?.threads ?? []) {
      let msgs = th.messages ?? [];
      if ((th.messageCount ?? msgs.length) > msgs.length) {
        try {
          const full: any = await readTool(mcp, GMAIL_SERVER, "get_thread", { threadId: th.id, messageFormat: "MINIMAL" }, staleMs);
          msgs = full?.messages ?? msgs;
        } catch {
          // Si no se puede leer el hilo completo, quedan los 5 que trajo la búsqueda.
        }
      }
      for (const mv of movesFromMessages(msgs)) byId.set(mv.id, mv);
    }
    pageToken = res?.nextPageToken;
    if (!pageToken) break;
  }
  return [...byId.values()].sort((a, b) => (b.date + (b.time ?? "")).localeCompare(a.date + (a.time ?? "")));
}

/** Copia corta en la base de la página: la leen los avisos al celular. */
let lastSnap = "";
async function saveCardSnapshot(moves: CardMove[]) {
  const db = await getCapability("db");
  if (!db) return;
  const s = cardSummary(moves);
  const data = {
    synced_at: new Date().toISOString(),
    debt: s.debt,
    available: s.available,
    limit: CARD.limit,
    due: s.due,
    days_to_due: s.daysToDue,
    last: s.credit.slice(0, 8).map((m) => ({ date: m.date, merchant: m.merchant, amount: m.amount, currency: m.currency })),
  };
  const json = JSON.stringify({ ...data, synced_at: "" });
  if (json === lastSnap) return;
  try {
    await db.doc("card_cache/bbva").set(data);
    lastSnap = json;
  } catch {}
}
