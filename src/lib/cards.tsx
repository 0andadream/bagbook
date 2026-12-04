// Server-rendered share cards (satori). Every multi-child div needs display:flex.
import type { CSSProperties, ReactNode } from "react";
import type { Recap } from "./recap";
import { TIER_COLORS, tierInk } from "./tiers";
import { PALETTE, avatarCells, composition, heatmap, pctText, presence, short, type CardStyle, type Theme } from "./story";

const INK = "#0B0B0B";
const PAPER = "#F3F1EA";
const SWATCH = ["lime", "pink", "lilac", "orange", "blue"] as const;

const D = (style: CSSProperties, children?: ReactNode) => <div style={{ display: "flex", ...style }}>{children}</div>;
const mono = (size: number, extra: CSSProperties = {}): CSSProperties => ({ fontFamily: "DMMono", fontWeight: 500, fontSize: size, letterSpacing: size * 0.14, ...extra });
const wide = (size: number, extra: CSSProperties = {}): CSSProperties => ({ fontFamily: "Wide", fontWeight: 900, fontSize: size, letterSpacing: -size * 0.045, lineHeight: 0.95, ...extra });
const grot = (size: number, extra: CSSProperties = {}): CSSProperties => ({ fontFamily: "Grot", fontWeight: 700, fontSize: size, lineHeight: 1.15, ...extra });

function colors(theme: Theme) {
  const rest = SWATCH.filter((s) => s !== theme);
  return { main: PALETTE[theme].bg, mainFg: PALETTE[theme].fg, a: PALETTE[rest[0]].bg, aFg: PALETTE[rest[0]].fg, b: PALETTE[rest[1]].bg, bFg: PALETTE[rest[1]].fg, c: PALETTE[rest[2]].bg, cFg: PALETTE[rest[2]].fg };
}

function Avatar({ address, size }: { address: string; size: number }) {
  const cells = avatarCells(address);
  const c = size / 4;
  return D(
    { width: size, height: size, borderRadius: size * 0.22, overflow: "hidden", flexWrap: "wrap" },
    cells.map((col, i) => <div key={i} style={{ display: "flex", width: c, height: c, background: col }} />),
  );
}

function Heat({ r, cell, gap, color, max = 99 }: { r: Recap; cell: number; gap: number; color: string; max?: number }) {
  const weeks = heatmap(r).slice(-max);
  const alpha = ["", "40", "80", "C0", ""];
  return D(
    { gap },
    weeks.map((w, x) =>
      D(
        { flexDirection: "column", gap, key: x } as CSSProperties,
        w.map((v, y) => (
          <div key={y} style={{ display: "flex", width: cell, height: cell, borderRadius: cell * 0.22, background: v < 0 ? "transparent" : v === 0 ? "#ffffff14" : `${color}${alpha[v]}` }} />
        )),
      ),
    ),
  );
}

function Spark({ r, h, color }: { r: Recap; h: number; color: string }) {
  const vals = (r.activity?.value ?? []).slice(-40);
  const max = Math.max(1, ...vals);
  return D(
    { alignItems: "flex-end", gap: 4, height: h, width: "100%" },
    vals.map((v, i) => <div key={i} style={{ display: "flex", flex: 1, height: Math.max(4, (v / max) * h), background: color, borderRadius: 3 }} />),
  );
}

function CompBar({ r, h, legend = 22, fg }: { r: Recap; h: number; legend?: number; fg: string }) {
  const comp = composition(r, 4);
  const cols = [PALETTE.lime.bg, PALETTE.pink.bg, PALETTE.lilac.bg, PALETTE.orange.bg, PALETTE.blue.bg];
  if (!comp.length) return D({ ...mono(legend), color: fg, opacity: 0.6 }, "NOTHING HELD RIGHT NOW");
  return D({ flexDirection: "column", gap: 14, width: "100%" }, [
    D({ height: h, width: "100%", borderRadius: h / 2, overflow: "hidden", key: "b" } as CSSProperties, comp.map((c, i) => <div key={i} style={{ display: "flex", width: `${c.share * 100}%`, height: "100%", background: cols[i] }} />)),
    D(
      { flexWrap: "wrap", gap: 22, key: "l" } as CSSProperties,
      comp.map((c, i) =>
        D({ alignItems: "center", gap: 8, ...mono(legend, { letterSpacing: 1 }), color: fg, key: i } as CSSProperties, [
          <div key="d" style={{ display: "flex", width: legend * 0.8, height: legend * 0.8, borderRadius: 4, background: cols[i] }} />,
          <span key="t">{`${c.ticker} ${c.share < 0.01 ? "<1" : Math.round(c.share * 100)}%`}</span>,
        ]),
      ),
    ),
  ]);
}

