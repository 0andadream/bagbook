"use client";
import { useCallback, useEffect, useMemo, useRef, useState, type MouseEvent, type ReactNode, type TouchEvent } from "react";
import Link from "next/link";
import type { Recap } from "@/lib/recap";
import { date, plural, short, usd } from "@/lib/format";
import { APP_URL } from "@/lib/config";
import { createSound, type SoundHandle } from "@/lib/sound";
import { CountUp } from "./CountUp";
import { MintButton } from "./MintButton";
import { HoloCard } from "./HoloCard";

const DUR = 7000;
const LOADING_TICKERS = ["NVDA", "AAPL", "TSLA", "GOOGL", "META", "MSFT", "AMZN", "PLTR", "HOOD", "AMD"];

export function RecapPlayer({ address, initialBeat = 0, still = false }: { address: string; initialBeat?: number; still?: boolean }) {
  const [recap, setRecap] = useState<Recap | null>(null);
  const [err, setErr] = useState("");
  const [i, setI] = useState(initialBeat);
  const [paused, setPaused] = useState(still);
  const [muted, setMuted] = useState(false);
  const [armed, setArmed] = useState(false);
  const sound = useRef<SoundHandle | null>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const stage = useRef<HTMLDivElement>(null);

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
    const el = stage.current;
    if (!el) return;
    const move = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      el.style.setProperty("--mx", `${((e.clientX - r.left) / r.width) * 2 - 1}`);
      el.style.setProperty("--my", `${((e.clientY - r.top) / r.height) * 2 - 1}`);
    };
    el.addEventListener("pointermove", move);
    return () => el.removeEventListener("pointermove", move);
  }, [recap]);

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

  const toggleMute = (e: MouseEvent) => {
    e.stopPropagation();
    const nextMuted = !muted;
    if (!nextMuted) arm();
    sound.current?.setMuted(nextMuted);
    setMuted(nextMuted);
  };

  const onTouchStart = (e: TouchEvent) => {
    const t = e.changedTouches[0];
    touch.current = { x: t.clientX, y: t.clientY };
  };
  const onTouchEnd = (e: TouchEvent) => {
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
            Printing the cut…
          </div>
          <p>Reading a balance snapshot for every day since 12 Aug across 400+ tokenized stocks. First read takes 20–40 seconds; after that it&apos;s cached.</p>
          <div className="ticker">
            {LOADING_TICKERS.map((t, k) => (
              <span key={t} style={{ animationDelay: `${k * 0.12}s` }}>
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
    <div className={`story${still ? " still" : ""}`} ref={stage} style={{ ["--scene" as string]: B.bg }}>
      <div className="story-atmos" aria-hidden />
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
        onClick={(e) => {
          const rect = (e.currentTarget as HTMLDivElement).getBoundingClientRect();
          const x = e.clientX - rect.left;
          go(x < rect.width * 0.28 ? -1 : 1);
        }}
        onTouchStart={onTouchStart}
        onTouchEnd={onTouchEnd}
      >
        <div className="parallax-layer" aria-hidden />
        {B.ghost ? <div className="story-ghost" aria-hidden>{B.ghost}</div> : null}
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
          Next
        </button>
        <button className={`btn ghost mute ${muted ? "is-muted" : ""}`} onClick={toggleMute} aria-pressed={muted} aria-label={muted ? "Unmute soundtrack" : "Mute soundtrack"}>
          {muted ? "Muted" : "Sound"}
        </button>
      </div>
    </div>
  );
}

type Beat = { bg: string; ghost?: string; body: ReactNode };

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

function Kin({ text, className }: { text: string; className?: string }) {
  return (
    <span className={`kin ${className ?? ""}`}>
      {text.split(" ").map((w, i) => (
        <span key={`${w}-${i}`} style={{ animationDelay: `${0.04 + i * 0.07}s` }}>
          {w}
        </span>
      ))}
    </span>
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
        bg: "radial-gradient(1200px 600px at 20% 0%, #2a1650 0%, transparent 55%), #07070c",
        body: (
          <>
            <Meta r={r} page={1} />
            <div className="spacer" />
            <div className="eyebrow">Issue 2026</div>
            <h2 className="head">
              <Kin text="Blank pages." />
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
      bg: "radial-gradient(1000px 620px at 80% 0%, #7a3ad0 0%, transparent 55%), radial-gradient(900px 600px at 0% 100%, #0a5b6a 0%, transparent 50%), #07070c",
      ghost: "2026",
      body: (
        <>
          <Meta r={r} page={1} />
          <div className="spacer" />
          <div className="eyebrow glow-gold">The 2026 issue</div>
          <div className="big cover-title glow-cream">
            <Kin text="Bagbook" className="cover-kin" />
          </div>
          <div className="spacer" />
          <div className="mono cover-meta">
            {short(r.address)}
            <br />
            First hold: {date(r.firstHold)}
          </div>
        </>
      ),
    },
    {
      bg: "radial-gradient(1100px 700px at 50% -10%, #1298a8 0%, transparent 55%), #07070c",
      ghost: String(r.daysInMarket),
      body: (
        <>
          <Meta r={r} page={2} />
          <div className="spacer" />
          <div className="eyebrow">Days in the market</div>
          <div className="big glow-cyan">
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
      bg: "radial-gradient(1100px 700px at 80% 110%, #6a38b8 0%, transparent 52%), radial-gradient(800px 400px at 0% 0%, #6a4a12 0%, transparent 50%), #07070c",
      ghost: String(r.names),
      body: (
        <>
          <Meta r={r} page={3} />
          <div className="spacer" />
          <div className="eyebrow">The book</div>
          <div className="big glow-gold">
            <CountUp to={r.names} />
          </div>
          <p className="sub">
            {r.names === 1 ? "name" : "names"} held this year. {r.heldNow} still in the bag.{" "}
            <CountUp to={r.bookValueUsd} format={(n) => usd(n)} /> today.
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
      bg: "radial-gradient(1100px 680px at 50% 0%, #c49220 0%, transparent 55%), #07070c",
      ghost: r.best?.ticker ?? "—",
      body: (
        <>
          <Meta r={r} page={4} />
          <div className="spacer" />
          <div className="eyebrow">Best pick</div>
          <div className="big glow-gold">
            <Kin text={r.best?.ticker ?? "—"} />
          </div>
          <p className="sub">
            {r.best ? (
              <>
                {r.best.name.replace(/\.$/, "")}. Roughly{" "}
                <b className="glow-gold">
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
      bg: "radial-gradient(1100px 700px at 20% 0%, #3a4ad0 0%, transparent 55%), #07070c",
      ghost: String(r.diamond?.holdDays ?? 0),
      body: (
        <>
          <Meta r={r} page={5} />
          <div className="spacer" />
          <div className="eyebrow">Diamond hands</div>
          <div className="big glow-violet">
            <CountUp to={r.diamond?.holdDays ?? 0} />
            <span style={{ fontSize: "0.38em" }}>days</span>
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
      bg: "radial-gradient(1000px 800px at 50% 40%, #6a3ad0 0%, transparent 55%), #07070c",
      body: (
        <>
          <Meta r={r} page={6} />
          <div className="holo-wrap" onClick={(e) => e.stopPropagation()}>
            <HoloCard
              tier={r.tier}
              title={r.persona.title}
              line={r.persona.line}
              address={short(r.address)}
              days={r.daysInMarket}
              names={r.names}
            />
          </div>
        </>
      ),
    },
    {
      bg: "radial-gradient(1100px 700px at 80% 100%, #a02050 0%, transparent 55%), #07070c",
      ghost: "MINT",
      body: (
        <>
          <Meta r={r} page={7} />
          <div className="spacer" />
          <div className="eyebrow">Keep the issue</div>
          <h2 className="head">
            <Kin text="Mint Issue 2026." />
            <br />
            <Kin text="Free. Soulbound." />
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
