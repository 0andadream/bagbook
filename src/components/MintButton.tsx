"use client";
import { useState } from "react";
import { encodeFunctionData } from "viem";
import { useAccount, useConnect, useSendTransaction, useSwitchChain } from "wagmi";
import { bagbookAbi } from "@/lib/abi";
import { withBuilderCode } from "@/lib/builderCode";
import { BAGBOOK_ADDRESS, BAGBOOK_CHAIN_ID } from "@/lib/config";
import { short } from "@/lib/format";

export function MintButton({ holder }: { holder: string }) {
  const { address, chainId, isConnected } = useAccount();
  const { connectors, connect } = useConnect();
  const { switchChainAsync } = useSwitchChain();
  const { sendTransactionAsync, data: hash, isPending } = useSendTransaction();
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  if (!BAGBOOK_ADDRESS)
    return (
      <div>
        <button className="btn" disabled>
          Mint opens at launch
        </button>
        <div className="small" style={{ marginTop: 8 }}>
          The Issue contract isn&apos;t deployed yet. Download the card for now.
        </div>
      </div>
    );

  if (!isConnected)
    return (
      <div className="row">
        {connectors.slice(0, 2).map((c) => (
          <button key={c.uid} className="btn" onClick={(e) => (e.stopPropagation(), connect({ connector: c }))}>
            {c.id === "coinbaseWalletSDK" ? "Coinbase Smart Wallet" : "Browser wallet"}
          </button>
        ))}
      </div>
    );

  if (address?.toLowerCase() !== holder.toLowerCase())
    return <div className="small">Connect {short(holder)} to mint this issue. You can only mint your own.</div>;

  const mint = async (e: React.MouseEvent) => {
    e.stopPropagation();
    setErr("");
    setBusy(true);
    try {
      if (chainId !== BAGBOOK_CHAIN_ID) await switchChainAsync({ chainId: BAGBOOK_CHAIN_ID });
      const a = await (await fetch(`/api/attest/${holder}`)).json();
      if (a.error) throw new Error(a.error);
      const data = encodeFunctionData({ abi: bagbookAbi, functionName: "mint", args: [a.tier, a.daysHeld, a.names, a.longestHold, a.sig] });
      // ERC-8021 Builder Code appended to calldata.
      await sendTransactionAsync({ to: BAGBOOK_ADDRESS as `0x${string}`, data: withBuilderCode(data), chainId: BAGBOOK_CHAIN_ID });
    } catch (x) {
      setErr((x as Error).message.split("\n")[0]);
    } finally {
      setBusy(false);
    }
  };

  const explorer = BAGBOOK_CHAIN_ID === 8453 ? "https://basescan.org" : "https://sepolia.basescan.org";
  return (
    <div>
      <button className="btn" onClick={mint} disabled={busy || isPending || !!hash}>
        {hash ? "Minted" : busy || isPending ? "Minting…" : "Mint Issue 2026 (free)"}
      </button>
      {hash ? (
        <div className="small" style={{ marginTop: 8 }}>
          <a href={`${explorer}/tx/${hash}`} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()}>
            View transaction
          </a>
        </div>
      ) : null}
      {err ? <div className="err">{err}</div> : null}
    </div>
  );
}