function Tile({ bg, fg, label, w, h, children, pad = 30 }: { bg: string; fg: string; label: string; w: number | string; h: number; children: ReactNode; pad?: number }) {
  return D({ flexDirection: "column", justifyContent: "space-between", width: w, height: h, background: bg, color: fg, borderRadius: 30, padding: pad }, [
    <div key="l" style={{ display: "flex", ...mono(22) }}>{label}</div>,
    <div key="c" style={{ display: "flex", flexDirection: "column" }}>{children}</div>,
  ]);
}

const bestOf = (r: Recap) => (r.best && r.best.pnlPct != null && r.best.pnlPct > 0 ? r.best : null);
const fit = (s: string, max: number, room: number) => Math.min(max, Math.floor(room / Math.max(1, s.length * 0.78)));

function pickTile(r: Recap) {
  const best = bestOf(r);
  if (best) return { label: "BEST PICK", big: `$${best.ticker}`, note: pctText(best.pnlPct) };
  if (r.diamond) return { label: "DIAMOND HANDS", big: `$${r.diamond.ticker}`, note: `${r.diamond.holdDays} days held` };
  return { label: "BEST PICK", big: "n/a", note: "no picks yet" };
}

/** 1080×1350 bento. */
function BentoPortrait({ r, theme }: { r: Recap; theme: Theme }) {
  const c = colors(theme);
  const W = 968;
  const pick = pickTile(r);
  const month = r.bestMonth && r.bestMonth.moves > 0 ? r.bestMonth.label : "n/a";
  return D({ width: "100%", height: "100%", background: INK, padding: 56, flexDirection: "column", gap: 22, color: "#fff" }, [
    D({ alignItems: "center", gap: 30, key: "h" } as CSSProperties, [
      <Avatar key="a" address={r.address} size={140} />,
      D({ flexDirection: "column", gap: 12, key: "t" } as CSSProperties, [
        <div key="1" style={{ display: "flex", ...wide(92) }}>My 2026</div>,
        D({ alignItems: "center", gap: 18, key: "2" } as CSSProperties, [
          <div key="n" style={{ display: "flex", ...mono(26, { letterSpacing: 1 }) }}>{r.basename ?? short(r.address)}</div>,
          <div key="p" style={{ display: "flex", ...mono(20, { letterSpacing: 2 }), background: c.main, color: c.mainFg, borderRadius: 99, padding: "8px 16px" }}>{`IN ${Math.round(presence(r) * 100)}% OF DAYS`}</div>,
        ]),
      ]),
    ]),
    D({ gap: 20, key: "r1" } as CSSProperties, [
      <Tile key="a" bg={c.main} fg={c.mainFg} label="DAYS IN THE MARKET" w={584} h={330}>
        <div style={{ display: "flex", ...wide(170), marginBottom: 18 }}>{String(r.daysInMarket)}</div>
        <Spark r={r} h={56} color={c.mainFg} />
      </Tile>,
      <Tile key="b" bg={c.a} fg={c.aFg} label="STREAK" w={W - 604} h={330}>
        <div style={{ display: "flex", ...wide(130) }}>{String(r.streak.days)}</div>
        <div style={{ display: "flex", ...grot(30), marginTop: 10 }}>days in a row</div>
      </Tile>,
    ]),
    D({ gap: 20, key: "r2" } as CSSProperties, [
      <Tile key="a" bg={c.b} fg={c.bFg} label={pick.label} w={(W - 40) / 3} h={230}>
        <div style={{ display: "flex", ...wide(fit(pick.big, 56, 260)) }}>{pick.big}</div>
        <div style={{ display: "flex", ...grot(28), marginTop: 10 }}>{pick.note}</div>
      </Tile>,
      <Tile key="b" bg={c.c} fg={c.cFg} label="BUSIEST MONTH" w={(W - 40) / 3} h={230}>
        <div style={{ display: "flex", ...wide(fit(month, 52, 260)) }}>{month}</div>
      </Tile>,
      <Tile key="c" bg={TIER_COLORS[r.tier]} fg={tierInk(r.tier)} label="TIER" w={(W - 40) / 3} h={230}>
        <div style={{ display: "flex", ...wide(fit(r.tier, 56, 260)) }}>{r.tier}</div>
        <div style={{ display: "flex", ...grot(22), marginTop: 10 }}>{r.persona.title.replace(/^The /, "")}</div>
      </Tile>,
    ]),
    D({ flexDirection: "column", gap: 16, marginTop: 8, key: "c" } as CSSProperties, [
      D({ justifyContent: "space-between", alignItems: "flex-end", key: "h" } as CSSProperties, [
        <div key="l" style={{ display: "flex", ...mono(22) }}>{`THE BAG · ${r.heldNow} ${r.heldNow === 1 ? "NAME" : "NAMES"}`}</div>,
        <div key="r" style={{ display: "flex", ...wide(30, { fontWeight: 800 }) }}>{`${r.names} held this year`}</div>,
      ]),
      <CompBar key="b" r={r} h={30} fg="#fff" />,
    ]),
    D({ flex: 1, key: "sp" } as CSSProperties),
    <div key="al" style={{ display: "flex", ...mono(22) }}>ACTIVITY · SINCE AUG 12</div>,
    D({ justifyContent: "space-between", alignItems: "flex-end", key: "f" } as CSSProperties, [
      <Heat key="h" r={r} cell={27} gap={6} color={c.main} max={19} />,
      D({ flexDirection: "column", alignItems: "flex-end", gap: 10, key: "u" } as CSSProperties, [
        <div key="1" style={{ display: "flex", ...mono(22, { letterSpacing: 2 }) }}>bagbook.up.railway.app</div>,
        <div key="2" style={{ display: "flex", ...mono(18), opacity: 0.6 }}>BUILT ON BASE</div>,
      ]),
    ]),
  ]);
}

