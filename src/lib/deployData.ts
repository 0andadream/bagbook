import { encodeAbiParameters, concatHex, type Hex } from "viem";
import artifact from "@/data/bagbook-issue.json";

export const ISSUE_YEAR_INITIAL = 2026;

/**
 * Contract-creation calldata for BagbookIssue: compiled bytecode + ABI-encoded constructor args.
 * `bytecode` comes from `forge build` (see `npm run build:bytecode`), committed in src/data.
 */
export function creationData(args: { owner: `0x${string}`; attester?: `0x${string}`; year?: number; imageBase: string }): Hex {
  const encoded = encodeAbiParameters(
    [{ type: "address" }, { type: "address" }, { type: "uint16" }, { type: "string" }],
    [args.owner, args.attester ?? "0x0000000000000000000000000000000000000000", args.year ?? ISSUE_YEAR_INITIAL, args.imageBase],
  );
  return concatHex([artifact.bytecode as Hex, encoded]);
}

export const constructorArgsHex = (args: Parameters<typeof creationData>[0]): Hex =>
  encodeAbiParameters(
    [{ type: "address" }, { type: "address" }, { type: "uint16" }, { type: "string" }],
    [args.owner, args.attester ?? "0x0000000000000000000000000000000000000000", args.year ?? ISSUE_YEAR_INITIAL, args.imageBase],
  );

export const artifactInfo = { solc: artifact.solc, optimizer: artifact.optimizer, abi: artifact.abi, bytes: (artifact.bytecode.length - 2) / 2 };
