// Public, non-secret configuration. Everything here can be overridden with env vars.

/** Read-only Base mainnet RPC used for head + current balances. */
export const BASE_RPC_URL = process.env.BASE_RPC_URL || "https://base-rpc.publicnode.com";

/** Coinbase Tokenized Stocks API (no key needed). */
export const STOCKS_API = "https://api.coinbase.com/v1/tokenized-stocks";

/** A real public Base address that holds a spread of Coinbase tokenized stocks. Used for demo mode. */
export const DEMO_ADDRESS = "0x1879d401b037dd8d424f548a38ab797bba9d304b" as const;

/**
 * ERC-8021 Builder Code. PLACEHOLDER — register a real code on Base Dashboard
 * (Settings → Project Settings → Builder Code) and set NEXT_PUBLIC_BUILDER_CODE.
 */
export const BUILDER_CODE = process.env.NEXT_PUBLIC_BUILDER_CODE || "bagbook";

/** Deployed BagbookIssue contract. Empty until deployed (see DEPLOY.md). */
export const BAGBOOK_ADDRESS = (process.env.NEXT_PUBLIC_BAGBOOK_ADDRESS || "") as `0x${string}` | "";

/** 8453 = Base mainnet, 84532 = Base Sepolia. Defaults to Sepolia until a mainnet deploy. */
export const BAGBOOK_CHAIN_ID = Number(process.env.NEXT_PUBLIC_BAGBOOK_CHAIN_ID || 84532);

/** Block the contract was deployed at (speeds up the leaderboard event scan). */
export const BAGBOOK_DEPLOY_BLOCK = BigInt(process.env.NEXT_PUBLIC_BAGBOOK_DEPLOY_BLOCK || 0);

export const ISSUE_YEAR = 2026;

export const APP_URL = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

/** First day Coinbase tokenized stocks existed onchain (NVDAc/AAPLc first mint, 2026-08-12 UTC). */
export const LAUNCH_DAY = Date.UTC(2026, 7, 12) / 1000;
