"use client";
import { createConfig, http } from "wagmi";
import { base, baseSepolia } from "wagmi/chains";
import { coinbaseWallet, injected } from "wagmi/connectors";

export const wagmiConfig = createConfig({
  chains: [base, baseSepolia],
  connectors: [coinbaseWallet({ appName: "Bagbook", preference: { options: "smartWalletOnly" } }), injected({ shimDisconnect: true })],
  transports: {
    // official mainnet.base.org often rate-limits unauthenticated eth_estimateGas
    [base.id]: http("https://base-rpc.publicnode.com"),
    [baseSepolia.id]: http(),
  },
  ssr: true,
});
