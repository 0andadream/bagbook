export function Footer() {
  return (
    <footer className="wrap foot">
      <div>
        <h5>Small print</h5>
        <p style={{ margin: 0 }}>
          <b>Not financial advice.</b> Bagbook is a read-only recap of public onchain data. Coinbase tokenized stocks give economic
          exposure only: <b>no voting or shareholder rights</b>. P&amp;L figures are approximate. Bagbook is{" "}
          <b>not available to US persons</b>. Not affiliated with Coinbase or Base.
        </p>
      </div>
      <div>
        <h5>Data sources</h5>
        <ul>
          <li>Coinbase Tokenized Stocks API: token list, multipliers, NAV</li>
          <li>Base mainnet RPC: balances via Multicall3 (daily archive snapshots)</li>
          <li>Chainlink NAV feeds on Base: current prices</li>
          <li>Yahoo Finance daily closes × share multiplier: P&amp;L history</li>
          <li>GeckoTerminal: DEX fallback prices</li>
        </ul>
      </div>
      <div>
        <h5>Build</h5>
        <ul>
          <li>
            <a href="https://github.com/0andadream/bagbook">github.com/0andadream/bagbook</a>
          </li>
          <li>Soulbound Issue NFT on Base</li>
          <li>Built on Base</li>
        </ul>
      </div>
    </footer>
  );
}
