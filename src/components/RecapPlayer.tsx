"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import type { Recap } from "@/lib/recap";
import { TIER_COLORS, TIER_RULES } from "@/lib/tiers";
import { date, pct, plural, short, usd } from "@/lib/format";
import { APP_URL } from "@/lib/config";
import { CountUp } from "./CountUp";
import { MintButton } from "./MintButton";

const DUR = 6500;
const LOADING_TICKERS = ["NVDAc", "AAPLc", "TSLAc", "GOOGLc", "METAc", "MSFTc", "AMZNc", "SPCXc", "MSTRc", "ANTc"];

export function RecapPlayer({ address, initialBeat = 0, still = false }: { address: string; initialBeat?: number; still?: boolean }) {
  const [recap, setRecap] = useState<Recap | null>(null);
  const [err, setErr] = useState("");
  const [i, setI] = useState(initialBeat);
  const [paused, setPaused] = useState(still);

  useEffect(() => {
    let live = true;
    fetch(`/api/recap/${address}`)
      .then((r) => r.json())
      .then((j) => {
        if (!live) return;
        if (j.error) setErr(j.error);
        else setRecap(j);
      })
      .catch((e) => live && setErr(String(e)));
    return () => {
      live = false;
    };
  }, [address]);

  const beats = useMemo(() => (recap ? buildBeats(recap) : []), [recap]);
  const n = beats.length;
  const next = useCallback(() => setI((x) => Math.min(n - 1, x + 1)), [n]);
  const prev = useCallback(() => setI((x) => Math.max(0, x - 1)), []);

  useEffect(() => {
    if (!recap || paused || i >= n - 1) return;
    const t = setTimeout(next, DUR);
    return () => clearTimeout(t);
  }, [recap, i, paused, n, next]);

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") next();
      if (e.key === "ArrowLeft") prev();
      if (e.key === " ") setPaused((p) => !p);
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [next, prev]);

  if (err)
    return (
      <div className="stage">
        <div className="loading">
          <div className="display">Hm.</div>
          <p>{err}</p>
          <Link className="btn cream" href="/">
            Try another address
          </Link>
        </div>
      </div>
    );

  if (!recap)
    return (
      <div className="stage">
        <div className="loading">
          <div className="eyebrow">Issue 2026 · {short(address)}</div>
          <div className="display" style={{ margin: "14px 0" }}>
            Printing…
          </div>
          <p>Reading a balance snapshot for every day since 12 Aug across 400+ tokenized stocks. First read takes 20–40 seconds; after that it&apos;s cached.</p>
          <div className="ticker">
            {LOADING_TICKERS.map((t, k) => (
              <span key={t} style={{ animationDelay: `${k * 0.15}s` }}>
                {t}
              </span>
            ))}
          </div>
        </div>
      </div>
    );

  const B = beats[i];
  return (
    <div className="stage">
      <div className={`rail ${paused ? "paused" : ""}`} style={{ ["--dur" as string]: `${DUR}ms` }}>
        {beats.map((_, k) => (
          <button key={`${k}-${k === i ? i : ""}`} className={k < i ? "done" : k === i ? (still ? "done" : "on") : ""} onClick={() => setI(k)} aria-label={`Page ${k + 1}`}>
            <i />
          </button>
        ))}
      </div>
      <div
        key={i}
        className={`beat ${i === 0 ? "cover" : ""}`}
        style={{ background: B.bg, color: B.fg }}
        onClick={(e) => {
          const x = e.clientX - (e.currentTarget as HTMLDivElement).getBoundingClientRect().left;
          if (x < (e.currentTarget as HTMLDivElement).clientWidth * 0.3) prev();
          else next();
        }}
      >
        {B.body}
      </div>
      <div className="controls">
        <button className="btn ghost" onClick={prev} disabled={i === 0}>
          ← Back
        </button>
        <button className="btn ghost" onClick={() => setPaused((p) => !p)}>
          {paused ? "Play" : "Pause"}
        </button>
        <button className="btn ghost" onClick={next} disabled={i === n - 1}>
          Next →
        </button>
      </div>
    </div>
  );
}

