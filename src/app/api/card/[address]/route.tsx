import { ImageResponse } from "next/og";
import { getRecap, type Position } from "@/lib/recap";
import { cardFonts } from "@/lib/fonts";
import { TIER_COLORS } from "@/lib/tiers";
import { date, pct, short } from "@/lib/format";
import { storyCard } from "@/lib/cards";
import { isCardStyle, isTheme } from "@/lib/story";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

const C = {
  void: "#07070C",
  ink: "#F4F0E8",
  muted: "rgba(244,240,232,0.7)",
  gold: "#F5C15A",
  cyan: "#3EE8FF",
  ember: "#FF5A2A",
  violet: "#8B5CFF",
  magenta: "#FF3CAD",
};

/** Inner content width: 1080 - 18*2 frame - 8*2 inset - 40*2 pad = 948. */
const W = 948;
const GAP = 16;
const COL = (W - GAP) / 2;

function Corner({ top, left, right, bottom }: { top?: number; left?: number; right?: number; bottom?: number }) {
  const pos: Record<string, number | string> = { position: "absolute", display: "flex", width: 46, height: 46, borderColor: C.gold, borderStyle: "solid" };
  if (top != null) {
    pos.top = top;
    pos.borderTopWidth = 3;
  } else pos.borderTopWidth = 0;
  if (bottom != null) {
    pos.bottom = bottom;
    pos.borderBottomWidth = 3;
  } else pos.borderBottomWidth = 0;
  if (left != null) {
    pos.left = left;
    pos.borderLeftWidth = 3;
  } else pos.borderLeftWidth = 0;
  if (right != null) {
    pos.right = right;
    pos.borderRightWidth = 3;
  } else pos.borderRightWidth = 0;
  return <div style={pos} />;
}

function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        background: "rgba(7,7,12,0.55)",
        border: "1px solid rgba(245,193,90,0.28)",
        borderRadius: 20,
        padding: "20px 22px",
        width: COL,
        height: 152,
        color: C.ink,
      }}
    >
      <div style={{ display: "flex", fontFamily: "DMMono", fontSize: 20, letterSpacing: 2, textTransform: "uppercase", color: C.gold }}>{label}</div>
      <div style={{ display: "flex", flexDirection: "column" }}>
        <div style={{ display: "flex", fontFamily: "Bricolage", fontWeight: 800, fontSize: 68, lineHeight: 1, letterSpacing: -2 }}>{value}</div>
        {sub ? <div style={{ display: "flex", fontFamily: "DMMono", fontSize: 20, marginTop: 6, color: C.muted }}>{sub}</div> : null}
      </div>
    </div>
  );
}

function Timeline({ positions, color }: { positions: Position[]; color: string }) {
  const rows = [...positions].sort((a, b) => b.holdDays - a.holdDays || b.daysHeld - a.daysHeld).slice(0, 5);
  const max = Math.max(1, ...rows.map((p) => p.holdDays));
  const labelW = 118;
  const daysW = 78;
  const trackW = W - 40 - labelW - daysW - 24;
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        width: W,
        background: "rgba(7,7,12,0.45)",
        border: "1px solid rgba(245,193,90,0.28)",
        borderRadius: 20,
        padding: "18px 20px 16px",
      }}
    >
      <div style={{ display: "flex", fontFamily: "DMMono", fontSize: 18, letterSpacing: 3, color: C.gold, marginBottom: 12 }}>HOLDING TIME</div>
      {rows.map((p, i) => {
        const bar = Math.max(8, Math.round((p.holdDays / max) * trackW));
        return (
          <div key={p.symbol} style={{ display: "flex", alignItems: "center", width: "100%", marginTop: i === 0 ? 0 : 10 }}>
            <div style={{ display: "flex", width: labelW, fontFamily: "Bricolage", fontWeight: 800, fontSize: 26, color: C.ink }}>{p.ticker}</div>
            <div style={{ display: "flex", width: trackW, height: 16, background: "rgba(255,255,255,0.08)", borderRadius: 99, overflow: "hidden" }}>
              <div
                style={{
                  display: "flex",
                  width: bar,
                  height: 16,
                  background: i === 0 ? color : C.gold,
                  borderRadius: 99,
                }}
              />
            </div>
            <div style={{ display: "flex", width: daysW, justifyContent: "flex-end", fontFamily: "DMMono", fontSize: 20, color: C.muted }}>{p.holdDays}d</div>
          </div>
        );
      })}
    </div>
  );
}

