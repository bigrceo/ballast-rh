# Ballast

An agent-run basket of tokenized US stocks on Robinhood Chain (chain 4663), settled in USDG.

- **Live prices**: the browser reads the Chainlink feeds of NVDA, MSFT, GOOGL, AAPL, AMZN, META, TSLA, SPY and QQQ straight from Robinhood Chain (multicall, every 20 s).
- **The agent**: `src/lib/agent.ts`, policy `ballast-v1`. Inverse volatility × momentum, cap 22 %, floor 4 %, 3-point drift band, US closes only.
- **Journal**: every decision records the Chainlink round per stock and is keccak-hashed with the previous hash. `/verify` re-reads the rounds on-chain and recomputes the chain in your browser.
- **Paper desk**: buy the basket at live prices with no deposit. Real USDG buys are not switched on yet.

```bash
npx github:bigrceo/ballast-rh   # live prices from the chain
npm i && npm run dev            # the site
./set-ca.sh 0x…                 # set the token CA on Vercel and redeploy
```

Data for agents: `/llms.txt`, `/api/history`.
