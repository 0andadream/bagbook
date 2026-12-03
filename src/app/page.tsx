import { ConnectPanel } from "@/components/ConnectPanel";
import { TickerHero } from "@/components/TickerHero";
import { TIERS, TIER_COLORS, TIER_RULES, tierInk } from "@/lib/tiers";

const beats = [
  { n: "01", t: "The cover", s: "Issue 2026, your address, the day it started" },
  { n: "02", t: "Time in", s: "Days in the market, counted up" },
  { n: "03", t: "The book", s: "How many names you held" },
  { n: "04", t: "Best pick", s: "Your strongest name (approx.)" },
  { n: "05", t: "Diamond hands", s: "Your longest unbroken hold" },
  { n: "06", t: "The issue", s: "A holographic card and your tier" },
  { n: "07", t: "Mint it", s: "A soulbound issue, free" },
];

export default function Home() {
  return (
    <main className="home">
      <section className="hero-stage">
        <TickerHero />
        <div className="hero-veil" aria-hidden />
        <div className="wrap hero">
          <div data-hero-copy>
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
          </div>
          <ConnectPanel />
        </div>
      </section>

      <section className="wrap section">
        <div className="eyebrow">What&apos;s inside</div>
        <div className="chapters">
          {beats.map((b) => (
            <div key={b.n} className="chapter">
              <span>{b.n}</span>
              <div>
                <b>{b.t}</b>
                <div style={{ fontSize: 13, marginTop: 6, color: "var(--muted)" }}>{b.s}</div>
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
            <div key={t} className="card" style={{ background: TIER_COLORS[t], color: tierInk(t) }}>
              <h4>{t}</h4>
              <p style={{ margin: 0 }}>{TIER_RULES[t]}</p>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
