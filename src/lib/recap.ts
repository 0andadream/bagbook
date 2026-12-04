import { getAddress, isAddress } from "viem";
import { mkdir, readFile, writeFile } from "fs/promises";
import { tmpdir } from "os";
import { join } from "path";
import { balancesAt, blockForDay, getHead, pool } from "./chain";
import { LAUNCH_DAY } from "./config";
import { currentPrices, dailyHistory, priceOn, type PriceSource } from "./prices";
import { getTokens, type StockToken } from "./tokens";
import { tierFor, type Tier } from "./tiers";
import { persona } from "./lines";
import { basenameFor } from "./basename";

const DAY = 86400;
const SNAP_CONCURRENCY = Number(process.env.SNAP_CONCURRENCY || 4);
const HIST_CONCURRENCY = Number(process.env.HIST_CONCURRENCY || 6);

export type Position = {
  symbol: string;
  ticker: string;
  name: string;
  address: string;
  icon: string | null;
  sharesNow: number; // token amount × multiplier
  tokensNow: number;
  priceUsd: number;
  priceSource: PriceSource;
  valueNow: number;
  firstIn: number | null;
  holdDays: number; // longest run of consecutive daily snapshots holding this name
  daysHeld: number; // total daily snapshots holding this name
  holdingNow: boolean;
  costUsd: number; // Σ inflows valued at the day's close (approx.)
  proceedsUsd: number; // Σ outflows valued at the day's close (approx.)
  pnlUsd: number;
  pnlPct: number | null;
  historyPriced: boolean;
  transfersIn: number; // snapshot-to-snapshot increases
  transfersOut: number; // snapshot-to-snapshot decreases
};

export type Activity = {
  days: number[]; // 00:00 UTC stamps since launch
  held: number[]; // 1 if any material position was open that day
  moves: number[]; // positions that grew or shrank vs the previous snapshot
  value: number[]; // approx. book value that day (USD, daily closes)
};

export type MonthStat = { key: string; label: string; short: string; moves: number; heldDays: number };

export type Recap = {
  address: string;
  generatedAt: number;
  issue: 2026;
  firstHold: number | null;
  daysInMarket: number;
  names: number;
  heldNow: number;
  bookValueUsd: number;
  best: Position | null;
  diamond: Position | null;
  persona: { title: string; line: string };
  /** Longest run of consecutive days holding at least one name. */
  streak: { days: number; from: number | null; to: number | null };
  moves: { total: number; buys: number; sells: number };
  months: MonthStat[];
  bestMonth: MonthStat | null;
  worst: Position | null;
  basename: string | null;
  activity: Activity;
  tier: Tier;
  tierIndex: number;
  positions: Position[];
  meta: {
    tokensKnown: number;
    snapshots: number;
    snapshotsFailed: number;
    method: string;
    tokenListLive: boolean;
    pnlApproximate: true;
    sources: string[];
    ms: number;
  };
};

const TTL = 30 * 60_000;
const DIR = process.env.BAGBOOK_CACHE_DIR || join(tmpdir(), "bagbook-cache");
async function readDisk(a: string): Promise<{ at: number; recap: Recap } | null> {
  try {
    return JSON.parse(await readFile(join(DIR, `${a.toLowerCase()}.v3.json`), "utf8"));
  } catch {
    return null;
  }
}
async function writeDisk(a: string, v: { at: number; recap: Recap }) {
  try {
    await mkdir(DIR, { recursive: true });
    await writeFile(join(DIR, `${a.toLowerCase()}.v3.json`), JSON.stringify(v));
  } catch {}
}

/** Recap if already cached (no network). */
export async function peekRecap(addr: string): Promise<Recap | null> {
  if (!isAddress(addr)) return null;
  const a = getAddress(addr);
  const hit = cache.get(a) ?? (await readDisk(a));
  return hit ? hit.recap : null;
}

