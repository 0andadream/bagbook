"use client";
import { useMemo, useState } from "react";
import { formatEther, type Hex } from "viem";
import { base } from "viem/chains";
import { useAccount, useBalance, useConnect, useDisconnect, usePublicClient, useSendTransaction, useSwitchChain, useWaitForTransactionReceipt } from "wagmi";
import { creationData, artifactInfo } from "@/lib/deployData";
import { APP_URL } from "@/lib/config";
import { short } from "@/lib/format";

const ZERO = "0x0000000000000000000000000000000000000000" as const;

const ownerAbi = [{ type: "function", name: "owner", stateMutability: "view", inputs: [], outputs: [{ type: "address" }] }] as const;
const yearAbi = [{ type: "function", name: "year", stateMutability: "view", inputs: [], outputs: [{ type: "uint16" }] }] as const;

export function DeployPanel() {
  const { address, chainId, isConnected } = useAccount();
  const { connectors, connect, isPending: connecting } = useConnect();
  const { disconnect } = useDisconnect();
  const { switchChainAsync } = useSwitchChain();
  const pub = usePublicClient({ chainId: base.id });
  const { data: bal } = useBalance({ address, chainId: base.id });
  const { sendTransactionAsync, isPending: signing } = useSendTransaction();

  const [imageBase, setImageBase] = useState(`${APP_URL.replace(/\/$/, "")}/api/card/`);
  const [typed, setTyped] = useState("");
  const [est, setEst] = useState<string>("");
  const [hash, setHash] = useState<Hex | undefined>();
  const [err, setErr] = useState("");
  const [check, setCheck] = useState<{ owner: string; year: number; ok: boolean } | null>(null);

  const data = useMemo(() => (address ? creationData({ owner: address, attester: ZERO, imageBase }) : undefined), [address, imageBase]);
  const receipt = useWaitForTransactionReceipt({ hash, chainId: base.id });
  const deployed = receipt.data?.contractAddress ?? undefined;

  const wrongChain = isConnected && chainId !== base.id;
  const lowBalance = bal ? bal.value < 200_000_000_000_000n : false; // < 0.0002 ETH
  const ready = isConnected && !!data && typed.trim().toUpperCase() === "DEPLOY" && !signing && !hash;
  const explorer = "https://basescan.org";

  async function estimate() {
    if (!pub || !data || !address) return;
    setErr("");
    try {
      const [gas, price] = await Promise.all([pub.estimateGas({ account: address, data }), pub.getGasPrice()]);
      setEst(`~${gas.toLocaleString()} gas × ${(Number(price) / 1e9).toFixed(4)} gwei ≈ ${Number(formatEther(gas * price)).toFixed(6)} ETH (plus a tiny L1 data fee)`);
    } catch (e) {
      setErr((e as Error).message.split("\n")[0]);
    }
  }

  async function deploy() {
    if (!data) return;
    setErr("");
    try {
      if (chainId !== base.id) await switchChainAsync({ chainId: base.id });
      const h = await sendTransactionAsync({ data, chainId: base.id });
      setHash(h);
    } catch (e) {
      setErr((e as Error).message.split("\n")[0]);
    }
  }

  async function verify() {
    if (!pub || !deployed || !address) return;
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
              {wrongChain ? " · wallet is on another network, the deploy button will switch it to Base" : ""}
            </div>
            {lowBalance ? <div className="err">Under 0.0002 ETH on Base. Add a little ETH on Base first, or the transaction will fail.</div> : null}
            <button className="btn ghost" style={{ marginTop: 10 }} onClick={() => disconnect()}>Disconnect</button>
          </div>
        ) : (
          <div className="row" style={{ marginTop: 10 }}>
            {connectors.filter((c, i, a) => a.findIndex((x) => x.name === c.name) === i).map((c) => (
              <button key={c.uid} className="btn" disabled={connecting} onClick={() => connect({ connector: c })}>
                {c.id === "coinbaseWalletSDK" ? "Coinbase Smart Wallet" : c.name === "Injected" ? "Browser wallet (MetaMask, Rabby, Coinbase extension…)" : c.name}
              </button>
            ))}
          </div>
        )}
        <div className="small" style={{ marginTop: 8 }}>
          Best choice: a normal browser-extension wallet. Smart Wallet can work, but contract creation from a smart account is less tested; if it fails, use the Remix route in DEPLOY.md.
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
        <div className="row" style={{ marginTop: 12 }}>
          <button className="btn ghost" disabled={!isConnected} onClick={estimate}>Estimate the cost</button>
        </div>
        {est ? <div className="small" style={{ marginTop: 8 }}>{est}</div> : null}
      </section>

      <section style={{ ...box, background: "var(--butter)" }}>
        <div className="eyebrow">3 · Deploy</div>
        <p style={{ margin: "8px 0" }}>Your wallet will open and show a contract creation on Base with no recipient. Check the network says Base, then confirm. Type <b>DEPLOY</b> to unlock the button.</p>
        <div className="row">
          <input className="field" placeholder="type DEPLOY" value={typed} onChange={(e) => setTyped(e.target.value)} style={{ maxWidth: 200 }} />
          <button className="btn" disabled={!ready} onClick={deploy}>{signing ? "Confirm in your wallet…" : hash ? "Sent" : "Deploy to Base mainnet"}</button>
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
