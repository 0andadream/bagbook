import { client } from "./chain";
import type { StockToken } from "./tokens";

const GT = "https://api.geckoterminal.com/api/v2";
const FEEDS_API = "https://api.coinbase.com/v1/tokenized-stocks/nav-feeds";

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

export type PriceSource = "chainlink" | "coinbase-nav" | "geckoterminal" | "none";
export type Price = { usd: number; source: PriceSource };

let feedCache: { at: number; map: Map<string, `0x${string}`> } | null = null;
async function navFeeds(): Promise<Map<string, `0x${string}`>> {
  if (feedCache && Date.now() - feedCache.at < 6 * 3600_000) return feedCache.map;
  const map = new Map<string, `0x${string}`>();
  try {
    const j = await (await fetch(FEEDS_API, { cache: "no-store" })).json();
    for (const f of j.nav_feeds ?? []) map.set(String(f.contract_address).toLowerCase(), f.nav_feed_address);
  } catch {}
  feedCache = { at: Date.now(), map };
  return map;
}

async function gtJson<T>(url: string): Promise<T | null> {
  for (let i = 0; i < 3; i++) {
    try {
      const res = await fetch(url, { headers: { accept: "application/json" }, cache: "no-store" });
      if (res.status === 429) {
        await new Promise((r) => setTimeout(r, 2500 * (i + 1)));
        continue;
      }
      if (!res.ok) return null;
      return (await res.json()) as T;
    } catch {
      await new Promise((r) => setTimeout(r, 800));
    }
  }
  return null;
}

/** Current USD price per token. Chainlink NAV feed → Coinbase API nav_price → GeckoTerminal DEX price. */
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
  const missing: StockToken[] = [];
  for (const t of tokens) {
    const k = t.address.toLowerCase();
    if (out.has(k)) continue;
    if (t.navPrice && t.navPrice > 0) out.set(k, { usd: t.navPrice, source: "coinbase-nav" });
    else missing.push(t);
  }
  for (let i = 0; i < missing.length; i += 30) {
    const batch = missing.slice(i, i + 30);
    const j = await gtJson<{ data?: { attributes?: { token_prices?: Record<string, string> } } }>(
      `${GT}/simple/networks/base/token_price/${batch.map((t) => t.address).join(",")}`,
    );
    const prices = j?.data?.attributes?.token_prices ?? {};
    for (const t of batch) {
      const v = Number(prices[t.address.toLowerCase()]);
      out.set(t.address.toLowerCase(), v > 0 ? { usd: v, source: "geckoterminal" } : { usd: 0, source: "none" });
    }
  }
  return out;
}

// ---- daily history (GeckoTerminal OHLCV on the deepest pool) ----

type Series = { at: number; days: [number, number][] }; // [dayStartUnix, closeUsd]
const histCache = new Map<string, Series>();

/** Daily closes in USD for a token, oldest → newest. Empty if no DEX pool. */
export async function dailyHistory(token: StockToken): Promise<[number, number][]> {
  const k = token.address.toLowerCase();
  const hit = histCache.get(k);
  if (hit && Date.now() - hit.at < 6 * 3600_000) return hit.days;
  let days: [number, number][] = [];
  const pools = await gtJson<{ data?: { attributes?: { address?: string } }[] }>(`${GT}/networks/base/tokens/${token.address}/pools?page=1`);
  const top = pools?.data?.[0]?.attributes?.address;
  if (top) {
    const o = await gtJson<{ data?: { attributes?: { ohlcv_list?: number[][] } } }>(
      `${GT}/networks/base/pools/${top}/ohlcv/day?limit=200&currency=usd&token=${token.address}`,
    );
    const list: number[][] = o?.data?.attributes?.ohlcv_list ?? [];
    days = list.map((r) => [r[0], r[4]] as [number, number]).sort((a, b) => a[0] - b[0]);
  }
  histCache.set(k, { at: Date.now(), days });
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
