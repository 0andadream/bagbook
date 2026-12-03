"use client";
import { useEffect, useRef } from "react";
import type { Tier } from "@/lib/tiers";
import { TIER_COLORS, tierInk } from "@/lib/tiers";

export function HoloCard({
  tier,
  title,
  line,
  address,
  days,
  names,
}: {
  tier: Tier;
  title: string;
  line: string;
  address: string;
  days: number;
  names: number;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let raf = 0;
    const set = (x: number, y: number) => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        el.style.setProperty("--rx", `${y * -14}deg`);
        el.style.setProperty("--ry", `${x * 18}deg`);
        el.style.setProperty("--hx", `${50 + x * 40}%`);
        el.style.setProperty("--hy", `${50 + y * 40}%`);
      });
    };
    const move = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      set((e.clientX - r.left) / r.width * 2 - 1, (e.clientY - r.top) / r.height * 2 - 1);
    };
    const leave = () => set(0, 0);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerleave", leave);
    const orient = (e: DeviceOrientationEvent) => {
      const gx = Math.max(-1, Math.min(1, (e.gamma ?? 0) / 30));
      const gy = Math.max(-1, Math.min(1, (e.beta ?? 0) / 40));
      set(gx, gy);
    };
    window.addEventListener("deviceorientation", orient);
    return () => {
      cancelAnimationFrame(raf);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerleave", leave);
      window.removeEventListener("deviceorientation", orient);
    };
  }, []);

  return (
    <div className="holo-stage">
      <div className="holo-burst" aria-hidden>
        {Array.from({ length: 28 }, (_, i) => (
          <i key={i} style={{ ["--a" as string]: `${(i / 28) * 360}deg`, ["--d" as string]: `${0.04 * (i % 7)}s`, background: COLORS[i % COLORS.length] }} />
        ))}
      </div>
      <div ref={ref} className="holo-card" style={{ ["--tier" as string]: TIER_COLORS[tier], ["--tier-ink" as string]: tierInk(tier) }}>
        <div className="holo-foil" />
        <div className="holo-shine" />
        <div className="holo-inner">
          <div className="holo-top">
            <span>BAGBOOK</span>
            <span>ISSUE 2026</span>
          </div>
          <div className="holo-tier">{tier}</div>
          <div className="holo-copy">
            <h2 className="holo-title">{title}</h2>
            <p className="holo-line">{line}</p>
          </div>
          <div className="holo-stats">
            <b>{days}</b>
            <span>days in</span>
            <b>{names}</b>
            <span>names</span>
          </div>
          <div className="holo-serial">{address}</div>
        </div>
      </div>
    </div>
  );
}

const COLORS = ["#3EE8FF", "#F5C15A", "#FF5A2A", "#8B5CFF", "#FF3CAD", "#F4F0E8"];