const cache = new Map<string, { at: number; recap: Recap }>();
const inflight = new Map<string, Promise<Recap>>();

export async function getRecap(addr: string): Promise<Recap> {
  if (!isAddress(addr)) throw new Error("Not a valid address");
  const address = getAddress(addr);
  const hit = cache.get(address) ?? (await readDisk(address));
  if (hit && Date.now() - hit.at < TTL) {
    cache.set(address, hit);
    return hit.recap;
  }
  if (inflight.has(address)) return inflight.get(address)!;
  const p = build(address)
    .then((r) => {
      const entry = { at: Date.now(), recap: r };
      cache.set(address, entry);
      writeDisk(address, entry);
      return r;
    })
    .finally(() => inflight.delete(address));
  inflight.set(address, p);
  return p;
}

async function build(address: `0x${string}`): Promise<Recap> {
  const t0 = Date.now();
  const [{ tokens, live }, head] = await Promise.all([getTokens(), getHead()]);
  const now = head.timestamp;
  const byAddr = new Map(tokens.map((t) => [t.address.toLowerCase(), t]));

  // 1) Daily balance snapshots (00:00 UTC) from launch to today, plus "now".
  //    One multicall per day across every listed token, read from archive state.
  const today = Math.floor(now / DAY) * DAY;
  const days: number[] = [];
  for (let d = LAUNCH_DAY; d <= today; d += DAY) days.push(d);
  const blocks = await pool(days.map((d) => () => blockForDay(d, head)), 4);
  const rawSnaps = await pool(
    days.map((d, i) => () => {
      const live = tokens.filter((t) => !t.firstMint || t.firstMint < d + DAY);
      return balancesAt(address, live, blocks[i]).catch(() => null);
    }),
    SNAP_CONCURRENCY,
  );
  // A day that failed on every RPC carries the previous day forward (counted in meta).
  const failedSnaps = rawSnaps.filter((m) => m == null).length;
  const snaps: Map<string, bigint>[] = [];
  rawSnaps.forEach((m, i) => snaps.push(m ?? (i ? snaps[i - 1] : new Map())));
  const nowBal = await balancesAt(address, tokens);
  const series = [...snaps, nowBal];
  const stamps = [...days, now];

  // 2) Every name that ever showed a balance.
  const touched = new Set<string>();
  for (const m of series) for (const k of m.keys()) touched.add(k);
  const allTouched = [...touched].map((k) => byAddr.get(k)!).filter(Boolean);
  const prices = await currentPrices(allTouched);

  // 3) Daily closes for the biggest names (approximate cost basis).
  // Drop names that never held more than dust.
  const peak = (t: StockToken) => Math.max(...series.map((m) => Number(m.get(t.address.toLowerCase()) ?? 0n))) / 10 ** t.decimals;
  // Keep any name whose peak holding is worth at least $0.50, or that still has a non-trivial
  // balance even if a price was missing on a previous pass (Yahoo fills most of those now).
  const tokList = allTouched.filter((t) => {
    const px = prices.get(t.address.toLowerCase())?.usd ?? 0;
    const pk = peak(t);
    if (px > 0) return pk * px >= 0.5;
    return pk >= 0.001; // last-resort: don't drop a real holding just because a price failed
  });
  const history = new Map<string, [number, number][]>();
  const histRows = await pool(
    tokList.map((t) => async () => {
      const days = await dailyHistory(t);
      return [t.address.toLowerCase(), days] as const;
    }),
    HIST_CONCURRENCY,
  );
  for (const [k, days] of histRows) history.set(k, days);

  const dayMoves = new Array(days.length).fill(0);

  let tailMoves = 0; // moves after the last 00:00 UTC snapshot (today so far)
  const dayHeld = new Array(days.length).fill(0);
  const dayValue = new Array(days.length).fill(0);
  const positions: Position[] = tokList.map((t) => {
    const k = t.address.toLowerCase();
    const price = prices.get(k) ?? { usd: 0, source: "none" as PriceSource };
    const hist = history.get(k) ?? [];
    const scale = 10 ** t.decimals;
    let prev = 0n,
      run = 0,
      longest = 0,
      daysHeld = 0,
      ins = 0,
      outs = 0,
      cost = 0,
      proceeds = 0;
    let firstIn: number | null = null;
    // Dust (< $0.50 at today's price) counts as not held.
    const dust = price.usd > 0 ? BigInt(Math.floor((0.5 / price.usd) * scale)) : 0n;
    series.forEach((m, i) => {
      const bal = m.get(k) ?? 0n;
      const isDay = i < days.length;
      if (bal > dust) {
        if (firstIn == null) firstIn = stamps[i];
        if (isDay) {
          dayHeld[i] = 1;
          dayValue[i] += (Number(bal) / scale) * (priceOn(hist, stamps[i]) ?? price.usd);
          daysHeld++;
          run++;
          longest = Math.max(longest, run);
        }
      } else if (isDay) run = 0;
      const delta = bal - prev;
      // Balances accrue a little every day (reinvested distributions). Moves under 0.5% are accrual, not trades.
      const big = delta < 0n ? -delta : delta;
      if (big > 0n && big * 200n > (prev > bal ? prev : bal)) {
        const px = priceOn(hist, stamps[i]) ?? price.usd;
        const qty = Number(big) / scale;
        if (isDay) dayMoves[i]++;
        else tailMoves++;
        if (delta > 0n) {
          ins++;
          cost += qty * px;
        } else {
          outs++;
          proceeds += qty * px;
        }
      }
      prev = bal;
    });
    const balNow = nowBal.get(k) ?? 0n;
    const tokensNow = Number(balNow) / scale;
    const valueNow = tokensNow * price.usd;
    const pnl = valueNow + proceeds - cost;
    return {
      symbol: t.symbol,
      ticker: t.ticker,
      name: t.name,
      address: t.address,
      icon: t.icon,
      sharesNow: tokensNow * t.multiplier,
      tokensNow,
      priceUsd: price.usd,
      priceSource: price.source,
      valueNow,
      firstIn,
      holdDays: longest,
      daysHeld,
      holdingNow: balNow > dust,
      costUsd: cost,
      proceedsUsd: proceeds,
      pnlUsd: pnl,
      pnlPct: cost > 0.5 ? pnl / cost : null,
      historyPriced: hist.length > 0,
      transfersIn: ins,
      transfersOut: outs,
    };
  });

  positions.sort((a, b) => b.valueNow - a.valueNow || b.costUsd - a.costUsd);
  const firstHold = positions.reduce<number | null>((m, p) => (p.firstIn != null && (m == null || p.firstIn < m) ? p.firstIn : m), null);
  const heldNow = positions.filter((p) => p.holdingNow).length;
  // Days in the market = days with at least one position open.
  const liveNames = new Set(tokList.map((t) => t.address.toLowerCase()));
  const daysInMarket = series.slice(0, days.length).filter((m) => [...m.keys()].some((k) => liveNames.has(k))).length || (heldNow ? 1 : 0);
  const bookValueUsd = positions.reduce((s, p) => s + p.valueNow, 0);

  // Prefer historically priced names with a material book (not a $5 leftover with a flashy %).
  const floor = Math.max(25, bookValueUsd * 0.01);
  const material = (p: Position) => p.pnlPct != null && p.costUsd >= floor;
  const withHist = positions.filter((p) => p.historyPriced && material(p));
  const priced = withHist.length ? withHist : positions.filter(material);
  const best = priced.length ? priced.reduce((a, b) => ((b.pnlPct ?? -1) > (a.pnlPct ?? -1) ? b : a)) : (positions[0] ?? null);
  const diamond = positions.length
    ? positions.reduce((a, b) => (b.holdDays > a.holdDays || (b.holdDays === a.holdDays && b.valueNow > a.valueNow) ? b : a))
    : null;

  const ins = positions.reduce((s, p) => s + p.transfersIn, 0);
  const outs = positions.reduce((s, p) => s + p.transfersOut, 0);
  const { tier, index } = tierFor(diamond?.holdDays ?? 0, positions.length);

  // Longest run of days with any position open.
  let run = 0,
    runFrom = 0,
    streak = { days: 0, from: null as number | null, to: null as number | null };
  dayHeld.forEach((h, i) => {
    if (h) {
      if (!run) runFrom = days[i];
      run++;
      if (run > streak.days) streak = { days: run, from: runFrom, to: days[i] };
    } else run = 0;
  });

  // Months since launch (UTC).
  const months: MonthStat[] = [];
  days.forEach((d, i) => {
    const dt = new Date(d * 1000);
    const key = `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}`;
    let m = months.find((x) => x.key === key);
    if (!m) {
      m = {
        key,
        label: dt.toLocaleString("en-US", { month: "long", timeZone: "UTC" }),
        short: dt.toLocaleString("en-US", { month: "short", timeZone: "UTC" }),
        moves: 0,
        heldDays: 0,
      };
      months.push(m);
    }
    m.moves += dayMoves[i];
    m.heldDays += dayHeld[i];
  });
  if (months.length) months[months.length - 1].moves += tailMoves;
  const bestMonth = months.reduce<MonthStat | null>(
    (a, m) => (m.moves > 0 && (!a || m.moves > a.moves || (m.moves === a.moves && m.heldDays > a.heldDays)) ? m : a),
    null,
  );

  // Worst pick: lowest approx. return among material, priced names; only if it lost money and isn't the best.
  const worstCand = priced.length ? priced.reduce((a, b) => ((b.pnlPct ?? 1) < (a.pnlPct ?? 1) ? b : a)) : null;
  const worst = worstCand && worstCand !== best && (worstCand.pnlPct ?? 0) < 0 ? worstCand : null;

  const basename = await basenameFor(address).catch(() => null);

  return {
    address,
    generatedAt: now,
    issue: 2026,
    firstHold,
    daysInMarket,
    names: positions.length,
    heldNow,
    bookValueUsd,
    best,
    diamond,
    persona: persona({
      names: positions.length,
      heldNow,
      daysInMarket,
      longestHoldDays: diamond?.holdDays ?? 0,
      turnover: ins ? outs / ins : 0,
      topShare: bookValueUsd > 0 ? positions[0].valueNow / bookValueUsd : 0,
      bestTicker: best?.ticker ?? null,
      bestPct: best?.pnlPct ?? null,
      address,
    }),
    streak,
    moves: { total: ins + outs, buys: ins, sells: outs },
    months,
    bestMonth,
    worst,
    basename,
    activity: { days, held: dayHeld, moves: dayMoves, value: dayValue.map((v) => Math.round(v * 100) / 100) },
    tier,
    tierIndex: index,
    positions,
    meta: {
      tokensKnown: tokens.length,
      snapshots: series.length,
      snapshotsFailed: failedSnaps,
      tokenListLive: live,
      pnlApproximate: true,
      method: "Daily 00:00 UTC balance snapshots (archive eth_call + Multicall3) from 2026-08-12 to today, plus a live read. Cost basis uses underlying stock daily closes (Yahoo) times the token multiplier, with DEX history as a fallback.",
      sources: [
        "Coinbase Tokenized Stocks API (token list, multipliers, NAV)",
        "Base mainnet RPC (balanceOf via Multicall3, daily archive snapshots)",
        "Chainlink NAV feeds on Base (current price where a feed exists)",
        "Yahoo Finance (underlying stock daily closes × share multiplier, for P&L)",
        "GeckoTerminal (DEX price + daily closes when no underlying history exists)",
      ],
      ms: Date.now() - t0,
    },
  };
}
