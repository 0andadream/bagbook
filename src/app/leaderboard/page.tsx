import Link from "next/link";
import { getBoard } from "@/lib/leaderboard";
import { TIER_COLORS, type Tier } from "@/lib/tiers";

export const dynamic = "force-dynamic";
export const metadata = { title: "Leaderboard · Bagbook" };

export default async function Leaderboard() {
  const board = await getBoard();
  return (
    <main className="wrap" style={{ padding: "44px 24px" }}>
      <div className="eyebrow">Issue 2026</div>
      <h1 className="display" style={{ fontSize: "clamp(48px, 7vw, 96px)", margin: "10px 0 18px" }}>
        Leaderboard
      </h1>
      <p style={{ maxWidth: "60ch" }}>
        Ranked by tier, then longest single hold, then days in the market. Only wallets that minted their Issue show up here: minting is
        how you opt in.
      </p>
      {board.demo ? <div className="banner">DEMO · {board.note}</div> : <p className="small">{board.note}</p>}
      <table className="table">
        <thead>
          <tr>
            <th>#</th>
            <th>Holder</th>
            <th>Tier</th>
            <th>Longest hold</th>
            <th>Days in</th>
            <th>Names</th>
          </tr>
        </thead>
        <tbody>
          {board.rows.map((r) => (
            <tr key={r.who}>
              <td>{r.rank}</td>
              <td className="mono">{r.address ? <Link href={`/r/${r.address}`}>{r.who}</Link> : r.who}</td>
              <td>
                <span className="tier" style={{ background: TIER_COLORS[r.tier as Tier], color: r.tier === "Diamond" ? "var(--cream)" : "var(--ink)" }}>
                  {r.tier}
                </span>
              </td>
              <td className="mono">{r.longestHold}d</td>
              <td className="mono">{r.daysHeld}</td>
              <td className="mono">{r.names}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </main>
  );
}