export async function GET(req: Request, ctx: { params: Promise<{ address: string }> }) {
  const { address: raw } = await ctx.params;
  const address = raw.replace(/\.png$/i, "");
  let r;
  try {
    r = await getRecap(address);
  } catch (e) {
    return new Response((e as Error).message, { status: 400 });
  }
  const tierColor = TIER_COLORS[r.tier];
  const sp = new URL(req.url).searchParams;
  const download = sp.has("download");
  const style = sp.get("style") ?? "bento";
  if (style !== "classic") {
    const card = storyCard(r, isCardStyle(style) ? style : "bento", isTheme(sp.get("theme")) ? (sp.get("theme") as never) : "lime", sp.get("format") === "og");
    return new ImageResponse(card.node, {
      width: card.width,
      height: card.height,
      fonts: await cardFonts(),
      headers: {
        "cache-control": "public, max-age=600",
        ...(download ? { "content-disposition": `attachment; filename="bagbook-2026-${style}-${r.address.slice(0, 8)}.png"` } : {}),
      },
    });
  }
  const serial = `NO. ${r.address.slice(2, 6).toUpperCase()}–${r.address.slice(-4).toUpperCase()}`;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          background: `linear-gradient(135deg, ${C.gold} 0%, ${C.cyan} 22%, ${C.violet} 48%, ${C.magenta} 74%, ${C.gold} 100%)`,
          padding: 18,
        }}
      >
        <div
          style={{
            display: "flex",
            width: "100%",
            height: "100%",
            background: C.void,
            borderRadius: 28,
            padding: 8,
          }}
        >
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              width: "100%",
              height: "100%",
              background: "linear-gradient(180deg, #1A1430 0%, #0A0A14 42%, #120C1C 100%)",
              borderRadius: 22,
              border: `2px solid ${C.gold}`,
              padding: "32px 40px 26px",
              color: C.ink,
              fontFamily: "Instrument",
              position: "relative",
              overflow: "hidden",
            }}
          >
            <Corner top={18} left={18} />
            <Corner top={18} right={18} />
            <Corner bottom={18} left={18} />
            <Corner bottom={18} right={18} />

            <div
              style={{
                position: "absolute",
                inset: 0,
                display: "flex",
                opacity: 0.2,
                backgroundImage: `repeating-linear-gradient(118deg, rgba(62,232,255,0) 0 18px, rgba(62,232,255,0.55) 24px, rgba(245,193,90,0.5) 32px, rgba(255,60,173,0.4) 40px, rgba(139,92,255,0.5) 48px, rgba(62,232,255,0) 58px)`,
              }}
            />

            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", position: "relative", width: W }}>
              <div style={{ display: "flex", flexDirection: "column" }}>
                <div style={{ display: "flex", fontFamily: "DMMono", fontSize: 20, letterSpacing: 5, color: C.gold }}>RARE · COLLECTIBLE</div>
                <div style={{ display: "flex", fontFamily: "Bricolage", fontWeight: 800, fontSize: 80, letterSpacing: -4, lineHeight: 0.9, marginTop: 4 }}>Bagbook</div>
              </div>
              <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", fontFamily: "DMMono", fontSize: 22, color: C.cyan }}>
                <div style={{ display: "flex" }}>ISSUE 2026</div>
                <div style={{ display: "flex", marginTop: 6, color: C.gold }}>{serial}</div>
              </div>
            </div>

            {/* art / tier panel — full content width */}
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
                marginTop: 18,
                width: W,
                height: 330,
                borderRadius: 24,
                border: `2px solid ${tierColor}`,
                background: `linear-gradient(160deg, ${tierColor} 0%, #1A1430 42%, #0A0A14 100%)`,
                padding: "26px 30px",
                position: "relative",
                overflow: "hidden",
                boxShadow: `0 0 40px ${tierColor}66`,
              }}
            >
              <div
                style={{
                  position: "absolute",
                  right: -10,
                  top: -8,
                  display: "flex",
                  fontFamily: "Bricolage",
                  fontWeight: 800,
                  fontSize: 260,
                  letterSpacing: -8,
                  color: "rgba(255,255,255,0.12)",
                  lineHeight: 1,
                }}
              >
                {r.tier}
              </div>
              <div
                style={{
                  display: "flex",
                  alignSelf: "flex-start",
                  background: C.void,
                  color: C.ink,
                  borderRadius: 999,
                  padding: "10px 26px",
                  fontFamily: "Bricolage",
                  fontWeight: 800,
                  fontSize: 44,
                  border: `2px solid ${C.gold}`,
                }}
              >
                {r.tier}
              </div>
              <div style={{ display: "flex", flexDirection: "column", position: "relative", width: "100%" }}>
                <div style={{ display: "flex", fontFamily: "Bricolage", fontWeight: 800, fontSize: 72, letterSpacing: -2, lineHeight: 0.95, color: C.ink }}>
                  {r.persona.title}
                </div>
                <div style={{ display: "flex", fontSize: 28, lineHeight: 1.25, marginTop: 10, color: "rgba(244,240,232,0.9)", width: "100%" }}>
                  {r.persona.line}
                </div>
              </div>
            </div>

            <div style={{ display: "flex", flexWrap: "wrap", width: W, gap: GAP, marginTop: 18 }}>
              <Stat label="Days in" value={String(r.daysInMarket)} sub={`since ${date(r.firstHold)}`} />
              <Stat label="The book" value={`${r.names}`} sub={`${r.names === 1 ? "name" : "names"} · ${r.heldNow} now`} />
              <Stat label="Best pick" value={r.best ? r.best.ticker : "—"} sub={r.best ? `${pct(r.best.pnlPct)} approx.` : undefined} />
              <Stat label="Diamond hands" value={`${r.diamond?.holdDays ?? 0}d`} sub={r.diamond ? `${r.diamond.ticker} longest hold` : undefined} />
            </div>

            <div style={{ display: "flex", marginTop: 18, width: W }}>
              <Timeline positions={r.positions} color={tierColor} />
            </div>

            <div style={{ display: "flex", flexDirection: "column", marginTop: 16, width: W }}>
              <div style={{ display: "flex", fontFamily: "DMMono", fontSize: 18, letterSpacing: 3, color: C.gold }}>IN THE BAG</div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginTop: 10 }}>
                {r.positions.slice(0, 9).map((p, k) => (
                  <div
                    key={p.symbol}
                    style={{
                      display: "flex",
                      border: `1px solid ${k === 0 ? C.gold : "rgba(244,240,232,0.2)"}`,
                      borderRadius: 999,
                      padding: "6px 16px",
                      fontFamily: "Bricolage",
                      fontWeight: 800,
                      fontSize: 26,
                      background: k === 0 ? C.gold : "rgba(255,255,255,0.05)",
                      color: k === 0 ? C.void : C.ink,
                    }}
                  >
                    {p.ticker}
                  </div>
                ))}
                {r.positions.length > 9 ? (
                  <div style={{ display: "flex", padding: "8px 12px", fontFamily: "DMMono", fontSize: 22, color: C.muted }}>+{r.positions.length - 9}</div>
                ) : null}
              </div>
            </div>

            <div style={{ display: "flex", flex: 1 }} />
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", width: W, borderTop: "1px solid rgba(245,193,90,0.4)", paddingTop: 14, fontFamily: "DMMono", fontSize: 18 }}>
              <div style={{ display: "flex", color: C.cyan }}>{short(r.address)} · Soulbound · Base</div>
              <div style={{ display: "flex", background: C.gold, color: C.void, borderRadius: 999, padding: "6px 14px", whiteSpace: "nowrap" }}>Not financial advice</div>
            </div>
          </div>
        </div>
      </div>
    ),
    {
      width: 1080,
      height: 1350,
      fonts: await cardFonts(),
      headers: {
        "cache-control": "public, max-age=600",
        ...(download ? { "content-disposition": `attachment; filename="bagbook-2026-${r.address.slice(0, 8)}.png"` } : {}),
      },
    },
  );
}
