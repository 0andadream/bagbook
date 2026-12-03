// Screenshots of a deployed instance. Usage: node scripts/live-shots.mjs https://bagbook.up.railway.app
import { chromium } from "playwright-core";
import { writeFileSync } from "fs";
const BASE = process.argv[2];
const DEMO = "0x1879d401b037dd8d424f548a38ab797bba9d304b";
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
await page.goto(BASE, { waitUntil: "networkidle" });
await page.screenshot({ path: "shots/live-landing.png" });
await page.evaluate(() => localStorage.setItem("bagbook:not-us-person", "1"));
for (const beat of [2, 5, 7]) {
  await page.goto(`${BASE}/r/${DEMO}?beat=${beat}&still=1`, { waitUntil: "networkidle" });
  await page.waitForSelector(".beat", { timeout: 180000 });
  await page.waitForTimeout(1600);
  await page.screenshot({ path: `shots/live-recap-beat-${beat}.png` });
}
await page.goto(`${BASE}/deploy`, { waitUntil: "networkidle" });
await page.screenshot({ path: "shots/live-deploy.png", fullPage: true });
const card = await page.request.get(`${BASE}/api/card/${DEMO}`);
console.log("card", card.status(), card.headers()["content-type"]);
writeFileSync("shots/live-share-card.png", await card.body());
await browser.close();
