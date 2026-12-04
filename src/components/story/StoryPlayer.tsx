"use client";
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as RPointerEvent } from "react";
import Link from "next/link";
import type { Recap } from "@/lib/recap";
import { APP_URL } from "@/lib/config";
import { CARD_STYLES, PALETTE, THEMES, shareText, type CardStyle, type Theme } from "@/lib/story";
import { createMusic, TRACK, type Music } from "@/lib/music";
import { MintButton } from "../MintButton";
import { Eq, PhaseCtx, StillCtx } from "./bits";
import { buildSlides } from "./slides";

const STYLE_NAMES: Record<CardStyle, string> = { bento: "Bento", poster: "Poster", ticket: "Ticket" };

export function StoryPlayer({ address, initial = 0, still = false }: { address: string; initial?: number; still?: boolean }) {
  const [recap, setRecap] = useState<Recap | null>(null);
  const [err, setErr] = useState("");
  const [i, setI] = useState(initial);
  const [ph, setPh] = useState({ i: initial, p: still ? 2 : 0 });
  const phase = still ? 2 : ph.i === i ? ph.p : 0;
  const [paused, setPaused] = useState(false);
  const [musicOn, setMusicOn] = useState(false);
  const music = useRef<Music | null>(null);
  const hold = useRef<{ t: number; timer: ReturnType<typeof setTimeout> | null; held: boolean; x: number }>({ t: 0, timer: null, held: false, x: 0 });

  useEffect(() => {
    music.current = createMusic(setMusicOn);
    document.documentElement.classList.add("story-lock");
    return () => {
      document.documentElement.classList.remove("story-lock");
      music.current?.dispose();
    };
  }, []);

  useEffect(() => {
    let live = true;
    fetch(`/api/recap/${address}`)
      .then((r) => r.json())
      .then((j) => live && (j.error ? setErr(j.error) : setRecap(j)))
      .catch((e) => live && setErr(String(e)));
    return () => {
      live = false;
    };
  }, [address]);

  const replay = useCallback(() => setI(0), []);
  const end = useMemo(() => (recap ? <EndScreen r={recap} onBack={() => setI((x) => Math.max(0, x - 1))} onReplay={replay} /> : null), [recap, replay]);
  const emptyEnd = useMemo(() => <EmptyEnd onReplay={replay} />, [replay]);
  const slides = useMemo(() => (recap ? buildSlides(recap, { end, emptyEnd }) : []), [recap, end, emptyEnd]);
  const n = slides.length;
  const cur = slides[Math.min(i, Math.max(0, n - 1))];

  const go = useCallback(
    (d: 1 | -1) => {
      setI((x) => {
        const nx = Math.max(0, Math.min(n - 1, x + d));
        if (nx !== x) music.current?.whoosh();
        return nx;
      });
    },
    [n],
  );

  // phases: teaser → number → payoff
  useEffect(() => {
    if (still || !recap) return;
    const a = setTimeout(() => {
      setPh({ i, p: 1 });
      music.current?.pop();
    }, 1100);
    const b = setTimeout(() => setPh({ i, p: 2 }), 2500);
    return () => {
      clearTimeout(a);
      clearTimeout(b);
    };
  }, [i, still, recap]);

  useEffect(() => {
    if (cur?.sting && phase === 1) music.current?.sting();
  }, [cur, phase]);

  const toggleMusic = useCallback(() => music.current?.setOn(!music.current.on()), []);

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.closest?.("input,textarea")) return;
      if (e.key === "ArrowRight") {
        e.preventDefault();
        go(1);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        go(-1);
      } else if (e.key === " ") {
        e.preventDefault();
        setPaused((p) => !p);
      } else if (e.key === "m" || e.key === "M") toggleMusic();
    };
    window.addEventListener("keydown", k);
    const vis = () => document.hidden && setPaused(true);
    document.addEventListener("visibilitychange", vis);
    return () => {
      window.removeEventListener("keydown", k);
      document.removeEventListener("visibilitychange", vis);
    };
  }, [go, toggleMusic]);

  const interactive = (t: EventTarget) => !!(t as HTMLElement).closest?.("a,button,input,.gw-notap");
  const down = (e: RPointerEvent) => {
    if (interactive(e.target)) return;
    const h = hold.current;
    h.t = Date.now();
    h.x = e.clientX;
    h.held = false;
    h.timer = setTimeout(() => {
      h.held = true;
      setPaused(true);
    }, 260);
  };
  const up = (e: RPointerEvent) => {
    const h = hold.current;
    if (h.timer) clearTimeout(h.timer);
    h.timer = null;
    if (!h.t || interactive(e.target)) return;
    h.t = 0;
    if (h.held) return setPaused(false);
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const dx = e.clientX - h.x;
    if (Math.abs(dx) > 40) return go(dx < 0 ? 1 : -1);
    go(e.clientX - r.left < r.width * 0.3 ? -1 : 1);
  };

  const pal = PALETTE[cur?.swatch ?? "lime"];
  const vars = { "--bg": pal.bg, "--fg": pal.fg, "--ac": pal.accent } as CSSProperties;

  return (
    <StillCtx.Provider value={still}>
      <div className={`gw-stage${still ? " gw-still" : ""}`}>
        <button className="gw-nav prev" aria-label="Previous" onClick={() => go(-1)} disabled={!recap || i === 0}>
          ←
        </button>
        <div className="gw-card" data-sw={cur?.swatch ?? "lime"} style={vars} onPointerDown={down} onPointerUp={up} onPointerCancel={() => (hold.current.t = 0)}>
          <div className="gw-rail">
            {(n ? slides : [0, 1, 2, 3, 4, 5]).map((s, k) => {
              const ms = typeof s === "object" ? s.ms : 0;
              const state = k < i ? "done" : k === i && recap ? "now" : "";
              return (
                <span key={k} className={state}>
                  {state === "now" && ms > 0 && !still ? (
                    <i key={`${i}`} style={{ animationDuration: `${ms}ms`, animationPlayState: paused ? "paused" : "running" }} onAnimationEnd={() => go(1)} />
                  ) : (
                    <i style={{ width: state === "done" || (state === "now" && (still || !ms)) ? "100%" : 0 }} />
                  )}
                </span>
              );
            })}
          </div>
          <div className="gw-top">
            <span className="gw-brand">
              <b />
              BAGBOOK
            </span>
            <button className={`gw-music${musicOn ? " on" : ""}`} onClick={toggleMusic} aria-pressed={musicOn}>
              <Eq on={musicOn} />
              {musicOn ? TRACK.title : "MUSIC OFF"}
            </button>
          </div>
          {paused && !still && recap && cur?.ms > 0 && <div className="gw-paused">PAUSED</div>}
          {err ? (
            <div className="gw-beat gw-loading">
              <div className="gw-copy">
                <div className="gw-label">COULDN&apos;T READ THAT ONE</div>
                <p className="gw-lead">{err}</p>
                <Link className="gw-btn" href="/">
                  Try another address →
                </Link>
              </div>
            </div>
          ) : !recap ? (
            <Loading />
          ) : (
            <PhaseCtx.Provider value={phase}>
              <div className="gw-slide" key={`${cur.id}-${i}`}>
                {cur.node}
              </div>
            </PhaseCtx.Provider>
          )}
        </div>
        <button className="gw-nav next" aria-label="Next" onClick={() => go(1)} disabled={!recap || i >= n - 1}>
          →
        </button>
      </div>
    </StillCtx.Provider>
  );
}

