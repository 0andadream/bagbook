// Pure helpers that turn a Recap into story copy and visuals. Shared by the client story and the server card.
import type { Position, Recap } from "./recap";
import { LAUNCH_DAY } from "./config";

export const PALETTE = {
  lime: { bg: "#D6FF3B", fg: "#0B0B0B", accent: "#0B0B0B" },
  green: { bg: "#3BD65C", fg: "#0B0B0B", accent: "#2F3BFF" },
  blue: { bg: "#2F3BFF", fg: "#FFFFFF", accent: "#D6FF3B" },
  pink: { bg: "#FF4FA8", fg: "#0B0B0B", accent: "#FF6A1A" },
  orange: { bg: "#FF6A1A", fg: "#0B0B0B", accent: "#0B0B0B" },
  lilac: { bg: "#C9B6FF", fg: "#0B0B0B", accent: "#0B0B0B" },
  black: { bg: "#0B0B0B", fg: "#FFFFFF", accent: "#D6FF3B" },
  paper: { bg: "#F3F1EA", fg: "#0B0B0B", accent: "#FF4FA8" },
} as const;
export type Swatch = keyof typeof PALETTE;

export const THEMES = ["lime", "pink", "blue", "orange", "lilac"] as const;
export type Theme = (typeof THEMES)[number];
export const isTheme = (t: string | null | undefined): t is Theme => !!t && (THEMES as readonly string[]).includes(t);

export const CARD_STYLES = ["bento", "poster", "ticket"] as const;
export type CardStyle = (typeof CARD_STYLES)[number];
export const isCardStyle = (s: string | null | undefined): s is CardStyle => !!s && (CARD_STYLES as readonly string[]).includes(s);

export const short = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`;

/** "jesse" from jesse.base.eth, else the short address. */
export function displayName(r: Pick<Recap, "address" | "basename">) {
  if (r.basename) return r.basename.replace(/\.base\.eth$/, "");
  return short(r.address);
}

/** Days since launch, inclusive of today. */
export function daysSinceLaunch(r: Pick<Recap, "generatedAt">) {
  return Math.max(1, Math.floor((r.generatedAt - LAUNCH_DAY) / 86400) + 1);
}

/** Share of days since launch with a position open (0..1). */
export function presence(r: Recap) {
  return Math.min(1, r.daysInMarket / daysSinceLaunch(r));
}

export function pctText(n: number | null | undefined, digits = 1) {
  if (n == null || !isFinite(n)) return "n/a";
  const v = n * 100;
  return `${v >= 0 ? "+" : "−"}${Math.abs(v).toFixed(Math.abs(v) >= 100 ? 0 : digits)}%`;
}

export const dayLabel = (ts: number | null | undefined) =>
  ts ? new Date(ts * 1000).toLocaleDateString("en-US", { month: "short", day: "2-digit", timeZone: "UTC" }).toUpperCase() : "";

/** Current composition by value, top N + "Other". */
export function composition(r: Recap, n = 5) {
  const held = r.positions.filter((p) => p.holdingNow && p.valueNow > 0).sort((a, b) => b.valueNow - a.valueNow);
  const total = held.reduce((s, p) => s + p.valueNow, 0);
  if (!total) return [] as { ticker: string; share: number; value: number }[];
  const top = held.slice(0, n).map((p) => ({ ticker: p.ticker, share: p.valueNow / total, value: p.valueNow }));
  const rest = held.slice(n).reduce((s, p) => s + p.valueNow, 0);
  if (rest > 0) top.push({ ticker: `+${held.length - n} more`, share: rest / total, value: rest });
  return top;
}

/** Weekly columns × 7 day rows of activity intensity 0..4, Monday-first. */
export function heatmap(r: Recap) {
  const a = r.activity;
  if (!a?.days?.length) return [] as number[][];
  const maxMoves = Math.max(1, ...a.moves);
  const cells = a.days.map((d, i) => (a.held[i] ? 1 + Math.min(3, Math.ceil((a.moves[i] / maxMoves) * 3)) : 0));
  const first = new Date(a.days[0] * 1000).getUTCDay(); // 0 = Sun
  const pad = (first + 6) % 7;
  const flat = [...new Array(pad).fill(-1), ...cells];
  const weeks: number[][] = [];
  for (let i = 0; i < flat.length; i += 7) {
    const w = flat.slice(i, i + 7);
    while (w.length < 7) w.push(-1);
    weeks.push(w);
  }
  return weeks;
}

/** Last n days held/not held (for the streak squares). */
export function recentDays(r: Recap, n = 14) {
  const h = r.activity?.held ?? [];
  return h.slice(-n);
}

function hash(s: string, salt = 0) {
  let h = 2166136261 ^ salt;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return Math.abs(h);
}
const pick = <T,>(arr: readonly T[], seed: string, salt: number) => arr[hash(seed, salt) % arr.length];

/** A light roast for the worst pick. Never advice, never a prediction. */
export function roast(p: Position, seed: string) {
  const t = p.ticker;
  const lines = [
    `${t} tested your patience. You passed. Mostly.`,
    `Bought ${t}. ${t} did not return the favour.`,
    `${t}: great company, rough timing.`,
    `Every bag has one. Yours is ${t}.`,
    `${t} was a lesson. An expensive-ish one.`,
  ];
  return pick(lines, seed.toLowerCase(), 7);
}

/** 4×4 identicon colours for the avatar tile. */
export function avatarCells(address: string) {
  const cols = ["#D6FF3B", "#FF4FA8", "#2F3BFF", "#FF6A1A", "#C9B6FF", "#3BD65C", "#F3F1EA"];
  const h = address.toLowerCase().slice(2);
  const cells: string[] = [];
  for (let i = 0; i < 16; i++) {
    const x = i % 4,
      y = Math.floor(i / 4);
    const src = y * 4 + Math.min(x, 3 - x); // mirror for a face-like symmetry
    cells.push(cols[parseInt(h.slice(src * 2, src * 2 + 2), 16) % cols.length]);
  }
  return cells;
}

export function shareText(r: Recap) {
  const bits = [`My 2026 in tokenized stocks: ${r.tier}`, `${r.daysInMarket} days in`];
  if (r.diamond) bits.push(`${r.diamond.holdDays}d on $${r.diamond.ticker}`);
  if (r.best?.pnlPct != null && r.best.pnlPct > 0) bits.push(`best pick $${r.best.ticker}`);
  return `${bits.join(", ")}. Read yours on Bagbook.`;
}
