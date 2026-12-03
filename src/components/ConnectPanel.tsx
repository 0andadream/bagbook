"use client";
import { useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { isAddress } from "viem";
import { useAccount, useConnect, useDisconnect } from "wagmi";
import { DEMO_ADDRESS } from "@/lib/config";
import { short } from "@/lib/format";

const KEY = "bagbook:not-us-person";

const subscribe = (cb: () => void) => {
  window.addEventListener("storage", cb);
  window.addEventListener("bagbook-attest", cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener("bagbook-attest", cb);
  };
};

export function useAttested() {
  const ok = useSyncExternalStore(subscribe, () => localStorage.getItem(KEY) === "1", () => false);
  const set = (v: boolean) => {
    if (v) localStorage.setItem(KEY, "1");
    else localStorage.removeItem(KEY);
    window.dispatchEvent(new Event("bagbook-attest"));
  };
  return [ok, set] as const;
}

export function ConnectPanel() {
  const router = useRouter();
  const [ok, setOk] = useAttested();
  const [paste, setPaste] = useState("");
  const [err, setErr] = useState("");
  const { address, isConnected } = useAccount();
  const { connectors, connect, isPending } = useConnect();
  const { disconnect } = useDisconnect();

  const go = (a: string) => router.push(`/r/${a}`);
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const a = paste.trim();
    if (!isAddress(a)) return setErr("That doesn't look like a Base address (0x… 40 hex characters).");
    setErr("");
    go(a);
  };

  return (
    <div className="panel">
      <h3>Open your issue</h3>
      <div className="small">Read-only. Bagbook never asks you to sign anything to read a recap.</div>

      <label className="attest">
        <input type="checkbox" checked={ok} onChange={(e) => setOk(e.target.checked)} />
        <span>
          I confirm I am <b>not a US person</b> and understand this is <b>not financial advice</b>. Tokenized stocks carry no voting or
          shareholder rights.
        </span>
      </label>

      {isConnected && address ? (
        <div className="row">
          <button className="btn" disabled={!ok} onClick={() => go(address)}>
            Read {short(address)}
          </button>
          <button className="btn ghost" onClick={() => disconnect()}>
            Disconnect
          </button>
        </div>
      ) : (
        <div className="row">
          {connectors
            .filter((c, i, arr) => arr.findIndex((x) => x.name === c.name) === i)
            .map((c) => (
              <button key={c.uid} className="btn" disabled={!ok || isPending} onClick={() => connect({ connector: c })}>
                {c.id === "coinbaseWalletSDK" ? "Coinbase Smart Wallet" : c.name === "Injected" ? "Browser wallet" : c.name}
              </button>
            ))}
        </div>
      )}

      <div className="or">OR PASTE ANY ADDRESS</div>
      <form className="row" onSubmit={submit}>
        <input className="field" placeholder="0x…" value={paste} onChange={(e) => setPaste(e.target.value)} spellCheck={false} aria-label="Base address" />
        <button className="btn butter" disabled={!ok} type="submit">
          Read it
        </button>
      </form>
      {err ? <div className="err">{err}</div> : null}

      <div className="or">OR</div>
      <button className="btn cream" style={{ width: "100%" }} disabled={!ok} onClick={() => go(DEMO_ADDRESS)}>
        Try the demo address ({short(DEMO_ADDRESS)})
      </button>
      <div className="small" style={{ marginTop: 8 }}>
        A real public Base wallet that has held tokenized stocks since August. Real data, not a mock.
      </div>
    </div>
  );
}
