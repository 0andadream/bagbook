"use client";
import type { CSSProperties, ReactNode } from "react";
import type { Recap } from "@/lib/recap";
import { TIER_COLORS, TIER_RULES, tierInk } from "@/lib/tiers";
import { usd } from "@/lib/format";
import { PALETTE, composition, dayLabel, displayName, heatmap, pctText, presence, recentDays, roast, short, type Swatch } from "@/lib/story";
import { Avatar, Count, Sparkle, Tile, usePhase } from "./bits";

export type SlideDef = { id: string; swatch: Swatch; ms: number; sting?: boolean; node: ReactNode };

const C = { lime: "#D6FF3B", pink: "#FF4FA8", blue: "#2F3BFF", orange: "#FF6A1A", lilac: "#C9B6FF", ink: "#0B0B0B", paper: "#F3F1EA", green: "#3BD65C" };
const heroSize = (len: number, max = 32, k = 0.74) => `${Math.min(max, 84 / Math.max(1, len * k))}cqw`;

function Beat(props: {
  label: string;
  tease: string;
  lead: ReactNode;
  hero: ReactNode;
  heroLen: number;
  heroMax?: number;
  word?: boolean;
  payoff: ReactNode;
  foot?: ReactNode;
  visual?: ReactNode;
  back?: ReactNode;
  decor?: ReactNode;
}) {
  const p = usePhase();
  return (
    <div className="gw-beat">
      {props.back && <div className="gw-back">{props.back}</div>}
      {props.decor && <div className="gw-decor">{props.decor}</div>}
      <div className="gw-copy">
        <div className="gw-label">{props.label}</div>
        <p className="gw-lead" key={p === 0 ? "t" : "l"}>
          {p === 0 ? props.tease : props.lead}
        </p>
        {p >= 1 && (
          <div className="gw-hero" style={{ fontSize: heroSize(props.heroLen, props.heroMax, props.word ? 0.92 : 0.74) }}>
            {props.hero}
          </div>
        )}
        {p >= 2 && <p className="gw-payoff">{props.payoff}</p>}
      </div>
      <div className="gw-visual">{p >= 2 && props.visual}</div>
      {props.foot && <div className="gw-foot">{props.foot}</div>}
    </div>
  );
}

const plus = (v: number) => pctText(v / 100);

function Squares({ days }: { days: number[] }) {
  return (
    <div className="gw-squares-wrap">
      <div className="gw-mini">LAST {days.length} DAYS</div>
      <div className="gw-squares">
        {days.map((h, i) => (
          <i key={i} className={h ? "on" : ""} style={{ animationDelay: `${i * 60}ms` }} />
        ))}
      </div>
    </div>
  );
}

function Months({ r }: { r: Recap }) {
  const max = Math.max(1, ...r.months.map((m) => m.moves));
  return (
    <div className="gw-bars">
      {r.months.map((m, i) => {
        const best = r.bestMonth?.key === m.key;
        return (
          <div key={m.key} className={`gw-bar${best ? " best" : ""}`}>
            <span className="gw-bar-n">{m.moves || ""}</span>
            <i style={{ height: `${Math.max(3, (m.moves / max) * 100)}%`, animationDelay: `${i * 90}ms` }} />
            <span className="gw-bar-l">{m.short.toUpperCase()}</span>
          </div>
        );
      })}
    </div>
  );
}

function Stack({ r }: { r: Recap }) {
  const list = [...r.positions].sort((a, b) => b.holdDays - a.holdDays).slice(0, 5);
  return (
    <div className="gw-stack">
      {list.map((p, i) => (
        <div key={p.ticker} className={p.ticker === r.diamond?.ticker ? "on" : ""} style={{ animationDelay: `${i * 90}ms` }}>
          <span>{p.ticker}</span>
          <em>{p.holdDays}D</em>
        </div>
      ))}
    </div>
  );
}

