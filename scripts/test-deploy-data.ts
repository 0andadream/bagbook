// Proves the /deploy page's calldata deploys a working contract. Run against a local anvil (never mainnet):
//   anvil --port 8599 & npx tsx scripts/test-deploy-data.ts
import { createPublicClient, createWalletClient, http, defineChain } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { creationData } from "../src/lib/deployData";
import { bagbookAbi } from "../src/lib/abi";

const url = process.env.ANVIL_URL || "http://127.0.0.1:8599";
// anvil's well-known dev account #0 (public test key, local chain only)
const account = privateKeyToAccount("0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80");
const chain = defineChain({ id: 8453, name: "local-base-fork-id", nativeCurrency: { name: "ETH", symbol: "ETH", decimals: 18 }, rpcUrls: { default: { http: [url] } } });
const pub = createPublicClient({ chain, transport: http(url) });
const wallet = createWalletClient({ account, chain, transport: http(url) });

(async () => {
  const owner = "0x1111111111111111111111111111111111111111" as const;
  const data = creationData({ owner, imageBase: "https://bagbook.example/api/card/" });
  const gas = await pub.estimateGas({ account: account.address, data });
  const hash = await wallet.sendTransaction({ data, gas: gas + 50_000n });
  const rcpt = await pub.waitForTransactionReceipt({ hash });
  const addr = rcpt.contractAddress!;
  const read = (fn: string) => pub.readContract({ address: addr, abi: [{ type: "function", name: fn, stateMutability: "view", inputs: [], outputs: [{ type: fn === "year" ? "uint16" : fn === "imageBase" ? "string" : "address" }] }], functionName: fn });
  console.log({ gasEstimate: gas, gasUsed: rcpt.gasUsed, addr, owner: await read("owner"), attester: await read("attester"), year: await read("year"), imageBase: await read("imageBase") });
  // a mint works
  const mintHash = await wallet.writeContract({ address: addr, abi: bagbookAbi, functionName: "mint", args: [1, 12, 3, 9, "0x"] });
  await pub.waitForTransactionReceipt({ hash: mintHash });
  console.log("minted id for", account.address, await pub.readContract({ address: addr, abi: bagbookAbi, functionName: "issueOf", args: [account.address, 2026] }));
})();
