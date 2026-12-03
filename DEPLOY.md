# Deploying Bagbook

**Status.** The app is live at https://bagbook.up.railway.app (Railway, project `bagbook`). The Issue contract is live on Base mainnet:

- Contract: [`0xaac6b8951d3e83b986be91c1fd8a9d3010f76675`](https://basescan.org/address/0xaac6b8951d3e83b986be91c1fd8a9d3010f76675)
- Tx: [`0x4eb9254b613287af43bb024878b0a8eba888f42f65e49dcbdbae7a11eb7b92a1`](https://basescan.org/tx/0x4eb9254b613287af43bb024878b0a8eba888f42f65e49dcbdbae7a11eb7b92a1)
- Block: `65534108` (3 Dec 2026, 12:26 PM WAT)
- Owner: `0x3750e5aa1f9361234f01a97d0d3b23561191b3fd`
- Attester: none (self-reported mints until the owner sets one)
- `year()`: 2026
- Image base: `https://bagbook.up.railway.app/api/card/`

No attester key lives in this repo or on Railway. `/deploy` can still be used to create *another* copy; the app is pointed at the address above.

## Mainnet deploy: do it yourself from your own wallet

You never hand over a key or seed. The `/deploy` page sends one contract-creation transaction through *your* browser wallet. The wallet you connect becomes the contract **owner**. The attester starts off (zero address), so launch mints are self-reported. You can turn an attester on later from the owner wallet.

**If the wallet says "network fee estimation unsuccessful"**
That message usually comes from the wallet (OKX is a common one), not from the contract reverting. The creation transaction estimates cleanly on Base at about 1.91M gas, and the page now sends a gas limit (node estimate + 20%, or 2.5M as a fallback) plus EIP-1559 fees so the wallet can skip its own estimate. Still switch the wallet to **Base** first — the page shows a Switch to Base button. If OKX still won't show a confirm screen, try MetaMask or Rabby with the same address, or use Remix below.

**You need**
- A browser-extension wallet (MetaMask, Rabby, Coinbase Wallet extension). Smart Wallet is offered too but contract creation from a smart account is less tested; use an ordinary wallet if you can.
- About **0.0002 ETH on Base** in that wallet. The deploy uses roughly 1.9M gas, which at Base's usual fees is a fraction of a cent to a few cents. 0.0002 ETH is a generous cushion. To get ETH on Base: buy ETH on Coinbase and send it to your wallet address choosing the **Base** network, or use https://bridge.base.org to bridge from Ethereum mainnet.
- Pick the wallet carefully: whoever controls it controls the contract's admin functions.

**Steps**
1. Open https://bagbook.up.railway.app/deploy.
2. Press the browser-wallet button and approve the connection. Check the address shown is the one you want as owner, and the balance shows at least 0.0002 ETH on Base.
3. Optional: press **Estimate the cost**. The image base is prefilled with the live site (`https://bagbook.up.railway.app/api/card/`); leave it.
4. Type `DEPLOY` in the box and press **Deploy to Base mainnet**.
5. Your wallet opens. It should say **Base** and show a contract creation with no recipient. Confirm.
6. Wait for the green result block. Press **Check it on-chain**: it should say `✓ owner() = <your address> · year = 2026`.
7. Send back the three lines the page shows: the **contract address**, the **tx hash**, and the **block number**. They are public, safe to paste. Never paste a private key or recovery phrase.

If the transaction reverts, nothing was deployed and you only lost a tiny amount of gas. If your wallet won't show the transaction, try another browser wallet, or use Remix below.

**After you send the address**
1. On Railway (service `bagbook`) set `NEXT_PUBLIC_BAGBOOK_ADDRESS` to the contract, `NEXT_PUBLIC_BAGBOOK_CHAIN_ID=8453`, and `NEXT_PUBLIC_BAGBOOK_DEPLOY_BLOCK` to the block, then redeploy (these are baked in at build time).
2. Mint opens on the recap page, and the leaderboard and club start reading real `IssueMinted` events.
3. Before promoting it widely, set an attester: make a fresh empty key, call `setAttester(<address>)` from the owner wallet, and put that key in Railway as `ATTESTER_PRIVATE_KEY`. Until then anyone can mint with any tier. See section 4.
4. Optional: verify the source on Basescan (below), and register the Builder Code (section 3).

### Fallback: Remix with an injected wallet
1. Open https://remix.ethereum.org and create `BagbookIssue.sol`, pasting `contracts/src/BagbookIssue.sol`.
2. Compiler tab: Solidity **0.8.24**, EVM version **shanghai**, optimizer **on, 200 runs**, and **Enable via-IR** under Advanced Configurations. (Different settings give different bytecode. That still works but won't match the verified build.)
3. Deploy tab: Environment **Injected Provider**, confirm it shows **Custom (8453)** (Base). Constructor: `_owner` = your address, `_attester` = `0x0000000000000000000000000000000000000000`, `_year` = `2026`, `_imageBase` = `https://bagbook.up.railway.app/api/card/`. Press **transact** and confirm in the wallet.
4. Copy the deployed address, the tx hash and the block from Remix and send them back.

### Verify on Basescan (optional)
`contracts/verify/standard-input.json` is the exact Standard-JSON-Input for the build. On Basescan, open the contract → Verify & Publish → **Solidity (Standard-Json-Input)**, compiler `v0.8.24+commit.e11b9ed9`, upload that file. Constructor arguments (ABI-encoded) can be produced with:
`cast abi-encode "constructor(address,address,uint16,string)" <owner> 0x0000000000000000000000000000000000000000 2026 "https://bagbook.up.railway.app/api/card/"`

### How the page was tested
`npm run test:deploy-data` and `node scripts/test-deploy-page.mjs` run the same calldata and the same page against a local anvil node (chain id 8453) with a stand-in wallet: deploy, `owner()` read-back, and a test mint all pass. Nothing was sent to mainnet.

## Reference: other deploy routes

### Base Sepolia first (Foundry)

You need Foundry and a Base Sepolia key with a little test ETH (any Base Sepolia faucet works). Import the key into Foundry's encrypted keystore so it never sits in a file or your shell history:

```bash
cast wallet import bagbook-deployer --interactive
```

Then, from `contracts/`:

```bash
forge test
forge script script/Deploy.s.sol \
  --rpc-url base_sepolia \
  --account bagbook-deployer \
  --broadcast
```

Optional env for the script:

| Var | Default | What it sets |
| --- | --- | --- |
| `BAGBOOK_OWNER` | the deployer | Who can set the attester, year, and image base |
| `BAGBOOK_ATTESTER` | none | Address whose signature the mint requires. Leave it unset for self-reported stats (fine on testnet) |
| `BAGBOOK_IMAGE_BASE` | `""` | If set, `tokenURI` points `image` at `<base><holder>.png`, e.g. `https://bagbook.up.railway.app/api/card/`. If empty, the image is an on-chain SVG |

The script prints `BagbookIssue 0x…`. Note the address and the deploy block.

Verify on Basescan (needs a Basescan/Etherscan API key in `ETHERSCAN_API_KEY`):

```bash
forge verify-contract <address> src/BagbookIssue.sol:BagbookIssue \
  --chain base-sepolia \
  --constructor-args $(cast abi-encode "constructor(address,address,uint16,string)" <owner> <attester-or-0x0> 2026 "<image-base>")
```

### App: Railway

The app is a standard Next.js server (`npm run build`, `npm start`). Railway's Node builder picks that up without a config file.

```bash
railway init        # new project
railway up          # deploy from this folder
railway domain      # get a public URL
```

Set these variables in Railway:

| Var | Value |
| --- | --- |
| `NEXT_PUBLIC_APP_URL` | the Railway URL, e.g. `https://bagbook.up.railway.app` |
| `NEXT_PUBLIC_BAGBOOK_ADDRESS` | the contract from step 1 |
| `NEXT_PUBLIC_BAGBOOK_CHAIN_ID` | `84532` (Sepolia) or `8453` (mainnet) |
| `NEXT_PUBLIC_BAGBOOK_DEPLOY_BLOCK` | the deploy block, so the leaderboard scan starts there |
| `NEXT_PUBLIC_BUILDER_CODE` | your registered Builder Code (step 3) |
| `ATTESTER_PRIVATE_KEY` | optional, see below |
| `ARCHIVE_RPC_URLS` | optional, a paid archive RPC if the free ones rate-limit |

`NEXT_PUBLIC_*` values are baked in at build time, so redeploy after changing them.

Recaps are cached on disk for 30 minutes. Railway's disk is ephemeral, so a redeploy clears the cache. That only costs one slow first read per address.

## 3. Builder Code (ERC-8021)

1. Open [base.dev](https://base.dev) → Settings → Project Settings → Builder Code, and register a code for Bagbook.
2. Set `NEXT_PUBLIC_BUILDER_CODE` to it and redeploy.

Every mint transaction from the app ends with the ERC-8021 suffix built by `ox/erc8021` (`src/lib/builderCode.ts`). With the placeholder `bagbook` the suffix is `0x626167626f6f6b070080218021802180218021802180218021` and attributes nothing until the code is registered.

## 4. Attester (recommended before mainnet)

Without an attester, anyone can call `mint(3, …)` and claim Diamond. With one:

1. Make a fresh key that holds nothing: `cast wallet new`.
2. Owner calls `setAttester(<that address>)` (or pass `BAGBOOK_ATTESTER` at deploy).
3. Put the private key in Railway as `ATTESTER_PRIVATE_KEY` (server-only, never `NEXT_PUBLIC_`).

`/api/attest/<address>` then computes the recap and signs `(chainid, contract, holder, year, tier, daysHeld, names, longestHold)`. The contract rejects any other numbers.

## 5. Base mainnet

Same as step 1 with `--rpc-url base`. Gas is the only cost:

- Deploy: about 1.83M gas (forge gas report). At 0.005–0.05 gwei that is roughly 0.00001–0.0001 ETH, plus a small L1 data fee. Check `forge script` without `--broadcast` for the exact estimate on the day.
- Each mint is paid by the minter: about 140–150k gas, a fraction of a cent.

Don't deploy to mainnet until the attester is set and the app points at the mainnet address.