function Ranked({ r }: { r: Recap }) {
  const rows = composition(r, 5);
  return (
    <div className="gw-ranked">
      {rows.map((c, i) => (
        <div key={c.ticker} className={i === 0 ? "win" : ""} style={{ animationDelay: `${i * 110}ms` }}>
          <b>{c.ticker.startsWith("+") ? "··" : String(i + 1).padStart(2, "0")}</b>
          <span>{c.ticker.startsWith("+") ? c.ticker.split(" ")[0] : c.ticker}</span>
          <i>
            <u style={{ width: `${Math.max(2, c.share * 100)}%`, animationDelay: `${200 + i * 110}ms` }} />
          </i>
          <em>
            {c.share < 0.001 ? "<0.1%" : <Count to={c.share * 100} format={(v) => `${v.toFixed(v >= 10 ? 0 : 1)}%`} ms={1100} />}
          </em>
        </div>
      ))}
    </div>
  );
}

function Marquee({ words }: { words: string[] }) {
  const row = Array.from({ length: 6 }, () => words).flat();
  return (
    <div className="gw-marquee">
      {[0, 1, 2, 3, 4].map((k) => (
        <div key={k} className={k % 2 ? "rev" : ""}>
          {[...row, ...row].map((w, i) => (
            <span key={i}>{w}</span>
          ))}
        </div>
      ))}
    </div>
  );
}

function Sparkles({ c }: { c: string }) {
  const pts: [string, string, number, number][] = [
    ["8%", "14%", 7, 0],
    ["78%", "10%", 10, 200],
    ["66%", "30%", 5, 500],
    ["12%", "62%", 6, 350],
    ["84%", "58%", 8, 120],
    ["40%", "84%", 6, 650],
    ["90%", "86%", 4, 420],
  ];
  return (
    <>
      {pts.map(([x, y, s, d], i) => (
        <Sparkle key={i} x={x} y={y} s={s} d={d} c={c} />
      ))}
    </>
  );
}

