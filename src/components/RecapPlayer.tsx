"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import type { Recap } from "@/lib/recap";
import { TIER_COLORS, TIER_RULES } from "@/lib/tiers";
import { date, plural, short, usd } from "@/lib/format";
import { APP_URL } from "@/lib/config";
import { createSound, type SoundHandle } from "@/lib/sound";
import { CountUp } from "./CountUp";
import { MintButton } from "./MintButton";

const DUR = 7000;
const LOADING_TICKERS = ["NVDAc", "AAPLc", "TSLAc", "GOOGLc", "METAc", "MSFTc", "AMZNc", "SPCXc", "MSTRc", "ANTc"];
const INK = "#141414";
const CREAM = "#F3F3F1";

export function RecapPlayer({ address, initialBeat = 0, still = false }: { address: string; initialBeat?: number; still?: boolean }) {
  const [recap, setRecap] = useState<Recap | null>(null);
  const [err, setErr] = useState("");
  const [i, setI] = useState(initialBeat);
  const [paused, setPaused] = useState(still);
  const [muted, setMuted] = useState(false);
  const [armed, setArmed] = useState(false);
  const sound = useRef<SoundHandle | null>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    sound.current = createSound();
    document.documentElement.classList.add("story-lock");
    return () => {
      document.documentElement.classList.remove("story-lock");
      sound.current?.dispose();
      sound.current = null;
    };
  }, []);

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

  const arm = useCallback(() => {
    if (armed) return;
    sound.current?.unlock();
    setArmed(true);
  }, [armed]);

  const go = useCallback(
    (dir: 1 | -1) => {
      arm();
      if (dir > 0) {
        sound.current?.whoosh();
        next();
      } else {
        sound.current?.tick();
        prev();
      }
    },
    [arm, next, prev],
  );

  useEffect(() => {
    if (!recap || paused || still || i >= n - 1) return;
    const t = setTimeout(() => go(1), DUR);
    return () => clearTimeout(t);
  }, [recap, i, paused, still, n, go]);

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") {
        e.preventDefault();
        go(1);
      }
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        go(-1);
      }
      if (e.key === " ") {
        e.preventDefault();
        arm();
        setPaused((p) => !p);
      }
      if (e.key === "m" || e.key === "M") {
        const nextMuted = !muted;
        sound.current?.setMuted(nextMuted);
        setMuted(nextMuted);
        if (!nextMuted) arm();
      }
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [go, arm, muted]);

  useEffect(() => {
    if (!recap) return;
    const tierPage = recap.names === 0 ? -1 : 5;
    if (i === tierPage) sound.current?.sting();
    else if (armed && i > 0) sound.current?.tick();
  }, [i, recap, armed]);

  const toggleMute = (e: React.MouseEvent) => {
    e.stopPropagation();
    const nextMuted = !muted;
    if (!nextMuted) arm();
    sound.current?.setMuted(nextMuted);
    setMuted(nextMuted);
  };

  const onTouchStart = (e: React.TouchEvent) => {
    const t = e.changedTouches[0];
    touch.current = { x: t.clientX, y: t.clientY };
  };
  const onTouchEnd = (e: React.TouchEvent) => {
    const start = touch.current;
    touch.current = null;
    if (!start) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    if (Math.abs(dx) < 40 || Math.abs(dx) < Math.abs(dy)) return;
    e.preventDefault();
    go(dx < 0 ? 1 : -1);
  };

  if (err)
    return (
      <div className="story">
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
      <div className="story">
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
  const tierPage = recap.names === 0 ? -1 : 5;

  return (
    <div className="story">
      <div className={`rail ${paused ? "paused" : ""}`} style={{ ["--dur" as string]: `${DUR}ms` }}>
        {beats.map((_, k) => (
          <button
            key={`${k}-${k === i ? i : ""}`}
            className={k < i ? "done" : k === i ? (still ? "done" : "on") : ""}
            onClick={() => {
              arm();
              sound.current?.tick();
              setI(k);
            }}
            aria-label={`Page ${k + 1}`}
          >
            <i />
          </button>
        ))}
      </div>

      <div
        key={i}
        className={`beat ${i === 0 ? "cover" : ""} ${i === tierPage ? "tier-reveal" : ""}`}
        style={{ background: B.bg, color: B.fg }}
        onClick={(e) => {
          const rect = (e.currentTarget as HTMLDivElement).getBoundingClientRect();
          const x = e.clientX - rect.left;
          go(x < rect.width * 0.28 ? -1 : 1);
        }}
        onTouchStart={onTouchStart}
        onTouchEnd={onTouchEnd}
      >
        {i === tierPage ? <Confetti burst /> : null}
        <div className="reveal">{B.body}</div>
      </div>

      <div className="controls" onClick={(e) => e.stopPropagation()}>
        <Link className="btn ghost" href="/" aria-label="Back to Bagbook home">
          Bagbook
        </Link>
        <button className="btn ghost" onClick={() => go(-1)} disabled={i === 0} aria-label="Previous page">
          ←
        </button>
        <button
          className="btn ghost"
          onClick={() => {
            arm();
            setPaused((p) => !p);
          }}
          aria-label={paused ? "Play" : "Pause"}
        >
          {paused ? "Play" : "Pause"}
        </button>
        <button className="btn ghost" onClick={() => go(1)} disabled={i === n - 1} aria-label="Next page">
          Next →
        </button>
        <button className={`btn ghost mute ${muted ? "is-muted" : ""}`} onClick={toggleMute} aria-pressed={muted} aria-label={muted ? "Unmute" : "Mute sound"}>
          {muted ? "Sound off" : "Sound on"}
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

function Confetti({ burst }: { burst?: boolean }) {
  const bits = useMemo(
    () =>
      Array.from({ length: 36 }, (_, n) => ({
        n,
        left: (n * 17 + 11) % 100,
        delay: (n % 12) * 0.05,
        dur: 1.4 + (n % 7) * 0.12,
        rot: (n * 47) % 360,
        color: ["#F5D65A", "#FF3D7F", "#00B3A4", "#1C4BFF", "#FF6A00", "#F3F3F1"][n % 6],
        w: 6 + (n % 5) * 2,
        h: 10 + (n % 4) * 3,
      })),
    [],
  );
  if (!burst) return null;
  return (
    <div className="confetti" aria-hidden>
      {bits.map((b) => (
        <i
          key={b.n}
          style={{
            left: `${b.left}%`,
            background: b.color,
            width: b.w,
            height: b.h,
            animationDelay: `${b.delay}s`,
            animationDuration: `${b.dur}s`,
            ["--rot" as string]: `${b.rot}deg`,
          }}
        />
      ))}
    </div>
  );
}

function buildBeats(r: Recap): Beat[] {
  const shareText = `My Bagbook Issue 2026: ${r.tier}. ${plural(r.daysInMarket, "day")} in tokenized stocks, ${plural(r.names, "name")}${r.diamond ? `, ${r.diamond.holdDays}d on $${r.diamond.ticker}` : ""}. Read yours.`;
  const shareUrl = `${APP_URL}/r/${r.address}`;
  const intent = `https://x.com/intent/post?text=${encodeURIComponent(shareText)}&url=${encodeURIComponent(shareUrl)}`;
  const top = r.positions.slice(0, 6);

  if (r.names === 0)
    return [
      {
        bg: INK,
        fg: CREAM,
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
    {
      bg: INK,
      fg: CREAM,
      body: (
        <>
          <Meta r={r} page={1} />
          <div className="spacer" />
          <div className="eyebrow" style={{ color: "#F5D65A" }}>
            The 2026 issue
          </div>
          <div className="big" style={{ fontSize: "clamp(72px, 18vh, 150px)", marginTop: 8 }}>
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
    {
      bg: "#00B3A4",
      fg: INK,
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
    {
      bg: CREAM,
      fg: INK,
      body: (
        <>
          <Meta r={r} page={3} />
          <div style={{ height: 8 }} />
          <div className="eyebrow">The book</div>
          <div className="big" style={{ fontSize: "clamp(72px, 16vh, 150px)" }}>
            <CountUp to={r.names} />
          </div>
          <p className="sub" style={{ marginTop: 6 }}>
            {r.names === 1 ? "name" : "names"} held this year · {r.heldNow} still in the bag ·{" "}
            <CountUp to={r.bookValueUsd} format={(n) => usd(n)} /> today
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
    {
      bg: "#F5D65A",
      fg: INK,
      body: (
        <>
          <Meta r={r} page={4} />
          <div className="spacer" />
          <div className="eyebrow">Best pick</div>
          <div className="big">{r.best?.ticker ?? "—"}</div>
          <p className="sub">
            {r.best ? (
              <>
                {r.best.name.replace(/\.$/, "")}. Roughly{" "}
                <b>
                  <CountUp to={(r.best.pnlPct ?? 0) * 100} format={(n) => `${n >= 0 ? "+" : ""}${n.toFixed(Math.abs(n) < 10 ? 1 : 0)}%`} />
                </b>{" "}
                on what you put in, counting what you still hold and what you sold.
              </>
            ) : (
              "Not enough price history to call it yet."
            )}
          </p>
          <div className="spacer" />
          <span className="pill">Approximate. Priced from daily stock closes.</span>
        </>
      ),
    },
    {
      bg: "#1C4BFF",
      fg: CREAM,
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
    {
      bg: TIER_COLORS[r.tier],
      fg: r.tier === "Diamond" ? CREAM : INK,
      body: (
        <>
          <Meta r={r} page={6} />
          <div className="spacer" />
          <div className="eyebrow">Who you were in 2026</div>
          <h2 className="head pop-in" style={{ marginTop: 10 }}>
            {r.persona.title}
          </h2>
          <p className="sub" style={{ fontSize: 21 }}>
            {r.persona.line}
          </p>
          <div className="spacer" />
          <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
            <span className="tier drop-in" style={{ background: r.tier === "Diamond" ? CREAM : INK, color: r.tier === "Diamond" ? "#1C4BFF" : CREAM, fontSize: 28, padding: "10px 22px", borderColor: "currentColor" }}>
              {r.tier}
            </span>
            <span className="small" style={{ opacity: 0.9, maxWidth: "28ch" }}>
              {TIER_RULES[r.tier]}
            </span>
          </div>
        </>
      ),
    },
    {
      bg: "#FF3D7F",
      fg: INK,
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
