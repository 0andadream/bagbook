import Link from "next/link";
import { ConnectPanel } from "@/components/ConnectPanel";
import { DEMO_ADDRESS } from "@/lib/config";
import { TIERS, TIER_COLORS, TIER_RULES, tierInk } from "@/lib/tiers";

const beats = [
  { n: "01", t: "Hello", s: "Your basename or address", c: "#3BD65C" },
  { n: "02", t: "Days in", s: "Every day you held a stock", c: "#2F3BFF", fg: "#fff" },
  { n: "03", t: "Diamond hands", s: "Your longest unbroken hold", c: "#C9B6FF" },
  { n: "04", t: "Moves", s: "Adds and trims, day by day", c: "#FF4FA8" },
  { n: "05", t: "Busiest month", s: "When you couldn't stay away", c: "#FF6A1A" },
  { n: "06", t: "Best pick", s: "The name that carried the bag", c: "#0B0B0B", fg: "#fff" },
  { n: "07", t: "The one that hurt", s: "A light roast, approx. P&L", c: "#F3F1EA" },
  { n: "08", t: "The bag today", s: "Ranked, with live prices", c: "#D6FF3B" },
  { n: "09", t: "Your tier", s: "Scout to Diamond", c: "#8B5CFF", fg: "#fff" },
  { n: "10", t: "My 2026", s: "A bento card to share or save", c: "#FF4FA8" },
];

export default function Home() {
  return (
    <main className="lp">
      <section className="lp-hero wrap">
        <div className="lp-copy">
          <div className="lp-label">BAGBOOK · ISSUE 2026 · ONCHAIN STOCKS ON BASE</div>
          <h1 className="lp-h1">
            Your bag&apos;s year, <span>told in stories.</span>
          </h1>
          <p className="lp-lede">
            Paste a Base address. Bagbook reads every daily snapshot of your Coinbase tokenized stocks since launch and plays it back as a
            short story, with a soundtrack. Then share the card or mint it, free and soulbound.
          </p>
          <div className="lp-chips">
            <span>~12 slides</span>
            <span>music on tap</span>
            <span>real chain data</span>
            <span>free mint</span>
          </div>
          <div className="lp-panel">
            <ConnectPanel />
          </div>
        </div>
        <Link href={`/r/${DEMO_ADDRESS}`} className="lp-phone" aria-label="Play the demo story">
          <span className="lp-rail">
            <i className="on" />
            <i />
            <i />
            <i />
            <i />
            <i />
          </span>
          <span className="lp-top">
            <b>BAGBOOK</b>
            <em>MUSIC OFF</em>
          </span>
          <span className="lp-yr">
            <span>20/</span>
            <span>26</span>
          </span>
          <span className="lp-ready">Your bag&apos;s year is ready.</span>
          <i className="lp-t a" />
          <i className="lp-t b" />
          <i className="lp-t c" />
          <span className="lp-tap">PLAY THE DEMO →</span>
        </Link>
      </section>

      <section className="wrap lp-sec">
        <div className="lp-label">HOW IT TELLS IT</div>
        <h2 className="lp-h2">One stat per slide. Tease, count, payoff.</h2>
        <div className="lp-strip">
          {beats.map((b, i) => (
            <div key={b.n} className="lp-mini" style={{ background: b.c, color: b.fg ?? "#0B0B0B", ["--r" as string]: `${(i % 2 ? 1 : -1) * 2}deg` }}>
              <span>{b.n}</span>
              <b>{b.t}</b>
              <em>{b.s}</em>
            </div>
          ))}
        </div>
        <p className="lp-note">Slides skip themselves when the chain has nothing to say, so an empty wallet gets a short, honest story.</p>
      </section>

      <section className="wrap lp-sec">
        <div className="lp-label">HOW IT READS YOUR BAG</div>
        <h2 className="lp-h2">No uploads. No logins. Just the chain.</h2>
        <div className="lp-grid3">
          <div className="lp-card" style={{ background: "#D6FF3B" }}>
            <h4>Every listed stock</h4>
            <p>All 400+ Coinbase tokenized stocks come from Coinbase&apos;s public API, with share multipliers applied.</p>
          </div>
          <div className="lp-card" style={{ background: "#C9B6FF" }}>
            <h4>A page for every day</h4>
            <p>Your balance in every stock at 00:00 UTC each day since launch on 12 Aug 2026, read from archive state on Base.</p>
          </div>
          <div className="lp-card" style={{ background: "#FF6A1A" }}>
            <h4>Prices you can check</h4>
            <p>Chainlink and Coinbase NAV for today, underlying daily closes for P&amp;L. Anything estimated is labelled approx.</p>
          </div>
        </div>
      </section>

      <section className="wrap lp-sec">
        <div className="lp-label">HOLDER CLUB</div>
        <h2 className="lp-h2">Four tiers. Earned by holding.</h2>
        <div className="lp-grid4">
          {TIERS.map((t, i) => (
            <div key={t} className="lp-card lp-tier" style={{ background: TIER_COLORS[t], color: tierInk(t), ["--r" as string]: `${(i % 2 ? 1 : -1) * 1.5}deg` }}>
              <h4>{t}</h4>
              <p>{TIER_RULES[t]}</p>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
