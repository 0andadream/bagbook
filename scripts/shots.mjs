// Screenshots of the running app. Usage: node scripts/shots.mjs [baseUrl]
import { chromium } from "playwright-core";
import { mkdirSync, writeFileSync } from "fs";

const BASE = process.argv[2] || "http://localhost:3100";
const DEMO = "0x1879d401b037dd8d424f548a38ab797bba9d304b";
const out = process.argv.includes("--live") ? "shots" : "shots";
mkdirSync("shots", { recursive: true });

const browser = await chromium.launch({ executablePath: process.env.CHROME || "/usr/bin/google-chrome", args: ["--no-sandbox"] });

async function shoot(page, name, url, waitBeat = false) {
  await page.goto(url, { waitUntil: "networkidle", timeout: 180000 });
  if (waitBeat) {
    await page.waitForSelector(".beat", { timeout: 180000 });
    await page.waitForTimeout(1800);
  } else {
    await page.waitForTimeout(600);
  }
  await page.screenshot({ path: `shots/${name}.png` });
  console.log("wrote shots/" + name + ".png");
}

const desktop = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
await shoot(desktop, "landing", BASE);
await desktop.screenshot({ path: "shots/landing-full.png", fullPage: true });
await desktop.evaluate(() => localStorage.setItem("bagbook:not-us-person", "1"));

for (const beat of [1, 2, 3, 4, 5, 6, 7]) {
  const label = beat === 6 ? "recap-tier-reveal" : `recap-beat-${beat}`;
  await shoot(desktop, label, `${BASE}/r/${DEMO}?beat=${beat}&still=1`, true);
}

const mobile = await browser.newPage({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
});
await shoot(mobile, "landing-mobile", BASE);
await mobile.evaluate(() => localStorage.setItem("bagbook:not-us-person", "1"));
for (const beat of [1, 2, 3, 4, 5, 6, 7]) {
  const label = beat === 6 ? "recap-tier-reveal-mobile" : `recap-beat-${beat}-mobile`;
  await shoot(mobile, label, `${BASE}/r/${DEMO}?beat=${beat}&still=1`, true);
}

await desktop.goto(`${BASE}/leaderboard`, { waitUntil: "networkidle" });
await desktop.screenshot({ path: "shots/leaderboard.png", fullPage: true });
await desktop.goto(`${BASE}/club`, { waitUntil: "networkidle" });
await desktop.screenshot({ path: "shots/club.png" });
const card = await desktop.request.get(`${BASE}/api/card/${DEMO}`);
writeFileSync("shots/share-card.png", await card.body());

await browser.close();
console.log("saved to shots/");
