import { encodeAbiParameters, keccak256, getAddress } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { getRecap } from "@/lib/recap";
import { BAGBOOK_ADDRESS, BAGBOOK_CHAIN_ID, ISSUE_YEAR } from "@/lib/config";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

/**
 * Stats for the mint call, signed by the attester key when ATTESTER_PRIVATE_KEY is set
 * (server-only env var, never committed). Without it the contract must run in self-reported mode.
 */
export async function GET(_req: Request, ctx: { params: Promise<{ address: string }> }) {
  const { address } = await ctx.params;
  try {
    const r = await getRecap(address);
    const stats = {
      tier: r.tierIndex,
      daysHeld: r.daysInMarket,
      names: r.names,
      longestHold: r.diamond?.holdDays ?? 0,
    };
    let sig: `0x${string}` = "0x";
    const key = process.env.ATTESTER_PRIVATE_KEY as `0x${string}` | undefined;
    if (key && BAGBOOK_ADDRESS) {
      const inner = keccak256(
        encodeAbiParameters(
          [
            { type: "uint256" },
            { type: "address" },
            { type: "address" },
            { type: "uint16" },
            { type: "uint8" },
            { type: "uint32" },
            { type: "uint16" },
            { type: "uint32" },
          ],
          [BigInt(BAGBOOK_CHAIN_ID), BAGBOOK_ADDRESS, getAddress(address), ISSUE_YEAR, stats.tier, stats.daysHeld, stats.names, stats.longestHold],
        ),
      );
      sig = await privateKeyToAccount(key).signMessage({ message: { raw: inner } });
    }
    return Response.json({ address: r.address, ...stats, sig, attested: sig !== "0x" });
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 400 });
  }
}
