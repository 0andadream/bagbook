// End-to-end test of /deploy against a LOCAL anvil (chain id 8453). A fake injected wallet forwards to anvil;
// requests to Base's public RPC are rerouted to anvil too. Nothing touches mainnet.
//   anvil --port 8599 --chain-id 8453 & npm start & node scripts/test-deploy-page.mjs
import { chromium } from "playwright-core";
const BASE = process.argv[2] || "http://localhost:3100";
const ANVIL = "http://127.0.0.1:8599";
const rpc = async (method, params) => (await (await fetch(ANVIL, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) })).json());

const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const ctx = await browser.newContext({ viewport: { width: 1100, height: 1300 } });
await ctx.route(/mainnet\.base\.org|base-rpc\.publicnode|base\.llamarpc|base-mainnet/, async (route) => {
  const body = JSON.parse(route.request().postData() || "{}");
  const run = async (b) => (await rpc(b.method, b.params)).error ? { jsonrpc: "2.0", id: b.id, error: (await rpc(b.method, b.params)).error } : { jsonrpc: "2.0", id: b.id, result: (await rpc(b.method, b.params)).result };
  const out = Array.isArray(body) ? await Promise.all(body.map(run)) : await run(body);
  await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(out) });
});
await ctx.exposeFunction("__rpc", async (method, params) => { const r = await rpc(method, params); if (r.error) throw new Error(r.error.message); return r.result; });
await ctx.addInitScript(() => {
  const acct = "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266";
  window.ethereum = {
    isMetaMask: true,
    request: async ({ method, params }) => {
      if (method === "eth_requestAccounts" || method === "eth_accounts") return [acct];
      if (method === "eth_chainId") return "0x2105";
      if (method === "wallet_switchEthereumChain") return null;
      return window.__rpc(method, params);
    },
    on() {}, removeListener() {},
  };
});
const page = await ctx.newPage();
if (process.env.DEBUG_REQ) page.on("request", (r) => { if (r.method() === "POST") console.log("REQ", r.url().slice(0, 60), (r.postData() || "").slice(0, 100)); });
page.on("pageerror", (e) => console.log("PAGEERROR", e.message));
await page.goto(`${BASE}/deploy`, { waitUntil: "networkidle" });
await page.screenshot({ path: "shots/deploy-1-start.png", fullPage: true });
await page.getByRole("button", { name: /Browser wallet/ }).click();
await page.waitForSelector("text=0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266");
await page.getByRole("button", { name: "Estimate the cost" }).click();
await page.waitForSelector("text=gas ×");
await page.fill('input[placeholder="type DEPLOY"]', "DEPLOY");
await page.screenshot({ path: "shots/deploy-2-ready.png", fullPage: true });
await page.getByRole("button", { name: "Deploy to Base mainnet" }).click();
await page.waitForSelector("text=Contract:", { timeout: 30000 });
await page.getByRole("button", { name: "Check it on-chain" }).click();
await page.waitForSelector("text=owner() =");
await page.screenshot({ path: "shots/deploy-3-done.png", fullPage: true });
console.log((await page.locator("section").last().innerText()).replace(/\n+/g, " | "));
await browser.close();
