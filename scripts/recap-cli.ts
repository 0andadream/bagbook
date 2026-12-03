import { getRecap } from "../src/lib/recap";
(async()=>{const r = await getRecap(process.argv[2] || "0x1879d401b037dd8d424f548a38ab797bba9d304b");
const { positions, ...rest } = r;
console.log(JSON.stringify({ ...rest, best: r.best?.symbol, diamond: r.diamond?.symbol }, null, 1));
for (const p of positions) console.log(p.symbol, p.tokensNow.toFixed(3), p.valueNow.toFixed(0), p.holdDays, p.costUsd.toFixed(0), p.pnlPct?.toFixed(3), p.historyPriced, p.priceSource, p.daysHeld, p.transfersIn, p.transfersOut, p.firstIn && new Date(p.firstIn*1000).toISOString().slice(0,10));})();
