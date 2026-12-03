import { createPublicClient, http, parseAbiItem } from "viem";
import { base, baseSepolia } from "viem/chains";
import { BAGBOOK_ADDRESS, BAGBOOK_CHAIN_ID, BAGBOOK_DEPLOY_BLOCK } from "./config";
import { TIERS } from "./tiers";
import seed from "@/data/demo-leaderboard.json";

export type Row = { rank: number; who: string; address: string | null; tier: string; tierIndex: number; daysHeld: number; names: number; longestHold: number };
export type Board = { demo: boolean; rows: Row[]; note: string };

const event = parseAbiItem(
  "event IssueMinted(address indexed holder, uint256 indexed tokenId, uint16 indexed year, uint8 tier, uint32 daysHeld, uint16 names, uint32 longestHold)",
);

function rank(rows: Omit<Row, "rank">[]): Row[] {
  return rows
    .sort((a, b) => b.tierIndex - a.tierIndex || b.longestHold - a.longestHold || b.daysHeld - a.daysHeld || b.names - a.names)
    .map((r, i) => ({ ...r, rank: i + 1 }));
}

let cache: { at: number; board: Board } | null = null;

export async function getBoard(): Promise<Board> {
  if (cache && Date.now() - cache.at < 60_000) return cache.board;
  let board: Board | null = null;
  if (BAGBOOK_ADDRESS) {
    try {
      const chain = BAGBOOK_CHAIN_ID === base.id ? base : baseSepolia;
      const client = createPublicClient({
        chain,
        transport: http(process.env.BAGBOOK_RPC_URL || process.env.BASE_RPC_URL || "https://base-rpc.publicnode.com"),
      });
      const head = await client.getBlockNumber();
      const start = BAGBOOK_DEPLOY_BLOCK > 0n ? BAGBOOK_DEPLOY_BLOCK : head > 50_000n ? head - 50_000n : 0n;
      const step = 9_000n;
      const logs = [];
      for (let from = start; from <= head; from += step) {
        const to = from + step - 1n > head ? head : from + step - 1n;
        logs.push(...(await client.getLogs({ address: BAGBOOK_ADDRESS, event, fromBlock: from, toBlock: to })));
      }
      board = {
        demo: false,
        note: logs.length
          ? `Read from IssueMinted events on ${chain.name}.`
          : `No Issues have been minted yet. This board will fill from mint events on ${chain.name}.`,
        rows: rank(
          logs.map((l) => ({
            who: `${l.args.holder!.slice(0, 6)}…${l.args.holder!.slice(-4)}`,
            address: l.args.holder!,
            tier: TIERS[l.args.tier!] ?? "Scout",
            tierIndex: l.args.tier!,
            daysHeld: l.args.daysHeld!,
            names: l.args.names!,
            longestHold: l.args.longestHold!,
          })),
        ),
      };
    } catch (e) {
      board = {
        demo: false,
        note: `The Issue contract is live, but mint events could not be read just now${e instanceof Error ? `: ${e.message.split("\n")[0]}` : ""}.`,
        rows: [],
      };
    }
  }
  board ??= {
    demo: true,
    note: "Demo data. No Issue contract is configured, so these rows are a seeded example, not real wallets.",
    rows: rank(seed.map((s) => ({ who: s.handle, address: null, tier: TIERS[s.tier], tierIndex: s.tier, daysHeld: s.daysHeld, names: s.names, longestHold: s.longestHold }))),
  };
  cache = { at: Date.now(), board };
  return board;
}