type Beat = { bg: string; fg: string; body: React.ReactNode };

function Meta({ r, page }: { r: Recap; page: number }) {
  return (
    <div className="meta">
      <span>BAGBOOK · ISSUE 2026</span>
      <span>
        {short(r.address)} · {String(page).padStart(2, "0")}/07
      </span>
    </div>
  );
}

function buildBeats(r: Recap): Beat[] {
  const ink = "#141414",
    cream = "#F3F3F1";
  const shareText = `My Bagbook Issue 2026: ${r.tier}. ${plural(r.daysInMarket, "day")} in tokenized stocks, ${plural(r.names, "name")}${r.diamond ? `, ${r.diamond.holdDays}d on $${r.diamond.ticker}` : ""}. Read yours: @buildonbase`;
  const shareUrl = `${APP_URL}/r/${r.address}`;
  const intent = `https://x.com/intent/post?text=${encodeURIComponent(shareText)}&url=${encodeURIComponent(shareUrl)}`;
  const top = r.positions.slice(0, 6);

  if (r.names === 0)
    return [
      {
        bg: "#141414",
        fg: cream,
        body: (
          <>
            <Meta r={r} page={1} />
            <div className="spacer" />
            <div className="eyebrow">Issue 2026</div>
            <h2 className="head" style={{ fontSize: 64, marginTop: 10 }}>
              Blank pages.
            </h2>
            <p className="sub">{short(r.address)} hasn&apos;t held a Coinbase tokenized stock yet. The 2026 issue is still open.</p>
            <div className="spacer" />
            <Link className="btn cream" href="/" onClick={(e) => e.stopPropagation()}>
              Read another address
            </Link>
          </>
        ),
      },
    ];

  return [
    // 1 — cover
    {
      bg: ink,
      fg: cream,
      body: (
        <>
          <Meta r={r} page={1} />
          <div className="spacer" />
          <div className="eyebrow" style={{ color: "#F5D65A" }}>
            The 2026 issue
          </div>
          <div className="big" style={{ fontSize: "clamp(80px, 21vw, 150px)", marginTop: 8 }}>
            Bag
            <br />
            book
          </div>
          <div className="spacer" />
          <div className="mono" style={{ fontSize: 15 }}>
            {short(r.address)}
            <br />
            First hold: {date(r.firstHold)}
          </div>
          <div className="bands" aria-hidden>
            {["#00B3A4", "#F3F3F1", "#F5D65A", "#1C4BFF", "#FF6A00", "#FF3D7F"].map((c) => (
              <i key={c} style={{ background: c }} />
            ))}
          </div>
          <div className="stamp" style={{ color: "#FF3D7F" }}>
            Issue 2026
          </div>
        </>
      ),
    },
    // 2 — hold time (teal)
    {
      bg: "#00B3A4",
      fg: ink,
      body: (
        <>
          <Meta r={r} page={2} />
          <div className="spacer" />
          <div className="eyebrow">Days in the market</div>
          <div className="big">
            <CountUp to={r.daysInMarket} />
          </div>
          <p className="sub">
            Days you had at least one tokenized stock in the wallet, counted at midnight UTC since {date(r.firstHold)}.
          </p>
          <div className="spacer" />
          <span className="pill">Markets close at 4pm. You didn&apos;t.</span>
        </>
      ),
    },
    // 3 — the book (cream)
    {
      bg: cream,
      fg: ink,
      body: (
        <>
          <Meta r={r} page={3} />
          <div style={{ height: 24 }} />
          <div className="eyebrow">The book</div>
          <div className="big" style={{ fontSize: "clamp(90px, 22vw, 150px)" }}>
            <CountUp to={r.names} />
          </div>
          <p className="sub" style={{ marginTop: 6 }}>
            {r.names === 1 ? "name" : "names"} held this year · {r.heldNow} still in the bag · {usd(r.bookValueUsd)} today
          </p>
          <div className="spacer" />
          <div className="list">
            {top.map((p) => (
              <FragmentRow key={p.symbol} a={`${p.ticker} · ${p.name}`} b={p.holdingNow ? usd(p.valueNow) : "sold"} />
            ))}
            {r.positions.length > top.length ? <FragmentRow a={`+ ${r.positions.length - top.length} more`} b="" /> : null}
          </div>
        </>
      ),
    },
    // 4 — best pick (butter)
    {
      bg: "#F5D65A",
      fg: ink,
      body: (
        <>
          <Meta r={r} page={4} />
          <div className="spacer" />
          <div className="eyebrow">Best pick</div>
          <div className="big">{r.best?.ticker ?? "—"}</div>
          <p className="sub">
            {r.best ? (
              <>
                {r.best.name.replace(/\.$/, "")}. Roughly <b>{pct(r.best.pnlPct)}</b> on what you put in, counting what you still hold and what you sold.
              </>
            ) : (
              "Not enough price history to call it yet."
            )}
          </p>
          <div className="spacer" />
          <span className="pill">Approximate. Priced from daily closes.</span>
        </>
      ),
    },
    // 5 — diamond hands (cobalt)
    {
      bg: "#1C4BFF",
      fg: cream,
      body: (
        <>
          <Meta r={r} page={5} />
          <div className="spacer" />
          <div className="eyebrow">Diamond hands</div>
          <div className="big">
            <CountUp to={r.diamond?.holdDays ?? 0} />
            <span style={{ fontSize: "0.4em" }}>days</span>
          </div>
          <p className="sub">
            Your longest unbroken hold: <b>{r.diamond?.ticker}</b>, since {date(r.diamond?.firstIn)}. Not a single day at zero.
          </p>
          <div className="spacer" />
          <span className="pill">{r.diamond?.holdingNow ? "Still holding" : "Closed out"}</span>
        </>
      ),
    },
    // 6 — personality + tier (tangerine)
    {
      bg: "#FF6A00",
      fg: ink,
      body: (
        <>
          <Meta r={r} page={6} />
          <div className="spacer" />
          <div className="eyebrow">Who you were in 2026</div>
          <h2 className="head" style={{ marginTop: 10 }}>
            {r.persona.title}
          </h2>
          <p className="sub" style={{ fontSize: 21 }}>
            {r.persona.line}
          </p>
          <div className="spacer" />
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <span
              className="tier"
              style={{ background: TIER_COLORS[r.tier], color: r.tier === "Diamond" ? cream : ink, fontSize: 22, padding: "8px 18px", transform: "rotate(-3deg)" }}
            >
              {r.tier}
            </span>
            <span className="small" style={{ opacity: 0.9 }}>
              {TIER_RULES[r.tier]}
            </span>
          </div>
        </>
      ),
    },
    // 7 — mint CTA (pink)
    {
      bg: "#FF3D7F",
      fg: ink,
      body: (
        <>
          <Meta r={r} page={7} />
          <div className="spacer" />
          <div className="eyebrow">Keep the issue</div>
          <h2 className="head" style={{ marginTop: 10 }}>
            Mint Issue 2026.
            <br />
            Free. Soulbound.
          </h2>
          <p className="sub">One per wallet per year, stamped with your tier. It can&apos;t be sold or sent, it just stays with the wallet.</p>
          <div className="spacer" />
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }} onClick={(e) => e.stopPropagation()}>
            <MintButton holder={r.address} />
            <div className="row">
              <a className="btn cream" href={`/api/card/${r.address}?download=1`} download>
                Download card
              </a>
              <a className="btn ghost" href={intent} target="_blank" rel="noreferrer">
                Share on X
              </a>
            </div>
          </div>
        </>
      ),
    },
  ];
}

function FragmentRow({ a, b }: { a: string; b: string }) {
  return (
    <>
      <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{a}</span>
      <span>{b}</span>
    </>
  );
}
