import { getAddress } from "viem";
import snapshot from "@/data/tokens-snapshot.json";
import { STOCKS_API } from "./config";

/** Official Coinbase NVDAc on Base. Lookalike 0xB200…09110f is not this token. */
export const NVDAC_ADDRESS = "0xb20000000000000000000078ee7ce2fE4908108C" as const;

export type StockToken = {
  address: `0x${string}`;
  symbol: string; // e.g. NVDAc
  ticker: string; // e.g. NVDA
  name: string;
  decimals: number;
  multiplier: number; // shares per token (WAD-scaled onchain, float here)
  navPrice: number | null; // USD per token from the API, when published
  totalSupply: number;
  firstMint: number; // unix seconds
  icon: string | null;
};

type Raw = {
  contract_address: string;
  symbol: string;
  name: string;
  decimals: number;
  multiplier?: number | string | null;
  nav_price?: number | string | null;
  total_supply?: number | string | null;
  first_mint_date?: string | null;
  icon_url?: string | null;
};

function norm(t: Raw): StockToken {
  const name = t.name.replace(/\s*\(Coinbase Tokenized Stock\)\s*/i, "");
  return {
    address: getAddress(t.contract_address) as `0x${string}`,
    symbol: t.symbol,
    ticker: t.symbol.replace(/c$/, ""),
    name,
    decimals: Number(t.decimals ?? 8),
    multiplier: Number(t.multiplier ?? 1) || 1,
    navPrice: t.nav_price != null && t.nav_price !== "" ? Number(t.nav_price) : null,
    totalSupply: Number(t.total_supply ?? 0),
    firstMint: t.first_mint_date ? Math.floor(Date.parse(t.first_mint_date) / 1000) : 1787529600,
    icon: t.icon_url ?? null,
  };
}


function mergeSnapshot(live: StockToken[]): StockToken[] {
  const byAddr = new Map(live.map((t) => [t.address.toLowerCase(), t]));
  for (const raw of snapshot as Raw[]) {
    try {
      const t = norm(raw);
      if (!byAddr.has(t.address.toLowerCase())) {
        byAddr.set(t.address.toLowerCase(), t);
      }
    } catch {}
  }
  return [...byAddr.values()];
}

let cache: { at: number; tokens: StockToken[]; live: boolean } | null = null;

/** All Coinbase tokenized stocks on Base, live from the API (1h cache), snapshot fallback. */
export async function getTokens(): Promise<{ tokens: StockToken[]; live: boolean }> {
  if (cache && Date.now() - cache.at < 3600_000) return cache;
  try {
    const out: Raw[] = [];
    let page: string | undefined;
    for (let i = 0; i < 10; i++) {
      const url = `${STOCKS_API}?page_size=500${page ? `&page_token=${encodeURIComponent(page)}` : ""}`;
      const res = await fetch(url, { headers: { accept: "application/json" }, cache: "no-store" });
      if (!res.ok) throw new Error(`stocks api ${res.status}`);
      const j = await res.json();
      out.push(...(j.tokens ?? j.data ?? []));
      page = j.next_page_token || undefined;
      if (!page) break;
    }
    if (!out.length) throw new Error("empty");
    const tokens = mergeSnapshot(out.map(norm));
    cache = { at: Date.now(), tokens, live: true };
  } catch {
    cache = { at: Date.now(), tokens: (snapshot as Raw[]).map(norm), live: false };
  }
  return cache;
}
