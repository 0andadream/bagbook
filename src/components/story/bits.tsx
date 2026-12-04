"use client";
import { createContext, useContext, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { avatarCells } from "@/lib/story";

/** 0 = teaser, 1 = number, 2 = payoff. Still renders read 2. */
export const PhaseCtx = createContext(2);
export const usePhase = () => useContext(PhaseCtx);
export const StillCtx = createContext(false);

const ease = (t: number) => 1 - Math.pow(1 - t, 3);

export function Count({ to, format = (v) => Math.round(v).toLocaleString("en-US"), ms = 1300, onTick }: { to: number; format?: (v: number) => string; ms?: number; onTick?: () => void }) {
  const still = useContext(StillCtx);
  const [v, setV] = useState(still ? to : 0);
  const last = useRef("");
  useEffect(() => {
    if (still) return;
    let raf = 0;
    const t0 = performance.now();
    const step = (now: number) => {
      const k = Math.min(1, (now - t0) / ms);
      const val = to * ease(k);
      setV(val);
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [to, ms, still]);
  const s = format(still ? to : v);
  useEffect(() => {
    if (onTick && s !== last.current && last.current) onTick();
    last.current = s;
  }, [s, onTick]);
  return <>{s}</>;
}

/** A tilted rounded square with a hard offset shadow, the deck's main decoration. */
export function Tile({ x, y, s, r, c, d = 0, kind = "pop", children, style }: { x: string; y: string; s: number; r: number; c: string; d?: number; kind?: "pop" | "slide" | "drop"; children?: ReactNode; style?: CSSProperties }) {
  return (
    <span
      className={`gw-tile gw-${kind}`}
      style={{ left: x, top: y, width: `${s}cqw`, height: `${s}cqw`, background: c, ["--r" as string]: `${r}deg`, animationDelay: `${d}ms`, ...style }}
    >
      {children}
    </span>
  );
}

export function Avatar({ address, size = 30 }: { address: string; size?: number }) {
  const cells = avatarCells(address);
  return (
    <span className="gw-avatar" style={{ width: `${size}cqw`, height: `${size}cqw` }}>
      {cells.map((c, i) => (
        <i key={i} style={{ background: c }} />
      ))}
    </span>
  );
}

export function Sparkle({ x, y, s, d = 0, c = "currentColor" }: { x: string; y: string; s: number; d?: number; c?: string }) {
  return (
    <svg className="gw-sparkle" viewBox="0 0 24 24" style={{ left: x, top: y, width: `${s}cqw`, height: `${s}cqw`, animationDelay: `${d}ms`, color: c }} aria-hidden>
      <path d="M12 0c.9 6.6 5.4 11.1 12 12-6.6.9-11.1 5.4-12 12-.9-6.6-5.4-11.1-12-12C6.6 11.1 11.1 6.6 12 0Z" fill="currentColor" />
    </svg>
  );
}

export function Eq({ on }: { on: boolean }) {
  return (
    <span className={`gw-eq${on ? " on" : ""}`} aria-hidden>
      <i />
      <i />
      <i />
      <i />
    </span>
  );
}