/** 1200×630 bento for link previews. */
function BentoOG({ r, theme }: { r: Recap; theme: Theme }) {
  const c = colors(theme);
  const pick = pickTile(r);
  const month = r.bestMonth && r.bestMonth.moves > 0 ? r.bestMonth.label : "n/a";
  return D({ width: "100%", height: "100%", background: INK, padding: 40, gap: 36, color: "#fff" }, [
    D({ flexDirection: "column", width: 400, key: "l" } as CSSProperties, [
      D({ alignItems: "center", gap: 20, key: "a" } as CSSProperties, [
        <Avatar key="a" address={r.address} size={100} />,
        <div key="p" style={{ display: "flex", ...mono(18, { letterSpacing: 1 }), background: "#fff", color: INK, borderRadius: 99, padding: "8px 14px" }}>{`In ${Math.round(presence(r) * 100)}% of days`}</div>,
      ]),
      <div key="t" style={{ display: "flex", flexDirection: "column", ...wide(96), marginTop: 26 }}>
        <span>My</span>
        <span>2026</span>
      </div>,
      <div key="n" style={{ display: "flex", ...mono(22, { letterSpacing: 1 }), marginTop: 18 }}>{r.basename ?? short(r.address)}</div>,
      D({ flex: 1, key: "s" } as CSSProperties),
      <Heat key="h" r={r} cell={14} gap={4} color={c.main} max={18} />,
      D({ alignItems: "center", gap: 14, marginTop: 22, key: "f" } as CSSProperties, [
        <div key="d" style={{ display: "flex", width: 18, height: 18, borderRadius: 5, background: "#fff" }} />,
        <div key="u" style={{ display: "flex", ...mono(20, { letterSpacing: 1 }) }}>bagbook.up.railway.app</div>,
      ]),
    ]),
    D({ flexDirection: "column", flex: 1, gap: 16, key: "r" } as CSSProperties, [
      D({ gap: 16, key: "1" } as CSSProperties, [
        <Tile key="a" bg={c.main} fg={c.mainFg} label="DAYS IN THE MARKET" w={404} h={206} pad={22}>
          <div style={{ display: "flex", ...wide(100), marginBottom: 10 }}>{String(r.daysInMarket)}</div>
          <Spark r={r} h={28} color={c.mainFg} />
        </Tile>,
        <Tile key="b" bg={c.a} fg={c.aFg} label="STREAK" w={264} h={206} pad={22}>
          <div style={{ display: "flex", ...wide(84) }}>{String(r.streak.days)}</div>
          <div style={{ display: "flex", ...grot(22), marginTop: 6 }}>days in a row</div>
        </Tile>,
      ]),
      D({ gap: 16, key: "2" } as CSSProperties, [
        <Tile key="a" bg={c.b} fg={c.bFg} label={pick.label} w={240} h={150} pad={20}>
          <div style={{ display: "flex", ...wide(fit(pick.big, 40, 200)) }}>{pick.big}</div>
          <div style={{ display: "flex", ...grot(20), marginTop: 4 }}>{pick.note}</div>
        </Tile>,
        <Tile key="b" bg={c.c} fg={c.cFg} label="BUSIEST MONTH" w={212} h={150} pad={20}>
          <div style={{ display: "flex", ...wide(fit(month, 36, 175)) }}>{month}</div>
        </Tile>,
        <Tile key="c" bg={TIER_COLORS[r.tier]} fg={tierInk(r.tier)} label="TIER" w={200} h={150} pad={20}>
          <div style={{ display: "flex", ...wide(fit(r.tier, 40, 165)) }}>{r.tier}</div>
        </Tile>,
      ]),
      D({ flexDirection: "column", gap: 12, marginTop: 10, key: "3" } as CSSProperties, [
        D({ justifyContent: "space-between", alignItems: "flex-end", key: "h" } as CSSProperties, [
          <div key="l" style={{ display: "flex", ...mono(18) }}>THE BAG</div>,
          <div key="r" style={{ display: "flex", ...wide(26, { fontWeight: 800 }) }}>{`${r.tier} · ${r.persona.title.replace(/^The /, "")}`}</div>,
        ]),
        <CompBar key="b" r={r} h={22} legend={17} fg="#fff" />,
      ]),
    ]),
  ]);
}

