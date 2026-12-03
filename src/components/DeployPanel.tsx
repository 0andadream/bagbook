"use client";
import { useEffect, useMemo, useState } from "react";
import { formatEther, type Hex } from "viem";
import { base } from "viem/chains";
import { useAccount, useBalance, useConnect, useDisconnect, useSendTransaction, useSwitchChain, useWaitForTransactionReceipt } from "wagmi";
import { creationData, artifactInfo } from "@/lib/deployData";
import { APP_URL } from "@/lib/config";
import { short } from "@/lib/format";

const ZERO = "0x0000000000000000000000000000000000000000" as const;
const FALLBACK_GAS = 2_500_000n;

const ownerAbi = [{ type: "function", name: "owner", stateMutability: "view", inputs: [], outputs: [{ type: "address" }] }] as const;
const yearAbi = [{ type: "function", name: "year", stateMutability: "view", inputs: [], outputs: [{ type: "uint16" }] }] as const;

type Quote = { gas: bigint; maxFeePerGas: bigint; maxPriorityFeePerGas: bigint; estimated: bigint; fallback: boolean; l2CostEth: string };

export function DeployPanel() {
  const { address, chainId, isConnected } = useAccount();
  const { connectors, connect, isPending: connecting } = useConnect();
  const { disconnect } = useDisconnect();
  const { switchChainAsync, isPending: switching } = useSwitchChain();
  const { data: bal } = useBalance({ address, chainId: base.id });
  const { sendTransactionAsync, isPending: signing } = useSendTransaction();

  const [imageBase, setImageBase] = useState(`${APP_URL.replace(/\/$/, "")}/api/card/`);
  const [typed, setTyped] = useState("");
  const [quote, setQuote] = useState<Quote | null>(null);
  const [quoteErr, setQuoteErr] = useState("");
  const [hash, setHash] = useState<Hex | undefined>();
  const [err, setErr] = useState("");
  const [check, setCheck] = useState<{ owner: string; year: number; ok: boolean } | null>(null);

  const data = useMemo(() => (address ? creationData({ owner: address, attester: ZERO, imageBase }) : undefined), [address, imageBase]);
  const receipt = useWaitForTransactionReceipt({ hash, chainId: base.id });
  const deployed = receipt.data?.contractAddress ?? undefined;

  const wrongChain = isConnected && chainId !== base.id;
  const lowBalance = bal ? bal.value < 200_000_000_000_000n : false; // < 0.0002 ETH
  const ready = isConnected && !!data && typed.trim().toUpperCase() === "DEPLOY" && !signing && !hash && !switching;
  const explorer = "https://basescan.org";

  useEffect(() => {
    if (!address) return;
    let cancelled = false;
    const fallback: Quote = {
      gas: FALLBACK_GAS,
      maxFeePerGas: 50_000_000n,
      maxPriorityFeePerGas: 1_000_000n,
      estimated: 0n,
      fallback: true,
      l2CostEth: "0.000125",
    };
    (async () => {
      try {
        const q = new URLSearchParams({ owner: address, imageBase });
        const res = await fetch(`/api/deploy/quote?${q}`);
        const j = await res.json();
        if (cancelled) return;
        if (j.error) throw new Error(j.error);
        setQuote({
          gas: BigInt(j.gas),
          maxFeePerGas: BigInt(j.maxFeePerGas),
          maxPriorityFeePerGas: BigInt(j.maxPriorityFeePerGas),
          estimated: BigInt(j.estimated),
          fallback: !!j.fallback,
          l2CostEth: j.l2CostEth,
        });
        setQuoteErr("");
      } catch (e) {
        if (cancelled) return;
        setQuoteErr((e as Error).message.split("\n")[0]);
        setQuote(fallback);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [address, imageBase]);

  async function ensureBase() {
    if (chainId === base.id) return;
    await switchChainAsync({ chainId: base.id });
  }

  async function deploy() {
    if (!data) return;
    setErr("");
    try {
      await ensureBase();
      const gas = quote?.gas ?? FALLBACK_GAS;
      const maxFeePerGas = quote?.maxFeePerGas ?? 50_000_000n;
      const maxPriorityFeePerGas = quote?.maxPriorityFeePerGas ?? 1_000_000n;
      // Contract creation: omit `to` entirely (do not send `to: null` or the zero address).
      // Pass gas + fees so wallets that can't estimate a deploy (OKX often can't) still show a confirm screen.
      // value is explicitly 0 — the constructor reverts if any ETH is attached.
      const h = await sendTransactionAsync({
        data,
        chainId: base.id,
        gas,
        maxFeePerGas,
        maxPriorityFeePerGas,
        value: 0n,
      });
      setHash(h);
    } catch (e) {
      setErr((e as Error).message.split("\n")[0]);
    }
  }

  async function verify() {
    if (!deployed || !address) return;
    const { createPublicClient, http } = await import("viem");
    const pub = createPublicClient({ chain: base, transport: http("https://base-rpc.publicnode.com") });
    const [owner, year] = await Promise.all([
      pub.readContract({ address: deployed, abi: ownerAbi, functionName: "owner" }),
      pub.readContract({ address: deployed, abi: yearAbi, functionName: "year" }),
    ]);
    setCheck({ owner, year, ok: owner.toLowerCase() === address.toLowerCase() });
  }

  const box = { border: "2px solid var(--ink)", borderRadius: 20, padding: 20, background: "var(--cream)", marginTop: 18 } as const;

  return (
    <div>
      <section style={box}>
        <div className="eyebrow">1 · Connect the wallet that will own the contract</div>
        {isConnected && address ? (
          <div style={{ marginTop: 10 }}>
            <div className="mono" style={{ wordBreak: "break-all" }}>{address}</div>
            <div className="small">
              Balance on Base: <b>{bal ? `${Number(formatEther(bal.value)).toFixed(6)} ETH` : "…"}</b>
              {" · "}Wallet network: <b>{chainId === base.id ? "Base (8453)" : `chain ${chainId ?? "unknown"} — switch to Base before deploying`}</b>
            </div>
            {lowBalance ? <div className="err">Under 0.0002 ETH on Base. Add a little ETH on Base first, or the transaction will fail.</div> : null}
            {wrongChain ? (
              <div className="banner" style={{ marginTop: 12 }}>
                Your wallet is not on Base. Press the button and approve the network switch (add Base if it asks).
                <div className="row" style={{ marginTop: 10 }}>
                  <button className="btn" disabled={switching} onClick={() => ensureBase().catch((e) => setErr((e as Error).message.split("\n")[0]))}>
                    {switching ? "Switching…" : "Switch to Base"}
                  </button>
                </div>
              </div>
            ) : null}
            <button className="btn ghost" style={{ marginTop: 10 }} onClick={() => disconnect()}>Disconnect</button>
          </div>
        ) : (
          <div className="row" style={{ marginTop: 10 }}>
            {connectors.filter((c, i, a) => a.findIndex((x) => x.name === c.name) === i).map((c) => (
              <button key={c.uid} className="btn" disabled={connecting} onClick={() => connect({ connector: c })}>
                {c.id === "coinbaseWalletSDK" ? "Coinbase Smart Wallet" : c.name === "Injected" ? "Browser wallet (MetaMask, Rabby, Coinbase, OKX…)" : c.name}
              </button>
            ))}
          </div>
        )}
        <div className="small" style={{ marginTop: 8 }}>
          Best choice: a browser-extension wallet that is already set to <b>Base</b>. If the wallet says &quot;network fee estimation unsuccessful&quot;, stay on this page after a refresh — we now send a gas limit so you can confirm anyway. Prefer MetaMask or Rabby if OKX still blocks the prompt.
        </div>
      </section>

      <section style={box}>
        <div className="eyebrow">2 · What will be created</div>
        <ul style={{ margin: "10px 0 0", paddingLeft: 18 }}>
          <li>Network: <b>Base mainnet (chain 8453)</b></li>
          <li>Contract: <b>BagbookIssue</b>, solc {artifactInfo.solc}, {artifactInfo.bytes.toLocaleString()} bytes</li>
          <li>Owner: <b className="mono">{address ? short(address) : "your connected wallet"}</b></li>
          <li>Attester: <b>none</b> (off at launch; the owner can set one later)</li>
          <li>Year: <b>2026</b></li>
        </ul>
        <label className="small" style={{ display: "block", marginTop: 12 }}>
          Image base (the NFT image will be <span className="mono">{imageBase || "…"}&lt;holder&gt;.png</span>; leave blank for an on-chain SVG)
          <input className="field" style={{ width: "100%", marginTop: 6 }} value={imageBase} onChange={(e) => setImageBase(e.target.value)} spellCheck={false} />
        </label>
        {quote ? (
          <div className="small" style={{ marginTop: 12 }}>
            Gas limit we will send with the transaction: <b className="mono">{quote.gas.toLocaleString()}</b>
            {quote.estimated > 0n ? ` (node estimate ${quote.estimated.toLocaleString()} + 20%)` : " (fallback 2.5M)"}
            . Max cost on the L2 gas at our cap: about <b>{quote.l2CostEth} ETH</b>, plus a tiny L1 data fee — well under 0.0002 ETH at usual Base prices.
          </div>
        ) : isConnected ? (
          <div className="small" style={{ marginTop: 12 }}>Fetching a gas quote from a Base RPC…</div>
        ) : null}
        {quoteErr ? <div className="small">Quote warning: {quoteErr}. Using a 2.5M gas fallback.</div> : null}
      </section>

      <section style={{ ...box, background: "var(--butter)" }}>
        <div className="eyebrow">3 · Deploy</div>
        <p style={{ margin: "8px 0" }}>
          The button first switches the wallet to Base if it isn&apos;t already, then opens a contract-creation transaction (no recipient) with a gas limit already filled in. Check the network says <b>Base</b>, then confirm. Type <b>DEPLOY</b> to unlock the button.
        </p>
        <div className="row">
          <input className="field" placeholder="type DEPLOY" value={typed} onChange={(e) => setTyped(e.target.value)} style={{ maxWidth: 200 }} />
          <button className="btn" disabled={!ready} onClick={deploy}>
            {switching ? "Switch to Base…" : signing ? "Confirm in your wallet…" : hash ? "Sent" : "Deploy to Base mainnet"}
          </button>
        </div>
        {err ? <div className="err">{err}</div> : null}
      </section>

      {hash ? (
        <section style={box}>
          <div className="eyebrow">4 · Result</div>
          <p style={{ margin: "8px 0" }}>
            Transaction: <a className="mono" href={`${explorer}/tx/${hash}`} target="_blank" rel="noreferrer" style={{ wordBreak: "break-all" }}>{hash}</a>
          </p>
          {receipt.isLoading ? <p>Waiting for Base to confirm…</p> : null}
          {receipt.data && receipt.data.status !== "success" ? <p className="err">The transaction reverted. Nothing was deployed; you only paid gas.</p> : null}
          {deployed ? (
            <>
              <p style={{ margin: "8px 0" }}>
                Contract: <a className="mono" href={`${explorer}/address/${deployed}`} target="_blank" rel="noreferrer" style={{ wordBreak: "break-all" }}>{deployed}</a>
                {" "}· block <span className="mono">{receipt.data?.blockNumber.toString()}</span>
              </p>
              <button className="btn ghost" onClick={verify}>Check it on-chain</button>
              {check ? (
                <p className={check.ok ? "" : "err"}>
                  {check.ok ? "✓" : "✗"} owner() = <span className="mono">{check.owner}</span> · year = {check.year}
                </p>
              ) : null}
              <div className="banner" style={{ marginTop: 14 }}>
                <b>Send back these three lines (they are public, safe to paste):</b>
                <pre className="mono" style={{ margin: "8px 0 0", whiteSpace: "pre-wrap", wordBreak: "break-all" }}>{`contract: ${deployed}\ntx: ${hash}\nblock: ${receipt.data?.blockNumber.toString()}`}</pre>
              </div>
            </>
          ) : null}
        </section>
      ) : null}
    </div>
  );
}
