import Link from "next/link";
import { getBoard } from "@/lib/leaderboard";
import { TIERS, TIER_COLORS, TIER_RULES } from "@/lib/tiers";

export const dynamic = "force-dynamic";
export const metadata = { title: "Holder club · Bagbook" };

export default async function Club() {
  const board = await getBoard();
  return (
    <main className="wrap" style={{ padding: "44px 24px" }}>
      <div className="eyebrow">Holder club</div>
      <h1 className="display" style={{ fontSize: "clamp(48px, 7vw, 96px)", margin: "10px 0 18px" }}>
        Earned by holding.
      </h1>
      <p style={{ maxWidth: "62ch" }}>
        Your tier comes from two things the chain can prove: your longest unbroken hold of a single name, and how many names you&apos;ve
        held. It&apos;s stamped into your soulbound Issue when you mint.
      </p>
      {board.demo ? <div className="banner">DEMO · {board.note}</div> : null}
      <div className="grid4" style={{ marginTop: 18 }}>
        {[...TIERS].reverse().map((t) => {
          const members = board.rows.filter((r) => r.tier === t);
          return (
            <div key={t} className="card" style={{ background: TIER_COLORS[t], color: t === "Diamond" ? "var(--cream)" : "var(--ink)", minHeight: 300 }}>
              <div className="eyebrow">{members.length} members</div>
              <h4 style={{ fontSize: 40, margin: "8px 0" }}>{t}</h4>
              <p>{TIER_RULES[t]}</p>
              <ul className="mono" style={{ paddingLeft: 18, fontSize: 14 }}>
                {members.slice(0, 8).map((m) => (
                  <li key={m.who}>{m.address ? <Link href={`/r/${m.address}`}>{m.who}</Link> : m.who}</li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>
      <div className="section" style={{ marginTop: 48 }}>
        <h2 className="display">What a tier gets you</h2>
        <p style={{ maxWidth: "62ch" }}>
          Right now: a badge on your Issue and a spot on the board. The contract stores tier onchain, so other Base apps can read it and
          build on top: gated chats, allowlists, holder perks. Tiers grant no financial rights.
        </p>
      </div>
    </main>
  );
}
