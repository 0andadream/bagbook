import type { Metadata } from "next";
import { DeployPanel } from "@/components/DeployPanel";

export const metadata: Metadata = { title: "Deploy · Bagbook", robots: { index: false, follow: false } };

export default function DeployPage() {
  return (
    <main className="wrap" style={{ padding: "44px 24px", maxWidth: 820 }}>
      <div className="eyebrow">Admin · one-time</div>
      <h1 className="display" style={{ fontSize: "clamp(44px, 6vw, 80px)", margin: "10px 0 18px" }}>
        Deploy the Issue contract
      </h1>
      <p>
        This page sends one transaction from <b>your own wallet</b> that creates the Bagbook Issue contract on <b>Base mainnet</b> and
        makes your connected address the owner. Bagbook never sees a key or seed. You sign in your wallet, and you pay the gas (a
        fraction of a cent to a few cents).
      </p>
      <DeployPanel />
    </main>
  );
}
