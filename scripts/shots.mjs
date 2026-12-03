// Screenshots of the running app. Usage: node scripts/shots.mjs [baseUrl]
// Video: node scripts/shots.mjs [baseUrl] --video
import { chromium } from "playwright-core";
import { mkdirSync, writeFileSync, existsSync, rmSync } from "fs";
import { spawnSync } from "child_process";
import { join } from "path";

const BASE = process.argv[2] && !process.argv[2].startsWith("--") ? process.argv[2] : "http://localhost:3100";
const WANT_VIDEO = process.argv.includes("--video");
const DEMO = "0x1879d401b037dd8d424f548a38ab797bba9d304b";
mkdirSync("shots", { recursive: true });

const chrome = process.env.CHROME || "/usr/bin/google-chrome";
const browser = await chromium.launch({ executablePath: chrome, args: ["--no-sandbox"] });

const HIDE_DEV = "nextjs-portal, #__next-dev-indicator, [data-next-badge-root], [data-nextjs-dev-indicator] { display: none !important; }";

async function shoot(page, name, url, waitBeat = false) {
  await page.goto(url, { waitUntil: "networkidle", timeout: 180000 });
  await page.addStyleTag({ content: HIDE_DEV }).catch(() => {});
  if (waitBeat) {
    await page.waitForSelector(".beat", { timeout: 180000 });
    await page.waitForTimeout(1800);
  } else {
    await page.waitForTimeout(900);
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
console.log("wrote shots/share-card.png");

await desktop.close();
await mobile.close();

if (WANT_VIDEO) {
  // Warm the recap cache so the recorded take starts on the first page, not the spinner.
  try {
    await (await browser.newPage()).goto(`${BASE}/api/recap/${DEMO}`, { waitUntil: "networkidle", timeout: 180000 });
  } catch {}
  const vidDir = join("shots", "_video-tmp");
  rmSync(vidDir, { recursive: true, force: true });
  mkdirSync(vidDir, { recursive: true });
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    recordVideo: { dir: vidDir, size: { width: 390, height: 844 } },
  });
  const page = await context.newPage();
  await page.goto(`${BASE}/r/${DEMO}`, { waitUntil: "domcontentloaded", timeout: 180000 });
  await page.addStyleTag({ content: HIDE_DEV }).catch(() => {});
  await page.waitForSelector(".beat", { timeout: 180000 });
  await page.waitForTimeout(900);
  for (let i = 0; i < 6; i++) {
    const next = page.getByRole("button", { name: "Next page" });
    if (await next.isEnabled()) await next.click();
    await page.waitForTimeout(3800);
  }
  await page.waitForTimeout(2500);
  const rec = page.video();
  await page.close();
  await context.close();
  const webm = rec ? await rec.path() : null;
  if (webm && existsSync(webm)) {
    const out = "shots/demo-recap-mobile.mp4";
    const r = spawnSync("ffmpeg", ["-y", "-i", webm, "-c:v", "libx264", "-crf", "16", "-pix_fmt", "yuv420p", "-movflags", "+faststart", "-an", out], { stdio: "inherit" });
    if (r.status !== 0) throw new Error("ffmpeg failed");
    console.log("wrote " + out);
  } else {
    throw new Error("no playwright video file");
  }
}

await browser.close();
console.log("saved to shots/");
