import { ConnectPanel } from "@/components/ConnectPanel";
import { TIERS, TIER_COLORS, TIER_RULES } from "@/lib/tiers";

const beats = [
  { n: "01", t: "The cover", s: "Issue 2026, your address, the day it started", bg: "var(--ink)", fg: "var(--paper)" },
  { n: "02", t: "Time in", s: "Days in the market", bg: "var(--teal)" },
  { n: "03", t: "The book", s: "How many names you held", bg: "var(--cream)" },
  { n: "04", t: "Best pick", s: "Your strongest name (approx.)", bg: "var(--butter)" },
  { n: "05", t: "Diamond hands", s: "Your longest hold", bg: "var(--cobalt)", fg: "var(--cream)" },
  { n: "06", t: "Who you are", s: "A one-liner and your tier", bg: "var(--tangerine)" },
  { n: "07", t: "Mint it", s: "A soulbound issue, free", bg: "var(--pink)" },
];

export default function Home() {
  return (
    <main>
      <section className="wrap hero">
        <div style={{ position: "relative" }}>
          <div className="hero-orbits" aria-hidden>
            <span className="float-sticker" style={{ top: 8, right: 8, background: "var(--butter)", ["--tilt" as string]: "-8deg" }}>Issue 2026</span>
            <span className="float-sticker" style={{ top: 86, right: 28, background: "var(--pink)", animationDelay: "1.1s", ["--tilt" as string]: "7deg" }}>Soulbound</span>
            <span className="float-sticker" style={{ top: 150, right: -6, background: "var(--teal)", animationDelay: "0.5s", ["--tilt" as string]: "-3deg" }}>Onchain</span>
          </div>
          <div className="masthead">
            <span className="chip solid">ISSUE 2026</span>
            <span className="chip">Coinbase tokenized stocks · Base</span>
          </div>
          <h1 className="display">
            Your year in <em>stocks</em>, printed onchain.
          </h1>
          <p className="lede">
            Paste a Base address and flip through its 2026 in tokenized stocks: how long you held, what you held, what worked. Then
            keep the issue as a soulbound NFT.
          </p>
          <div className="row" style={{ marginTop: 18 }}>
            <span className="chip">7 full-screen pages</span>
            <span className="chip">real onchain data</span>
            <span className="chip">free mint</span>
          </div>
          <div className="hero-band" aria-hidden>
            {["#00B3A4", "#F3F3F1", "#F5D65A", "#1C4BFF", "#FF6A00", "#FF3D7F"].map((c) => (
              <i key={c} style={{ background: c }} />
            ))}
          </div>
        </div>
        <ConnectPanel />
      </section>

      <section className="wrap">
        <div className="eyebrow">What&apos;s inside</div>
        <div className="chapters">
          {beats.map((b) => (
            <div key={b.n} className="chapter" style={{ background: b.bg, color: b.fg ?? "var(--ink)" }}>
              <span>{b.n}</span>
              <div>
                <b>{b.t}</b>
                <div style={{ fontSize: 13, marginTop: 6 }}>{b.s}</div>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="wrap section">
        <div className="eyebrow">How it reads your bag</div>
        <h2 className="display">No uploads. No logins. Just the chain.</h2>
        <div className="grid3">
          <div className="card">
            <h4>Every listed stock</h4>
            <p>All 400+ Coinbase tokenized stocks come straight from Coinbase&apos;s public API, with share multipliers applied.</p>
          </div>
          <div className="card">
            <h4>A page for every day</h4>
            <p>
              Bagbook reads your balance in every stock at 00:00 UTC each day since launch on 12 Aug 2026, using archive state on Base.
            </p>
          </div>
          <div className="card">
            <h4>Prices you can check</h4>
            <p>Chainlink NAV and Coinbase NAV for today, plus underlying stock daily closes for P&amp;L. Figures are labelled approximate.</p>
          </div>
        </div>
      </section>

      <section className="wrap section">
        <div className="eyebrow">Holder club</div>
        <h2 className="display">Four tiers. Earned by holding.</h2>
        <div className="grid4">
          {TIERS.map((t) => (
            <div key={t} className="card" style={{ background: TIER_COLORS[t], color: t === "Diamond" ? "var(--cream)" : "var(--ink)" }}>
              <h4>{t}</h4>
              <p style={{ margin: 0 }}>{TIER_RULES[t]}</p>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
