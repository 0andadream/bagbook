import { createPublicClient, http, erc20Abi, type PublicClient } from "viem";
import { base } from "viem/chains";
import { BASE_RPC_URL } from "./config";
import type { StockToken } from "./tokens";
import seedDays from "@/data/day-blocks.json";

/**
 * Free Base RPCs that serve archive state (historical eth_call). Free endpoints cap
 * eth_getLogs history to a few weeks, so Bagbook reads daily balance snapshots instead.
 * Override with ARCHIVE_RPC_URLS (comma-separated) — e.g. your own Alchemy/QuickNode URL.
 */
const ARCHIVE_RPCS = (process.env.ARCHIVE_RPC_URLS ||
  "https://base-mainnet.g.alchemy.com/public,https://base.gateway.tenderly.co")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

const mk = (url: string) =>
  createPublicClient({ chain: base, transport: http(url, { retryCount: 1, timeout: 25_000 }) }) as PublicClient;

/** Head + latest state. */
export const client = mk(BASE_RPC_URL);
const archive = ARCHIVE_RPCS.map(mk);
let rr = 0;

/** Run fn against archive RPCs, rotating on failure. */
async function withArchive<T>(fn: (c: PublicClient) => Promise<T>): Promise<T> {
  let err: unknown;
  for (let i = 0; i < archive.length * 3; i++) {
    const c = archive[rr++ % archive.length];
    try {
      return await fn(c);
    } catch (e) {
      err = e;
      await new Promise((r) => setTimeout(r, 400 * (i + 1)));
    }
  }
  throw err;
}

export type Head = { number: bigint; timestamp: number };
export async function getHead(): Promise<Head> {
  const b = await client.getBlock({ blockTag: "latest" });
  return { number: b.number, timestamp: Number(b.timestamp) };
}

// ---- day → block (first block at or after 00:00 UTC) ----

const dayBlocks = new Map<number, bigint>(Object.entries(seedDays as Record<string, number>).map(([d, b]) => [Number(d), BigInt(b)]));
const tsCache = new Map<bigint, number>();

async function blockTs(n: bigint): Promise<number> {
  const hit = tsCache.get(n);
  if (hit != null) return hit;
  const b = await withArchive((c) => c.getBlock({ blockNumber: n }));
  const ts = Number(b.timestamp);
  tsCache.set(n, ts);
  return ts;
}

/** Interpolation + bisection search for the first block with timestamp ≥ target. */
export async function blockForTime(target: number, head: Head): Promise<bigint> {
  if (target >= head.timestamp) return head.number;
  let lo = 0n,
    loTs = 1686789347; // Base genesis
  let hi = head.number,
    hiTs = head.timestamp;
  // Narrow with known day anchors first.
  for (const [d, b] of dayBlocks) {
    if (d <= target && b > lo) {
      lo = b;
      loTs = d;
    }
    if (d >= target && b < hi) {
      hi = b;
      hiTs = d;
    }
  }
  for (let i = 0; i < 40 && hi - lo > 1n; i++) {
    let mid: bigint;
    if (i % 2 === 0 && hiTs > loTs) {
      const frac = (target - loTs) / (hiTs - loTs);
      mid = lo + BigInt(Math.floor(Number(hi - lo) * frac));
      if (mid <= lo) mid = lo + 1n;
      if (mid >= hi) mid = hi - 1n;
    } else mid = (lo + hi) / 2n;
    const ts = await blockTs(mid);
    if (ts >= target) {
      hi = mid;
      hiTs = ts;
    } else {
      lo = mid;
      loTs = ts;
    }
  }
  return hi;
}

export async function blockForDay(day: number, head: Head): Promise<bigint> {
  const hit = dayBlocks.get(day);
  if (hit != null) return hit;
  const b = await blockForTime(day, head);
  dayBlocks.set(day, b);
  return b;
}

export function knownDayBlocks(): Record<string, number> {
  return Object.fromEntries([...dayBlocks].sort((a, b) => a[0] - b[0]).map(([d, b]) => [String(d), Number(b)]));
}

// ---- balances ----

/** Raw (pre-multiplier) balances for many tokens at one block, one multicall. */
export async function balancesAt(owner: `0x${string}`, tokens: StockToken[], blockNumber?: bigint): Promise<Map<string, bigint>> {
  const run = async (c: PublicClient) => {
    const res = await c.multicall({
      contracts: tokens.map((t) => ({ address: t.address, abi: erc20Abi, functionName: "balanceOf", args: [owner] }) as const),
      batchSize: 0,
      allowFailure: true,
      ...(blockNumber != null ? { blockNumber } : {}),
    });
    // A transport error shows up as per-call failures; treat it as a failed snapshot, not "holds nothing".
    const transport = res.find((r) => r.status === "failure" && !/revert/i.test(String((r.error as Error)?.message ?? "")));
    if (transport) throw (transport as { error: Error }).error;
    const out = new Map<string, bigint>();
    res.forEach((r, i) => {
      if (r.status === "success" && (r.result as bigint) > 0n) out.set(tokens[i].address.toLowerCase(), r.result as bigint);
    });
    return out;
  };
  return blockNumber == null ? run(client) : withArchive(run);
}

export async function pool<T>(jobs: (() => Promise<T>)[], size: number): Promise<T[]> {
  const out: T[] = new Array(jobs.length);
  let i = 0;
  await Promise.all(
    Array.from({ length: Math.min(size, jobs.length) }, async () => {
      while (i < jobs.length) {
        const k = i++;
        out[k] = await jobs[k]();
      }
    }),
  );
  return out;
}