export function Bento({ r, animate = true }: { r: Recap; animate?: boolean }) {
  const comp = composition(r, 4);
  const weeks = heatmap(r);
  const vals = r.activity?.value ?? [];
  const tail = vals.slice(-42);
  const vmax = Math.max(1, ...tail);
  const segColors = [C.lime, C.pink, C.blue, C.orange, C.lilac];
  const best = r.best && r.best.pnlPct != null && r.best.pnlPct > 0 ? r.best : null;
  const st = (i: number): CSSProperties => (animate ? { animationDelay: `${120 + i * 110}ms` } : {});
  return (
    <div className={`gw-bento${animate ? " anim" : ""}`}>
      <div className="gw-bento-head" style={st(0)}>
        <Avatar address={r.address} size={13} />
        <div>
          <div className="gw-bento-title">My 2026</div>
          <div className="gw-mini">{r.basename ?? short(r.address)}</div>
        </div>
        <span className="gw-pill">IN {Math.round(presence(r) * 100)}% OF DAYS</span>
      </div>
      <div className="gw-bento-grid">
        <div className="gt lime w4" style={st(1)}>
          <div className="gw-mini">DAYS IN THE MARKET</div>
          <div className="gt-big">{r.daysInMarket}</div>
          <div className="gt-spark">
            {tail.map((v, i) => (
              <i key={i} style={{ height: `${Math.max(4, (v / vmax) * 100)}%` }} />
            ))}
          </div>
        </div>
        <div className="gt pink w2" style={st(2)}>
          <div className="gw-mini">STREAK</div>
          <div className="gt-big sm">{r.streak.days}</div>
          <div className="gw-mini">DAYS IN A ROW</div>
        </div>
        <div className="gt ink w3" style={st(3)}>
          <div className="gw-mini">{best ? "BEST PICK" : "DIAMOND HANDS"}</div>
          <div className="gt-mid">${(best ?? r.diamond)?.ticker ?? "n/a"}</div>
          <div className="gt-note">{best ? pctText(best.pnlPct) : `${r.diamond?.holdDays ?? 0} days held`}</div>
        </div>
        <div className="gt w3" style={{ ...st(4), background: TIER_COLORS[r.tier], color: tierInk(r.tier) }}>
          <div className="gw-mini">TIER</div>
          <div className="gt-mid">{r.tier}</div>
          <div className="gt-note">{r.persona.title.replace(/^The /, "")}</div>
        </div>
        {comp.length > 0 && (
          <div className="gt paper w6" style={st(5)}>
            <div className="gw-mini">THE BAG · {r.heldNow} NAMES</div>
            <div className="gt-comp">
              {comp.map((c, i) => (
                <i key={c.ticker} style={{ width: `${c.share * 100}%`, background: segColors[i % segColors.length] }} />
              ))}
            </div>
            <div className="gt-legend">
              {comp.map((c, i) => (
                <span key={c.ticker}>
                  <i style={{ background: segColors[i % segColors.length] }} />
                  {c.ticker} {c.share < 0.01 ? "<1" : Math.round(c.share * 100)}%
                </span>
              ))}
            </div>
          </div>
        )}
        <div className="gt lilac w6" style={st(6)}>
          <div className="gw-mini">ACTIVITY · SINCE AUG 12</div>
          <div className="gt-heat">
            {weeks.map((w, x) => (
              <div key={x}>
                {w.map((v, y) => (
                  <i key={y} className={`h${v}`} />
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className="gw-bento-foot" style={st(7)}>
        <span>BAGBOOK.UP.RAILWAY.APP</span>
        <span>BUILT ON BASE</span>
      </div>
    </div>
  );
}

export function buildSlides(r: Recap, ui: { end: ReactNode; emptyEnd: ReactNode }): SlideDef[] {
  const name = displayName(r);
  const s: SlideDef[] = [];

  s.push({
    id: "cover",
    swatch: "lime",
    ms: 0,
    node: (
      <div className="gw-beat gw-cover">
        <div className="gw-decor">
          <Tile x="60%" y="63%" s={28} r={14} c={C.pink} d={100} />
          <Tile x="10%" y="76%" s={15} r={-12} c={C.blue} d={260} kind="slide" />
          <Tile x="84%" y="54%" s={9} r={24} c={C.ink} d={420} kind="drop" />
        </div>
        <div className="gw-copy">
          <div className="gw-label">BAGBOOK · ONCHAIN STOCKS ON BASE</div>
          <div className="gw-yr">
            <span>20/</span>
            <span>26</span>
          </div>
          <p className="gw-payoff">Your bag&apos;s year is ready.</p>
        </div>
        <div className="gw-foot gw-cta">
          <span>TAP</span>
          <span className="gw-arrowpill">→</span>
        </div>
      </div>
    ),
  });

  if (r.names === 0) {
    s.push({
      id: "empty",
      swatch: "paper",
      ms: 9000,
      node: (
        <Beat
          label="NOTHING HERE YET"
          tease="We read every daily snapshot since Aug 12…"
          lead={`${short(r.address)} held`}
          hero={<Count to={0} />}
          heroLen={1}
          payoff="tokenized stocks. Blank pages. Every bag starts somewhere."
          decor={<Tile x="66%" y="58%" s={24} r={-8} c={C.pink} kind="drop" />}
          foot="DAILY 00:00 UTC SNAPSHOTS · BASE"
        />
      ),
    });
    s.push({ id: "end", swatch: "black", ms: 0, node: ui.emptyEnd });
    return s;
  }

  s.push({
    id: "hello",
    swatch: "green",
    ms: 7000,
    node: (
      <div className="gw-beat">
        <div className="gw-decor">
          <span className="gw-avatar-tile gw-pop" style={{ ["--r" as string]: "-8deg" }}>
            <Avatar address={r.address} size={34} />
          </span>
          <Tile x="70%" y="62%" s={12} r={18} c={C.lime} d={300} />
        </div>
        <div className="gw-copy gw-hello">
          <div className="gw-label">HELLO</div>
          <HelloLine name={name} />
        </div>
        <div className="gw-foot">
          <span>{short(r.address)}</span>
          <span>2026 EDITION</span>
        </div>
      </div>
    ),
  });

  s.push({
    id: "days",
    swatch: "blue",
    ms: 8500,
    node: (
      <Beat
        label="DAYS IN THE MARKET"
        tease="Since the first stock landed in your wallet…"
        lead="You held at least one stock on"
        hero={<Count to={r.daysInMarket} />}
        heroLen={String(r.daysInMarket).length}
        payoff={`days. Longest run: ${r.streak.days} in a row.`}
        visual={<Squares days={recentDays(r, 12)} />}
        decor={<Tile x="74%" y="50%" s={14} r={12} c={C.lime} d={200} />}
        foot={
          <>
            <span>SINCE {dayLabel(r.firstHold)}</span>
            <span>00:00 UTC SNAPSHOTS</span>
          </>
        }
      />
    ),
  });

  if (r.diamond && r.diamond.holdDays > 0) {
    const d = r.diamond;
    s.push({
      id: "diamond",
      swatch: "lilac",
      ms: 8500,
      node: (
        <Beat
          label="DIAMOND HANDS"
          tease="One name you never let go of…"
          lead={`You held $${d.ticker} for`}
          hero={<Count to={d.holdDays} />}
          heroLen={String(d.holdDays).length}
          payoff={d.holdingNow ? "days straight. Still holding." : "days straight. No flinch."}
          visual={<Stack r={r} />}
          decor={<Tile x="74%" y="44%" s={14} r={-14} c={C.ink} d={200} kind="slide" />}
          foot={<span>LONGEST UNBROKEN DAILY RUN</span>}
        />
      ),
    });
  }

  if (r.moves.total > 0) {
    s.push({
      id: "moves",
      swatch: "pink",
      ms: 8500,
      node: (
        <Beat
          label="MOVES"
          tease="You weren't just sitting there…"
          lead="Your bag changed shape"
          hero={<Count to={r.moves.total} />}
          heroLen={String(r.moves.total).length}
          payoff={`times. ${r.moves.buys} adds, ${r.moves.sells} trims.`}
          back={<Marquee words={["BUY", "HOLD", "TRIM", "HOLD"]} />}
          foot={<span>COUNTED FROM DAILY SNAPSHOTS</span>}
        />
      ),
    });
  }

  if (r.bestMonth && r.bestMonth.moves > 0) {
    const m = r.bestMonth;
    s.push({
      id: "month",
      swatch: "orange",
      ms: 8500,
      node: (
        <Beat
          label="BUSIEST MONTH"
          tease="One month you couldn't stay away…"
          lead="Your busiest month was"
          hero={<span className="gw-word">{m.label}</span>}
          heroLen={m.label.length}
          heroMax={22}
          word
          payoff={`${m.moves} moves in ${m.short}. Peak bag energy.`}
          visual={<Months r={r} />}
          decor={<Tile x="78%" y="44%" s={11} r={-18} c={C.lime} d={160} />}
          foot={<span>MONTHS IN UTC</span>}
        />
      ),
    });
  }

  if (r.best && r.best.pnlPct != null && r.best.pnlPct > 0) {
    const b = r.best;
    s.push({
      id: "best",
      swatch: "black",
      ms: 8500,
      node: (
        <Beat
          label="BEST PICK"
          tease="One pick carried the whole bag…"
          lead={`$${b.ticker} ran`}
          hero={<Count to={b.pnlPct! * 100} format={plus} />}
          heroLen={plus(b.pnlPct! * 100).length}
          payoff={`on your money. ${b.name.replace(/\s*\(.*\)$/, "")} did the heavy lifting.`}
          back={<Sparkles c={C.lime} />}
          foot={<span>APPROX. FROM DAILY CLOSES</span>}
        />
      ),
    });
  }

  if (r.worst && r.worst.pnlPct != null) {
    const w = r.worst;
    s.push({
      id: "worst",
      swatch: "paper",
      ms: 8500,
      node: (
        <Beat
          label="THE ONE THAT HURT"
          tease="And then there's this one…"
          lead={`$${w.ticker} went`}
          hero={<Count to={w.pnlPct! * 100} format={plus} />}
          heroLen={plus(w.pnlPct! * 100).length}
          payoff={roast(w, r.address)}
          decor={
            <>
              <Tile x="62%" y="62%" s={22} r={-24} c={C.pink} d={150} kind="drop" />
              <Tile x="82%" y="74%" s={9} r={30} c={C.ink} d={320} kind="drop" />
            </>
          }
          foot={<span>APPROX. FROM DAILY CLOSES</span>}
        />
      ),
    });
  }

  const comp = composition(r, 5);
  if (r.heldNow > 0 && comp.length) {
    s.push({
      id: "bag",
      swatch: "lime",
      ms: 9000,
      node: (
        <Beat
          label="THE BAG TODAY"
          tease="So what's actually in there…"
          lead={`$${comp[0].ticker} is`}
          hero={<Count to={comp[0].share * 100} format={(v) => `${Math.round(v)}%`} />}
          heroLen={`${Math.round(comp[0].share * 100)}%`.length}
          payoff={`of your book, across ${r.heldNow} ${r.heldNow === 1 ? "name" : "names"}.`}
          visual={<Ranked r={r} />}
          foot={
            <>
              <span>BOOK ≈ {usd(r.bookValueUsd)}</span>
              <span>LIVE PRICES</span>
            </>
          }
        />
      ),
    });
  }

  s.push({
    id: "tier",
    swatch: "black",
    ms: 9000,
    sting: true,
    node: <TierSlide r={r} />,
  });

  s.push({
    id: "bento",
    swatch: "black",
    ms: 11000,
    node: (
      <div className="gw-beat gw-bento-slide">
        <Bento r={r} />
      </div>
    ),
  });

  s.push({ id: "end", swatch: "black", ms: 0, node: ui.end });
  return s;
}

function HelloLine({ name }: { name: string }) {
  const p = usePhase();
  return (
    <>
      <p className="gw-lead" key={p === 0 ? "a" : "b"}>
        {p === 0 ? "Let's see who we've got…" : "Hey,"}
      </p>
      {p >= 1 && <div className="gw-hello-name" style={{ fontSize: heroSize(name.length + 1, 16, 0.92) }}>{name}.</div>}
      {p >= 2 && <p className="gw-payoff">Let&apos;s open your book.</p>}
    </>
  );
}

function TierSlide({ r }: { r: Recap }) {
  const p = usePhase();
  const pct = Math.round(presence(r) * 100);
  return (
    <div className="gw-beat">
      <div className="gw-back">
        <Sparkles c={TIER_COLORS[r.tier]} />
      </div>
      <div className="gw-copy">
        <div className="gw-label">YOUR TIER</div>
        <p className="gw-lead" key={p === 0 ? "t" : "l"}>
          {p === 0 ? "All of that adds up to…" : "You're a"}
        </p>
        {p >= 1 && (
          <div className="gw-tierblock gw-pop" style={{ background: TIER_COLORS[r.tier], color: tierInk(r.tier), ["--r" as string]: "-6deg" }}>
            <span style={{ fontSize: heroSize(r.tier.length + 2, 16, 0.92) }}>{r.tier}</span>
          </div>
        )}
        {p >= 2 && (
          <>
            <p className="gw-payoff">{r.persona.title}.</p>
            <span className="gw-pill gw-rise">IN THE MARKET {pct}% OF DAYS SINCE LAUNCH</span>
          </>
        )}
      </div>
      <div className="gw-foot">
        <span>{TIER_RULES[r.tier].toUpperCase()}</span>
      </div>
    </div>
  );
}

export { PALETTE };
