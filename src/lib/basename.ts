import { encodePacked, keccak256, namehash, parseAbi, getAddress } from "viem";
import { client } from "./chain";

/** Basenames L2 resolver on Base mainnet. */
const L2_RESOLVER = "0xC6d566A56A1aFf6508b41f6c90ff131615583BCD" as const;
/** ENSIP-19 reverse registrar on Base (newer primary names). */
const REVERSE_REGISTRAR = "0x0000000000D8e504002cC26E3Ec46D81971C1664" as const;
const abi = parseAbi([
  "function name(bytes32 node) view returns (string)",
  "function addr(bytes32 node) view returns (address)",
  "function nameForAddr(address addr) view returns (string)",
]);
const BASE_REVERSE = namehash(`${((0x80000000 | 8453) >>> 0).toString(16).toUpperCase()}.reverse`);

const cache = new Map<string, string | null>();

/** Primary Basename for an address, verified by forward resolution. Null if none. */
export async function basenameFor(address: string): Promise<string | null> {
  const a = address.toLowerCase();
  if (cache.has(a)) return cache.get(a)!;
  let out: string | null = null;
  try {
    let name = await client
      .readContract({ address: REVERSE_REGISTRAR, abi, functionName: "nameForAddr", args: [getAddress(address)] })
      .catch(() => "");
    if (!name) {
      const addressNode = keccak256(new TextEncoder().encode(a.slice(2)));
      const node = keccak256(encodePacked(["bytes32", "bytes32"], [BASE_REVERSE, addressNode]));
      name = await client.readContract({ address: L2_RESOLVER, abi, functionName: "name", args: [node] });
    }
    if (name && name.endsWith(".base.eth")) {
      const fwd = await client.readContract({ address: L2_RESOLVER, abi, functionName: "addr", args: [namehash(name)] });
      if (getAddress(fwd) === getAddress(address)) out = name;
    }
  } catch {
    out = null;
  }
  cache.set(a, out);
  return out;
}
