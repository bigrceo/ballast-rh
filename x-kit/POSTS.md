# Ballast: X kit

**Name**: Ballast · **Handle**: @ballast_rh (or @ballastfi) · **Ticker**: $BALLAST
**Avatar**: avatar.png · **Banner**: banner.png (1500×500)
**Site**: ballast-rh.vercel.app (ballast.fi once bought)

## Bio (≤160)
The stock basket an agent keeps level. 9 tokenized stocks on Robinhood Chain, settled in USDG. Every rebalance hashed and verifiable on-chain.

## Warm-up posts

**1. Thesis**
Robinhood Chain now has lending for stock tokens, yield on USDG and options agents.

Nobody is holding the basket for you.

Ballast does. Nine stock tokens, one click, rebalanced by an agent that shows its work.

**2. How it works** (attach a screen recording of the playground)
How Ballast works:

→ Pick the basket: NVDA, MSFT, GOOGL, AAPL, AMZN, META, TSLA, SPY, QQQ
→ The agent weights it by calm and trend, cap 22%, floor 4%
→ It only trades when a holding drifts 3 pts
→ Every decision is hashed against the Chainlink round it used

**3. Verify**
Don't trust the agent. Re-run it.

/verify re-reads every Chainlink round from Robinhood Chain in your browser, replays the policy and recomputes each hash.

11 decisions. 11 / 11 verified on-chain.

**4. Playground**
Drag NVDA to 100%. Then TSLA. Then index only.

The Ballast playground replays your mix on the same on-chain closes the agent used, next to the agent's curve.

Most people's first mix loses to four lines of rules.

**5. Paper mode**
No deposit needed.

Buy the basket in paper USDG at live on-chain prices and watch it move with the market. Real USDG buys come after audit, and the site says so until they're live.

**6. Builders**
npx github:bigrceo/ballast-rh

Live stock prices straight from Robinhood Chain in your terminal. Agents read /llms.txt. All code is public.

## Launch post (no CA)
$BALLAST is live on Pons.

The stock basket an agent keeps level. Nine tokenized US stocks on Robinhood Chain, settled in USDG, with every rebalance verifiable on-chain.

Paper mode, no deposit: ballast-rh.vercel.app

CA ↓

## CA reply (after launch)
CA: 0x…
Then run `./set-ca.sh 0x…` from ~/basket-rh to show it on the site.
