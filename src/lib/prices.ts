import { client } from "./chain";
import type { StockToken } from "./tokens";

const GT = "https://api.geckoterminal.com/api/v2";
const FEEDS_API = "https://api.coinbase.com/v1/tokenized-stocks/nav-feeds";
const YAHOO = ["https://query1.finance.yahoo.com/v8/finance/chart", "https://query2.finance.yahoo.com/v8/finance/chart"];
const UA = "Bagbook/1.0 (https://bagbook.up.railway.app; tokenized-stock recap)";

const aggregatorAbi = [
  {
    type: "function",
    name: "latestRoundData",
    stateMutability: "view",
    inputs: [],
    outputs: [
      { name: "roundId", type: "uint80" },
      { name: "answer", type: "int256" },
      { name: "startedAt", type: "uint256" },
      { name: "updatedAt", type: "uint256" },
      { name: "answeredInRound", type: "uint80" },
    ],
  },
] as const;

export type PriceSource = "chainlink" | "coinbase-nav" | "yahoo" | "geckoterminal" | "none";
export type Price = { usd: number; source: PriceSource };

/** Yahoo/Stooq ticker for a B20 token (BRK.Bc → BRK-B, etc.). */
export function underlyingTicker(token: StockToken): string {
  const raw = (token.ticker || token.symbol.replace(/c$/i, "")).trim();
  if (/^BRK\.?B$/i.test(raw) || raw.toUpperCase() === "BRKB") return "BRK-B";
  if (/^BRK\.?A$/i.test(raw) || raw.toUpperCase() === "BRKA") return "BRK-A";
  return raw.replace(/\./g, "-");
}

let feedCache: { at: number; map: Map<string, `0x${string}`> } | null = null;
async function navFeeds(): Promise<Map<string, `0x${string}`>> {
  if (feedCache && Date.now() - feedCache.at < 6 * 3600_000) return feedCache.map;
  const map = new Map<string, `0x${string}`>();
  try {
    const j = await (await fetch(FEEDS_API, { cache: "no-store", headers: { accept: "application/json" } })).json();
    for (const f of j.nav_feeds ?? []) map.set(String(f.contract_address).toLowerCase(), f.nav_feed_address);
  } catch {}
  feedCache = { at: Date.now(), map };
  return map;
}

async function fetchJson<T>(url: string, tries = 3): Promise<T | null> {
  for (let i = 0; i < tries; i++) {
    try {
      const res = await fetch(url, { headers: { accept: "application/json", "user-agent": UA }, cache: "no-store" });
      if (res.status === 429) {
        await new Promise((r) => setTimeout(r, 2500 * (i + 1)));
        continue;
      }
      if (!res.ok) return null;
      return (await res.json()) as T;
    } catch {
      await new Promise((r) => setTimeout(r, 600 * (i + 1)));
    }
  }
  return null;
}

async function gtJson<T>(url: string): Promise<T | null> {
  return fetchJson<T>(url);
}

type YChart = {
  chart?: {
    result?: {
      timestamp?: number[];
      indicators?: { quote?: { close?: (number | null)[] }[] };
    }[];
  };
};

type Series = { at: number; days: [number, number][]; source: PriceSource };
const histCache = new Map<string, Series>();
const yahooCache = new Map<string, { at: number; days: [number, number][] }>();

/** Daily underlying closes (USD per share), oldest → newest. */
async function yahooDaily(ticker: string): Promise<[number, number][]> {
  const key = ticker.toUpperCase();
  const hit = yahooCache.get(key);
  if (hit && Date.now() - hit.at < 6 * 3600_000) return hit.days;
  let days: [number, number][] = [];
  const now = Math.floor(Date.now() / 1000);
  const from = now - 400 * 86400;
  for (const base of YAHOO) {
    const url = `${base}/${encodeURIComponent(ticker)}?interval=1d&period1=${from}&period2=${now}&includeAdjustedClose=true`;
    const j = await fetchJson<YChart>(url);
    const res = j?.chart?.result?.[0];
    const ts = res?.timestamp ?? [];
    const closes = res?.indicators?.quote?.[0]?.close ?? [];
    const out: [number, number][] = [];
    for (let i = 0; i < ts.length; i++) {
      const c = closes[i];
      if (typeof c === "number" && Number.isFinite(c) && c > 0) out.push([ts[i], c]);
    }
    if (out.length) {
      days = out.sort((a, b) => a[0] - b[0]);
      break;
    }
  }
  yahooCache.set(key, { at: Date.now(), days });
  return days;
}

