// Screenshots of the running app (npm start) with system Chrome. Usage: node scripts/shots.mjs [baseUrl]
import { chromium } from "playwright-core";
import { mkdirSync, writeFileSync } from "fs";

const BASE = process.argv[2] || "http://localhost:3100";
const DEMO = "0x1879d401b037dd8d424f548a38ab797bba9d304b";
mkdirSync("shots", { recursive: true });

const browser = await chromium.launch({ executablePath: process.env.CHROME || "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 });

await page.goto(BASE, { waitUntil: "networkidle" });
await page.screenshot({ path: "shots/landing.png" });
await page.screenshot({ path: "shots/landing-full.png", fullPage: true });

// tick the attestation once so buttons are live in later shots
await page.evaluate(() => localStorage.setItem("bagbook:not-us-person", "1"));

for (const beat of [1, 2, 4, 5, 6, 7]) {
  await page.goto(`${BASE}/r/${DEMO}?beat=${beat}&still=1`, { waitUntil: "networkidle" });
  await page.waitForSelector(".beat", { timeout: 120000 });
  await page.waitForTimeout(1600); // let count-ups land
  await page.screenshot({ path: `shots/recap-beat-${beat}.png` });
}

await page.goto(`${BASE}/leaderboard`, { waitUntil: "networkidle" });
await page.screenshot({ path: "shots/leaderboard.png", fullPage: true });
await page.goto(`${BASE}/club`, { waitUntil: "networkidle" });
await page.screenshot({ path: "shots/club.png" });

const card = await page.request.get(`${BASE}/api/card/${DEMO}`);
writeFileSync("shots/share-card.png", await card.body());

await browser.close();
console.log("saved to shots/");