function Loading() {
  return (
    <div className="gw-beat gw-loading">
      <div className="gw-copy">
        <div className="gw-label">READING BASE</div>
        <p className="gw-lead">Flipping through every daily snapshot since Aug 12…</p>
        <div className="gw-dots3">
          <i />
          <i />
          <i />
        </div>
      </div>
      <div className="gw-foot">
        <span>FIRST READ CAN TAKE ~20S</span>
      </div>
    </div>
  );
}

function EndScreen({ r, onBack, onReplay }: { r: Recap; onBack: () => void; onReplay: () => void }) {
  const [style, setStyle] = useState<CardStyle>("bento");
  const [theme, setTheme] = useState<Theme>("lime");
  const [mint, setMint] = useState(false);
  const track = useRef<HTMLDivElement>(null);
  const page = `${APP_URL}/r/${r.address}${theme !== "lime" ? `?t=${theme}` : ""}`;
  const intent = `https://x.com/intent/post?text=${encodeURIComponent(shareText(r))}&url=${encodeURIComponent(page)}`;
  const img = (s: CardStyle) => `/api/card/${r.address}?style=${s}&theme=${theme}`;

  const onScroll = () => {
    const el = track.current;
    if (!el) return;
    const k = Math.round(el.scrollLeft / (el.scrollWidth / CARD_STYLES.length));
    const s = CARD_STYLES[Math.max(0, Math.min(CARD_STYLES.length - 1, k))];
    if (s !== style) setStyle(s);
  };
  const jump = (s: CardStyle) => {
    const el = track.current;
    if (!el) return;
    el.scrollTo({ left: (el.scrollWidth / CARD_STYLES.length) * CARD_STYLES.indexOf(s), behavior: "smooth" });
  };

  return (
    <div className="gw-beat gw-end gw-notap">
      <div className="gw-end-top">
        <button onClick={onBack}>← BACK</button>
        <span>SWIPE FOR STYLES</span>
      </div>
      <div className="gw-carousel" ref={track} onScroll={onScroll}>
        {CARD_STYLES.map((s) => (
          <div key={s} className="gw-shot">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={img(s)} alt={`${STYLE_NAMES[s]} card`} loading={s === "bento" ? "eager" : "lazy"} />
          </div>
        ))}
      </div>
      <div className="gw-styles">
        {CARD_STYLES.map((s) => (
          <button key={s} className={s === style ? "on" : ""} onClick={() => jump(s)}>
            {STYLE_NAMES[s]}
          </button>
        ))}
      </div>
      <div className="gw-swatches">
        {THEMES.map((t) => (
          <button key={t} aria-label={t} className={t === theme ? "on" : ""} style={{ background: PALETTE[t].bg }} onClick={() => setTheme(t)} />
        ))}
      </div>
      <div className="gw-actions">
        <a className="gw-btn" href={intent} target="_blank" rel="noreferrer">
          Share to X
        </a>
        <a className="gw-btn ghost" href={`${img(style)}&download=1`} download>
          Save image
        </a>
      </div>
      <button className="gw-btn mint" onClick={() => setMint(true)}>
        Mint soulbound · free
      </button>
      <div className="gw-links">
        <button onClick={onReplay}>↺ REPLAY</button>
        <Link href="/">READ ANOTHER →</Link>
      </div>
      {mint && (
        <div className="gw-sheet">
          <div className="gw-sheet-in">
            <div className="gw-end-top">
              <span>ISSUE 2026 · {r.tier.toUpperCase()}</span>
              <button onClick={() => setMint(false)}>CLOSE ✕</button>
            </div>
            <h3>Mint your issue</h3>
            <p>Soulbound, one per wallet per year. Free to mint, you only pay Base gas. Only the holder can mint their own issue.</p>
            <MintButton holder={r.address} />
          </div>
        </div>
      )}
    </div>
  );
}

function EmptyEnd({ onReplay }: { onReplay: () => void }) {
  return (
    <div className="gw-beat gw-notap">
      <div className="gw-copy">
        <div className="gw-label">NEXT</div>
        <p className="gw-payoff">Come back when there&apos;s a bag.</p>
        <p className="gw-lead">Bagbook reads Coinbase tokenized stocks on Base. Hold one for a day and this page fills in.</p>
      </div>
      <div className="gw-actions col">
        <Link className="gw-btn" href="/">
          Read another wallet →
        </Link>
        <button className="gw-btn ghost" onClick={onReplay}>
          ↺ Replay
        </button>
      </div>
    </div>
  );
}
