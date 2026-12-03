# Bagbook

**Your year in tokenized stocks, printed onchain.**

Live site: [https://bagbook.up.railway.app](https://bagbook.up.railway.app) (Railway). Try the demo address from the landing page, or open [`/r/0x1879d401b037dd8d424f548a38ab797bba9d304b`](https://bagbook.up.railway.app/r/0x1879d401b037dd8d424f548a38ab797bba9d304b).

The Issue contract is live on **Base mainnet**: [`0xaac6b8951d3e83b986be91c1fd8a9d3010f76675`](https://basescan.org/address/0xaac6b8951d3e83b986be91c1fd8a9d3010f76675) (created in [tx 0x4eb9…92a1](https://basescan.org/tx/0x4eb9254b613287af43bb024878b0a8eba888f42f65e49dcbdbae7a11eb7b92a1) at block `65534108`, 3 Dec 2026, 12:26 PM WAT). Owner is the deployer's wallet. The attester is off for launch, so minting is open and self-reported. Source is an [exact match on Sourcify](https://sourcify.dev/server/v2/contract/8453/0xaac6b8951d3e83b986be91c1fd8a9d3010f76675) (creation and runtime). A push from Sourcify to Basescan hit their daily submission limit; Blockscout returned 503. Explorers often pick up a Sourcify match later.

Paste a Base address and flip through seven pages of its 2026 in Coinbase tokenized stocks: days in the market, how many names, the best pick, the longest hold, a one-line read on how it traded, and a tier. Then keep the issue as a free, soulbound NFT.

![Bagbook landing page](shots/landing.png)

| Cover | Days in the market | Best pick | Share card |
| --- | --- | --- | --- |
| ![cover](shots/recap-beat-1.png) | ![days](shots/recap-beat-2.png) | ![best pick](shots/recap-beat-4.png) | ![card](shots/share-card.png) |

Built for Base's Stocks Maxxing hackathon. Every number comes from public data read at request time. Nothing is uploaded and nothing is signed to read a recap.

- `/` is the landing page: connect a wallet, paste any address, or open the demo address.
- `/r/<address>` is the seven-page recap.
- `/api/card/<address>` is the 1080×1350 share card (PNG).
- `/leaderboard` and `/club` rank wallets that minted their issue.
- `/deploy` is the owner-only page that deploys the Issue contract from your own wallet (see [DEPLOY.md](DEPLOY.md)).

## Quickstart

Node.js 20 or newer. Foundry only if you want the contract tests.

```bash
npm install
npm run build
npm start
```

Open [http://localhost:3000](http://localhost:3000), tick the attestation, and press **Try the demo address**. The first read of an address takes 20–40 seconds. After that it is cached for 30 minutes.

```bash
npm run recap -- 0x1879d401b037dd8d424f548a38ab797bba9d304b
```

That prints the same recap in the terminal. You should see **Diamond**, **100 days in the market**, **5 names**, best pick **AAPL** with a clearly non-zero approximate P&L, and a **100-day** longest hold on AAPL. The days and P&L move as the chain moves.

```bash
cd contracts && forge test
```

That runs 11 tests on the soulbound Issue contract, including a fuzz test. Nothing in the default commands spends funds or deploys anything.

## What a judge runs

From a checkout, with Node.js 20+ and Foundry:

1. `npm install`
2. `npm run build && npm run lint`. Both should finish with no errors.
3. `cd contracts && forge test`. Expect `11 passed; 0 failed`.
4. `npm start`, then open `/`.
5. Tick the "not a US person" box. The connect, paste, and demo buttons stay disabled until you do.
6. Press **Try the demo address**. Wait for "Printing…" to finish.
7. Confirm page 1 shows `0x1879…304B` and a first hold of 26 Aug 2026.
8. Confirm page 2 shows 100 days (or more, if you run this later), page 4 shows AAPL, and page 5 shows a 100-day hold.
9. On page 7, press **Download card** and check you get a 1080×1350 PNG. **Share on X** opens a prefilled post that you can edit or cancel. Bagbook never posts by itself. **Mint Issue 2026** should be enabled (you must connect the same wallet as the recap to mint).
10. Open `/leaderboard`. It reads onchain mint events. An empty table is fine until someone mints; there should be no demo banner once the live contract is configured.

## The problem

Coinbase tokenized stocks were first minted on Base in August 2026. Holding them is a new habit. There is no statement that says "you held Apple for 100 days" or "you've been in the market since August". Brokerages send that recap once a year. A wallet gets nothing.

## What Bagbook does

Bagbook reads one wallet's balance in every listed tokenized stock, every day since launch, and turns it into seven pages.

| Page | Colour | What it says |
| --- | --- | --- |
| 1. The cover | aurora | Issue 2026, the address, the first day it held a stock |
| 2. Time in | cyan | Days with at least one stock in the wallet |
| 3. The book | gold | How many names, how many still held, value today |
| 4. Best pick | gold | The name with the best approximate return |
| 5. Diamond hands | violet | The longest unbroken hold of one name |
| 6. The issue | holographic card | A collectible-style card, a one-liner, and a tier |
| 7. Mint it | ember | Mint the soulbound issue, download the card, share |

> Same wallet, same chain, same answer. The one-liner is a template, not a model.

## Architecture

```mermaid
flowchart TB
    API["api.coinbase.com/v1/tokenized-stocks"] --> Tokens["src/lib/tokens.ts"]
    Feeds["/nav-feeds + Chainlink on Base"] --> Prices["src/lib/prices.ts"]
    Gecko["GeckoTerminal"] --> Prices
    RPC["Base RPC: Multicall3 balanceOf"] --> Chain["src/lib/chain.ts"]
    Archive["Archive RPC: same call at each day's first block"] --> Chain
    Tokens --> Recap["src/lib/recap.ts"]
    Chain --> Recap
    Prices --> Recap
    Recap --> Player["/r/[address]: 7 pages"]
    Recap --> Card["/api/card: 1080x1350 PNG"]
    Recap --> Attest["/api/attest: signed stats"]
    Attest --> Mint["BagbookIssue.mint + ERC-8021 suffix"]
    Mint --> Board["/leaderboard, /club"]
```

| Piece | What it does | Where |
| --- | --- | --- |
| Token list | All 445 Coinbase tokenized stocks with `multiplier`, `nav_price`, `first_mint_date`. Paginated with `next_page_token`. Falls back to a saved snapshot if the API is down | `src/lib/tokens.ts`, `src/data/tokens-snapshot.json` |
| Day index | First Base block at or after 00:00 UTC for each day since 12 Aug 2026, found by interpolation search and saved | `src/lib/chain.ts`, `src/data/day-blocks.json` |
| Snapshots | One Multicall3 `balanceOf` across every token that existed that day, at that day's block | `src/lib/chain.ts` |
| Prices | Chainlink NAV feed `latestRoundData` where Coinbase lists a feed, then the API's `nav_price`, then the underlying stock's last close (Yahoo) times the share multiplier, then GeckoTerminal | `src/lib/prices.ts` |
| History | Underlying stock daily closes (Yahoo) times the share multiplier, used for approximate cost basis. DEX history is the fallback | `src/lib/prices.ts` |
| Recap | Days in, names, best pick, longest hold, tier, one-liner | `src/lib/recap.ts`, `src/lib/tiers.ts`, `src/lib/lines.ts` |
| Share card | Satori via `next/og`, with Bricolage Grotesque, Instrument Sans, and DM Mono | `src/app/api/card/[address]/route.tsx` |
| Contract | Soulbound ERC-721, one per address per year, tier stored, on-chain `tokenURI` | `contracts/src/BagbookIssue.sol` |
| Builder Code | ERC-8021 suffix appended to mint calldata | `src/lib/builderCode.ts` |

### Why daily snapshots, not transfer logs

Base now makes a block about every 0.2 seconds. Free RPCs cap `eth_getLogs` at 50,000 blocks (about three hours) and keep only a few weeks of logs. Rebuilding a wallet from `Transfer` events since August would take thousands of calls, and most free endpoints refuse anything that old.

Historical `eth_call` works on free archive endpoints. So Bagbook asks a simpler question 114 times: "what did this wallet hold at midnight UTC on this day?" Each answer is one multicall across every listed stock. A full recap is about 115 calls and runs in 20–40 seconds.

The trade-off: a position opened and closed inside one day is invisible. Hold time is counted in whole days.

## Numbers and how they're counted

- **Days in the market**: daily snapshots where the wallet held more than $0.50 of any stock.
- **The book**: distinct stocks the wallet ever held above $0.50 at a snapshot.
- **Longest hold**: the longest run of consecutive daily snapshots holding one stock.
- **Best pick**: highest `(value now + sold value − bought value) / bought value` among historically priced names with a material cost basis (at least $25 or 1% of the book). A buy or sell is any day-to-day balance change above 0.5%. Smaller changes are treated as accrual: balances creep up as distributions are reinvested, and that is not a purchase. Each change is priced at that day's underlying stock close times the multiplier, or a DEX close if Yahoo has no series. **Approximate.**
- **Multipliers**: shares shown are `tokens × multiplier` from the Coinbase API.

## Tiers

| Tier | Rule |
| --- | --- |
| Scout | Any tokenized stock, any size |
| Steward | Held one name 7+ days, or held 3+ names |
| Clutch | Held one name 30+ days across 3+ names |
| Diamond | Held one name 60+ days across 5+ names |

The tier is stored on chain in the Issue, so other Base apps can read it.

## Contract

`contracts/src/BagbookIssue.sol`, Solidity 0.8.24, no dependencies.

- `mint(tier, daysHeld, names, longestHold, sig)` is free. One per address per `year`. Emits `Transfer`, ERC-5192 `Locked`, and `IssueMinted`.
- `approve`, `setApprovalForAll`, `transferFrom`, and both `safeTransferFrom`s revert with `Soulbound()`. `locked(id)` is always true.
- When `attester` is set, `sig` must be the attester's EIP-191 signature over `(chainid, contract, holder, year, tier, daysHeld, names, longestHold)`. `/api/attest/<address>` produces it from the recap. With no attester, stats are self-reported, which is fine on testnet and wrong for mainnet.
- `tokenURI` is base64 JSON built on chain. The image is an on-chain SVG, or `imageBase + holder + ".png"` if the owner sets an image base.
- The owner can change the attester, open the next year, and set the image base. Nothing else.

Tests: mint and storage, events, one-per-year with a year roll, bad tier, every transfer path, attester (missing, wrong stats, wrong holder, valid), owner-only admin, interfaces, both `tokenURI` modes, and a fuzz over stats.

## Builder Code

Mint transactions end with an ERC-8021 attribution suffix from `ox/erc8021`. The code is the placeholder `bagbook` until one is registered on base.dev. Set `NEXT_PUBLIC_BUILDER_CODE` to switch. See [DEPLOY.md](DEPLOY.md#3-builder-code-erc-8021).

## Running it yourself

Copy `.env.example` to `.env.local` if you want to change anything. Every value is optional.

| Var | Default |
| --- | --- |
| `BASE_RPC_URL` | `https://base-rpc.publicnode.com` |
| `ARCHIVE_RPC_URLS` | Alchemy's public Base endpoint and Tenderly's public gateway |
| `NEXT_PUBLIC_BAGBOOK_ADDRESS` | `0xaac6b8951d3e83b986be91c1fd8a9d3010f76675` on the live site |
| `NEXT_PUBLIC_BAGBOOK_CHAIN_ID` | `8453` (Base mainnet) on the live site |
| `NEXT_PUBLIC_BAGBOOK_DEPLOY_BLOCK` | `65534108` on the live site |
| `NEXT_PUBLIC_BUILDER_CODE` | `bagbook` (placeholder) |
| `ATTESTER_PRIVATE_KEY` | empty: mints are self-reported |

`npm run seed:days` refreshes `src/data/day-blocks.json`. The app finds missing days on its own, so this only saves time on a cold start. `npm run shots` retakes the screenshots in `shots/` against a running server.

Deploy steps for the contract, Railway, and the Builder Code are in [DEPLOY.md](DEPLOY.md).

## Project layout

```
src/app/                  pages and API routes (Next.js 16, App Router)
src/components/           recap player, connect panel, mint button
src/lib/                  data: tokens, chain, prices, recap, tiers, lines
src/data/                 token snapshot, day→block index, demo leaderboard
contracts/                Foundry: BagbookIssue, tests, deploy script
scripts/                  recap CLI, day index seeder, screenshot script
shots/                    screenshots
```

## Libraries

Next.js 16, React 19, wagmi 3 with the Coinbase Smart Wallet and injected connectors, viem 2, ox (ERC-8021), TanStack Query, Fontsource. Foundry with forge-std.

## Known limitations

- Hold time is in whole days. A position opened and closed between two midnights is not seen.
- P&L is approximate. It uses underlying stock daily closes (and DEX history when that's missing), not your fills, and ignores gas and fees.
- The free archive endpoints can rate-limit. Failed days carry the previous day forward, and the count is in `meta.snapshotsFailed`. A paid archive RPC in `ARCHIVE_RPC_URLS` fixes this.
- The demo address `0x1879…304B` is a real public wallet chosen because it held five stocks from late August. It is not affiliated with this project.
- The leaderboard shows a labelled demo list until the contract is deployed and someone mints.
- The Issue contract is on Base mainnet at `0xaac6…6675`. A second deploy from `/deploy` would create a separate copy owned by whoever sends that transaction; the app points at the address above.
- The "not a US person" box is a self-attestation stored in your browser. It is not KYC.
- Not affiliated with Coinbase or Base. Not financial advice. Tokenized stocks carry no voting or shareholder rights.