async function gtDaily(token: StockToken): Promise<[number, number][]> {
  const pools = await gtJson<{ data?: { attributes?: { address?: string } }[] }>(`${GT}/networks/base/tokens/${token.address}/pools?page=1`);
  const top = pools?.data?.[0]?.attributes?.address;
  if (!top) return [];
  const o = await gtJson<{ data?: { attributes?: { ohlcv_list?: number[][] } } }>(
    `${GT}/networks/base/pools/${top}/ohlcv/day?limit=200&currency=usd&token=${token.address}`,
  );
  const list: number[][] = o?.data?.attributes?.ohlcv_list ?? [];
  return list
    .filter((r) => r[0] > 0 && r[4] > 0)
    .map((r) => [r[0], r[4]] as [number, number])
    .sort((a, b) => a[0] - b[0]);
}

/**
 * Daily closes in USD *per token* (share close × current multiplier).
 * Prefers Yahoo underlying stock history so P&L doesn't depend on DEX rate limits.
 */
export async function dailyHistory(token: StockToken): Promise<[number, number][]> {
  const k = token.address.toLowerCase();
  const hit = histCache.get(k);
  if (hit && Date.now() - hit.at < 6 * 3600_000) return hit.days;
  const mult = token.multiplier > 0 ? token.multiplier : 1;
  let days: [number, number][] = [];
  let source: PriceSource = "none";
  const y = await yahooDaily(underlyingTicker(token));
  if (y.length) {
    days = y.map(([t, c]) => [t, c * mult] as [number, number]);
    source = "yahoo";
  }
  if (days.length < 8) {
    const gt = await gtDaily(token);
    if (gt.length > days.length) {
      days = gt;
      source = "geckoterminal";
    }
  }
  histCache.set(k, { at: Date.now(), days, source });
  return days;
}

/** Close price on (or nearest before) a timestamp. */
export function priceOn(days: [number, number][], ts: number): number | null {
  if (!days.length) return null;
  let best: number | null = null;
  for (const [d, c] of days) {
    if (d <= ts) best = c;
    else break;
  }
  return best ?? days[0][1];
}

function lastClose(days: [number, number][]): number | null {
  return days.length ? days[days.length - 1][1] : null;
}

function gtPrice(prices: Record<string, string>, address: string): number {
  const k = address.toLowerCase();
  const direct = prices[k] ?? prices[address];
  if (direct != null) return Number(direct);
  for (const [key, val] of Object.entries(prices)) {
    if (key.toLowerCase() === k) return Number(val);
  }
  return NaN;
}

/** Current USD price per token. Chainlink NAV → Coinbase nav_price → Yahoo (share × multiplier) → GeckoTerminal. */
export async function currentPrices(tokens: StockToken[]): Promise<Map<string, Price>> {
  const out = new Map<string, Price>();
  const feeds = await navFeeds();
  const withFeed = tokens.filter((t) => feeds.has(t.address.toLowerCase()));
  if (withFeed.length) {
    const res = await client.multicall({
      contracts: withFeed.map((t) => ({ address: feeds.get(t.address.toLowerCase())!, abi: aggregatorAbi, functionName: "latestRoundData" }) as const),
      allowFailure: true,
    });
    res.forEach((r, i) => {
      if (r.status === "success") {
        const answer = (r.result as readonly [bigint, bigint, bigint, bigint, bigint])[1];
        if (answer > 0n) out.set(withFeed[i].address.toLowerCase(), { usd: Number(answer) / 1e8, source: "chainlink" });
      }
    });
  }
  const need: StockToken[] = [];
  for (const t of tokens) {
    const k = t.address.toLowerCase();
    if (out.has(k)) continue;
    if (t.navPrice && t.navPrice > 0) out.set(k, { usd: t.navPrice, source: "coinbase-nav" });
    else need.push(t);
  }

  // Yahoo fills names that have no feed and no published NAV (NFLXc, PLTRc, AMDc, …).
  await Promise.all(
    need.map(async (t) => {
      const y = await yahooDaily(underlyingTicker(t));
      const close = lastClose(y);
      if (close && close > 0) {
        const mult = t.multiplier > 0 ? t.multiplier : 1;
        out.set(t.address.toLowerCase(), { usd: close * mult, source: "yahoo" });
      }
    }),
  );

  const still = need.filter((t) => !out.has(t.address.toLowerCase()));
  for (let i = 0; i < still.length; i += 30) {
    const batch = still.slice(i, i + 30);
    const j = await gtJson<{ data?: { attributes?: { token_prices?: Record<string, string> } } }>(
      `${GT}/simple/networks/base/token_price/${batch.map((t) => t.address).join(",")}`,
    );
    const prices = j?.data?.attributes?.token_prices ?? {};
    for (const t of batch) {
      const v = gtPrice(prices, t.address);
      out.set(t.address.toLowerCase(), v > 0 ? { usd: v, source: "geckoterminal" } : { usd: 0, source: "none" });
    }
  }
  return out;
}
