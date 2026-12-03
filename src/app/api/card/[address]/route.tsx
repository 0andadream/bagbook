import { ImageResponse } from "next/og";
import { getRecap } from "@/lib/recap";
import { cardFonts } from "@/lib/fonts";
import { TIER_COLORS } from "@/lib/tiers";
import { date, pct, short } from "@/lib/format";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

const C = {
  paper: "#F4F1E8",
  ink: "#141414",
  cream: "#F3F3F1",
  cobalt: "#1C4BFF",
  butter: "#F5D65A",
  pink: "#FF3D7F",
  tangerine: "#FF6A00",
  teal: "#00B3A4",
  frame: "#151515",
};

function Stat({ label, value, sub, bg, fg = C.ink }: { label: string; value: string; sub?: string; bg: string; fg?: string }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", background: bg, color: fg, borderRadius: 28, padding: "26px 30px", width: 428, height: 250 }}>
      <div style={{ display: "flex", fontFamily: "DMMono", fontSize: 24, letterSpacing: 2, textTransform: "uppercase" }}>{label}</div>
      <div style={{ display: "flex", flexDirection: "column" }}>
        <div style={{ display: "flex", fontFamily: "Bricolage", fontWeight: 800, fontSize: 88, lineHeight: 1, letterSpacing: -2 }}>{value}</div>
        {sub ? <div style={{ display: "flex", fontFamily: "DMMono", fontSize: 24, marginTop: 8 }}>{sub}</div> : null}
      </div>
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
  const download = new URL(req.url).searchParams.has("download");

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: C.frame, padding: 44 }}>
        <div style={{ display: "flex", flexDirection: "column", width: "100%", height: "100%", background: C.paper, borderRadius: 44, padding: 56, color: C.ink, fontFamily: "Instrument" }}>
          {/* masthead */}
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", borderBottom: `4px solid ${C.ink}`, paddingBottom: 22 }}>
            <div style={{ display: "flex", fontFamily: "Bricolage", fontWeight: 800, fontSize: 104, letterSpacing: -4, lineHeight: 0.9 }}>Bagbook</div>
            <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", fontFamily: "DMMono", fontSize: 26 }}>
              <div style={{ display: "flex" }}>ISSUE 2026</div>
              <div style={{ display: "flex" }}>{short(r.address)}</div>
            </div>
          </div>

          {/* tier + persona */}
          <div style={{ display: "flex", alignItems: "center", marginTop: 34, gap: 26 }}>
            <div style={{ display: "flex", background: tierColor, color: r.tier === "Diamond" ? C.cream : C.ink, borderRadius: 999, padding: "14px 34px", fontFamily: "Bricolage", fontWeight: 800, fontSize: 56, transform: "rotate(-3deg)" }}>
              {r.tier}
            </div>
            <div style={{ display: "flex", fontFamily: "Bricolage", fontWeight: 600, fontSize: 44, letterSpacing: -1 }}>{r.persona.title}</div>
          </div>
          <div style={{ display: "flex", fontSize: 32, lineHeight: 1.3, marginTop: 22, maxWidth: 900 }}>{r.persona.line}</div>

          {/* stats */}
          <div style={{ display: "flex", flexWrap: "wrap", gap: 24, marginTop: 36 }}>
            <Stat label="Days in the market" value={String(r.daysInMarket)} sub={`since ${date(r.firstHold)}`} bg={C.teal} />
            <Stat label="The book" value={`${r.names}`} sub={`${r.names === 1 ? "name" : "names"} held · ${r.heldNow} now`} bg={C.cream} />
            <Stat label="Best pick" value={r.best ? r.best.ticker : "—"} sub={r.best ? `${pct(r.best.pnlPct)} approx.` : undefined} bg={C.butter} />
            <Stat label="Diamond hands" value={`${r.diamond?.holdDays ?? 0}d`} sub={r.diamond ? `${r.diamond.ticker}, longest hold` : undefined} bg={C.cobalt} fg={C.cream} />
          </div>

          {/* the bag */}
          <div style={{ display: "flex", flexDirection: "column", marginTop: 34 }}>
            <div style={{ display: "flex", fontFamily: "DMMono", fontSize: 22, letterSpacing: 2 }}>IN THE BAG</div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 12, marginTop: 14 }}>
              {r.positions.slice(0, 9).map((p, k) => (
                <div
                  key={p.symbol}
                  style={{ display: "flex", border: `3px solid ${C.ink}`, borderRadius: 999, padding: "8px 20px", fontFamily: "Bricolage", fontWeight: 800, fontSize: 30, background: k === 0 ? C.ink : "transparent", color: k === 0 ? C.paper : C.ink }}
                >
                  {p.ticker}
                </div>
              ))}
              {r.positions.length > 9 ? (
                <div style={{ display: "flex", padding: "8px 12px", fontFamily: "DMMono", fontSize: 26 }}>+{r.positions.length - 9}</div>
              ) : null}
            </div>
          </div>

          {/* footer */}
          <div style={{ display: "flex", flex: 1 }} />
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderTop: `4px solid ${C.ink}`, paddingTop: 20, fontFamily: "DMMono", fontSize: 22 }}>
            <div style={{ display: "flex" }}>Read onchain on Base · bagbook</div>
            <div style={{ display: "flex", background: C.pink, color: C.ink, borderRadius: 999, padding: "6px 18px", whiteSpace: "nowrap" }}>Not financial advice</div>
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