function Poster({ r, theme }: { r: Recap; theme: Theme }) {
  const bg = PALETTE[theme].bg;
  const fg = PALETTE[theme].fg;
  const pick = pickTile(r);
  const rows: [string, string][] = [
    [pick.label, `${pick.big}  ${pick.note}`],
    ["DIAMOND HANDS", r.diamond ? `$${r.diamond.ticker}  ${r.diamond.holdDays}D` : "n/a"],
    ["MOVES", `${r.moves.total}  (${r.moves.buys} adds)`],
    ["TIER", r.tier],
  ];
  return D({ width: "100%", height: "100%", background: bg, color: fg, padding: 64, flexDirection: "column", position: "relative", overflow: "hidden" }, [
    <div key="t1" style={{ display: "flex", position: "absolute", right: 70, top: 600, width: 190, height: 190, borderRadius: 56, background: TIER_COLORS[r.tier], transform: "rotate(14deg)", boxShadow: `14px 14px 0 ${INK}` }} />,
    <div key="t2" style={{ display: "flex", position: "absolute", right: 250, top: 560, width: 64, height: 64, borderRadius: 22, background: INK, transform: "rotate(-18deg)" }} />,
    D({ justifyContent: "space-between", key: "h" } as CSSProperties, [
      <div key="a" style={{ display: "flex", ...mono(24) }}>BAGBOOK · ISSUE 2026</div>,
      <div key="b" style={{ display: "flex", ...mono(24) }}>{r.basename ?? short(r.address)}</div>,
    ]),
    <div key="big" style={{ display: "flex", ...wide(360, { lineHeight: 0.85 }), marginTop: 170 }}>{String(r.daysInMarket)}</div>,
    <div key="cap" style={{ display: "flex", ...wide(54, { fontWeight: 800 }), marginTop: 14 }}>days in the market.</div>,
    <div key="sub" style={{ display: "flex", ...grot(32), marginTop: 14, maxWidth: 640 }}>{`${r.persona.title}. ${r.names} ${r.names === 1 ? "name" : "names"}, longest run ${r.streak.days} days.`}</div>,
    D({ flex: 1, key: "s" } as CSSProperties),
    D(
      { flexDirection: "column", key: "rows" } as CSSProperties,
      rows.map(([k, v], i) =>
        D({ justifyContent: "space-between", alignItems: "center", borderTop: `5px solid ${fg}`, padding: "18px 0", key: i } as CSSProperties, [
          <div key="k" style={{ display: "flex", ...mono(22) }}>{k}</div>,
          <div key="v" style={{ display: "flex", ...wide(38, { fontWeight: 800 }) }}>{v}</div>,
        ]),
      ),
    ),
    D({ justifyContent: "space-between", borderTop: `5px solid ${fg}`, paddingTop: 18, key: "f" } as CSSProperties, [
      <div key="a" style={{ display: "flex", ...mono(20, { letterSpacing: 2 }) }}>bagbook.up.railway.app</div>,
      <div key="b" style={{ display: "flex", ...mono(20) }}>BUILT ON BASE</div>,
    ]),
  ]);
}

