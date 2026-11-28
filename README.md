# Ballast

An agent-run basket of tokenized US stocks on Robinhood Chain (chain 4663), settled in USDG.

- **Live prices**: the browser reads the Chainlink feeds of NVDA, MSFT, GOOGL, AAPL, AMZN, META, TSLA, SPY and QQQ straight from Robinhood Chain (multicall, every 20 s).
- **The agent**: `src/lib/agent.ts`, policy `ballast-v1`. Inverse volatility × momentum, cap 22 %, floor 4 %, 3-point drift band, US closes only.
- **Journal**: every decision records the Chainlink round per stock and is keccak-hashed with the previous hash. `/verify` re-reads the rounds on-chain and recomputes the chain in your browser.
- **Paper desk**: buy the basket at live prices with no deposit.
- **Real mode (beta)**: connect any browser wallet, pay with ETH or USDG, and the nine stock tokens land in your own wallet. One Uniswap v4 swap per stock through the Karat router, each with a minimum output; batched into one signature on EIP-5792 wallets. "Rebalance my wallet" sells what is above the agent's targets and buys what is below. `src/lib/trade.ts`, `POST /api/plan`.
- **Board**: post a playground mix; the server re-scores it from on-chain closes (Neon Postgres, table `bl_mixes`).

```bash
npx github:bigrceo/ballast-rh   # live prices from the chain
npm i && npm run dev            # the site
./set-ca.sh 0x…                 # set the token CA on Vercel and redeploy
```

Data for agents: `/llms.txt`, `/api/history`, `/api/plan`, `/api/holdings`, `/api/mixes`.

Env: `DATABASE_URL` (board), `NEXT_PUBLIC_TOKEN_CA`, `NEXT_PUBLIC_X_URL`, `MAX_BUY_USD` (default 2000).
