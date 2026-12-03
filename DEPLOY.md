# Deploying Bagbook

Nothing here has been deployed yet. No contract is live on Base Sepolia or Base mainnet, and the app is not hosted. The throwaway key on the build machine held 0 ETH on Base Sepolia, so the testnet deploy was skipped instead of funded.

## 1. Contract: Base Sepolia first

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

## 2. App: Railway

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