function Ticket({ r, theme }: { r: Recap; theme: Theme }) {
  const acc = PALETTE[theme].bg;
  const accFg = PALETTE[theme].fg;
  const pick = pickTile(r);
  const rows: [string, string][] = [
    ["HOLDER", r.basename ?? short(r.address)],
    ["DAYS IN", String(r.daysInMarket)],
    ["STREAK", `${r.streak.days} days`],
    ["MOVES", String(r.moves.total)],
    [pick.label, `${pick.big} ${pick.note}`],
    ["THE BAG", `${r.heldNow} held now · ${r.names} this year`],
  ];
  const hex = r.address.slice(2).toLowerCase();
  const bars = Array.from(hex).map((ch) => parseInt(ch, 16));
  return D({ width: "100%", height: "100%", background: INK, padding: "70px 90px", alignItems: "center", justifyContent: "center" }, [
    D({ flexDirection: "column", width: 900, height: 1210, background: PAPER, color: INK, borderRadius: 40, overflow: "hidden", position: "relative", key: "t" } as CSSProperties, [
      D({ background: acc, color: accFg, padding: "34px 50px", justifyContent: "space-between", alignItems: "center", key: "h" } as CSSProperties, [
        <div key="a" style={{ display: "flex", ...mono(24) }}>ADMIT ONE · ISSUE 2026</div>,
        <div key="b" style={{ display: "flex", ...mono(24) }}>{`NO. ${hex.slice(0, 4).toUpperCase()}`}</div>,
      ]),
      D({ flexDirection: "column", padding: "40px 50px 0", key: "b" } as CSSProperties, [
        <div key="t" style={{ display: "flex", ...wide(112) }}>Bagbook</div>,
        <div key="s" style={{ display: "flex", ...grot(32), marginTop: 12 }}>A year of tokenized stocks on Base.</div>,
        D(
          { flexDirection: "column", marginTop: 36, key: "r" } as CSSProperties,
          rows.map(([k, v], i) =>
            D({ justifyContent: "space-between", alignItems: "center", borderBottom: `3px dashed ${INK}40`, padding: "17px 0", key: i } as CSSProperties, [
              <div key="k" style={{ display: "flex", ...mono(22) }}>{k}</div>,
              <div key="v" style={{ display: "flex", ...wide(32, { fontWeight: 800 }) }}>{v}</div>,
            ]),
          ),
        ),
      ]),
      D({ flex: 1, key: "s" } as CSSProperties),
      D({ alignItems: "center", position: "relative", height: 40, key: "perf" } as CSSProperties, [
        <div key="l" style={{ display: "flex", position: "absolute", left: -30, width: 60, height: 60, borderRadius: 99, background: INK }} />,
        <div key="m" style={{ display: "flex", width: "100%", margin: "0 46px", borderTop: `4px dashed ${INK}60` }} />,
        <div key="r" style={{ display: "flex", position: "absolute", right: -30, width: 60, height: 60, borderRadius: 99, background: INK }} />,
      ]),
      D({ padding: "26px 50px 40px", justifyContent: "space-between", alignItems: "flex-end", key: "stub" } as CSSProperties, [
        D({ flexDirection: "column", gap: 10, key: "a" } as CSSProperties, [
          <div key="1" style={{ display: "flex", ...mono(20) }}>TIER</div>,
          <div key="2" style={{ display: "flex", ...wide(64), background: TIER_COLORS[r.tier], color: tierInk(r.tier), padding: "10px 24px", borderRadius: 20 }}>{r.tier}</div>,
        ]),
        D({ flexDirection: "column", alignItems: "flex-end", gap: 10, key: "b" } as CSSProperties, [
          D({ alignItems: "flex-end", gap: 3, height: 90, key: "bc" } as CSSProperties, bars.map((b, i) => <div key={i} style={{ display: "flex", width: 2 + (b % 4) * 2, height: i % 7 === 0 ? 90 : 76, background: INK }} />)),
          <div key="u" style={{ display: "flex", ...mono(18, { letterSpacing: 2 }) }}>bagbook.up.railway.app</div>,
        ]),
      ]),
    ]),
  ]);
}

export function storyCard(r: Recap, style: CardStyle, theme: Theme, og: boolean) {
  if (og) return { node: <BentoOG r={r} theme={theme} />, width: 1200, height: 630 };
  const node = style === "poster" ? <Poster r={r} theme={theme} /> : style === "ticket" ? <Ticket r={r} theme={theme} /> : <BentoPortrait r={r} theme={theme} />;
  return { node, width: 1080, height: 1350 };
}
