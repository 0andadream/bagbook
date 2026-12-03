import { creationData } from "@/lib/deployData";
import { isAddress } from "viem";
import { BASE_RPC_URL } from "@/lib/config";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ZERO = "0x0000000000000000000000000000000000000000" as const;
const FALLBACK_GAS = 2_500_000n;

async function rpc<T>(method: string, params: unknown[]): Promise<T> {
  const res = await fetch(BASE_RPC_URL, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    cache: "no-store",
  });
  const j = await res.json();
  if (j.error) throw new Error(j.error.message ?? JSON.stringify(j.error));
  return j.result as T;
}

/** Server-side gas + fee quote for the Issue contract creation. Wallets like OKX often fail to estimate a no-`to` deploy themselves. */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const owner = url.searchParams.get("owner") ?? "";
  const imageBase = url.searchParams.get("imageBase") ?? "";
  if (!isAddress(owner)) return Response.json({ error: "Need a valid owner address" }, { status: 400 });

  const data = creationData({ owner, attester: ZERO, imageBase });
  let estimated = 0n;
  let estimateError: string | null = null;
  try {
    // Omit `to` — this is a contract creation, same as the page sends.
    const hex = await rpc<string>("eth_estimateGas", [{ from: owner, data, value: "0x0" }]);
    estimated = BigInt(hex);
  } catch (e) {
    estimateError = (e as Error).message;
  }
  const gas = estimated > 0n ? (estimated * 120n) / 100n : FALLBACK_GAS;

  const [gasPriceHex, tipHex] = await Promise.all([
    rpc<string>("eth_gasPrice", []),
    rpc<string>("eth_maxPriorityFeePerGas", []).catch(() => "0xf4240"),
  ]);
  const gasPrice = BigInt(gasPriceHex);
  const tip = BigInt(tipHex);
  const maxPriorityFeePerGas = tip > 0n ? tip : 1_000_000n;
  // Generous cap so the tx lands even if Base's tiny base fee ticks up; still a fraction of a cent to a few cents.
  const computed = gasPrice * 20n + maxPriorityFeePerGas;
  const maxFee = computed > 50_000_000n ? computed : 50_000_000n;
  const l2Wei = gas * maxFee;

  return Response.json({
    gas: gas.toString(),
    estimated: estimated.toString(),
    fallback: estimated === 0n,
    estimateError,
    maxFeePerGas: maxFee.toString(),
    maxPriorityFeePerGas: maxPriorityFeePerGas.toString(),
    l2CostEth: (Number(l2Wei) / 1e18).toFixed(6),
    dataLength: (data.length - 2) / 2,
  });
}
