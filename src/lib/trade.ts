/**
 * Real buys and rebalances, signed by the user's own wallet. Nothing is custodied.
 * Each leg is one swap on the Uniswap v4 pools of Robinhood Chain through the Karat router
 * (it accepts native ETH and any multi-hop path). Quotes come from the Uniswap v4 Quoter at request time,
 * and every swap carries a minimum output, so a moved price reverts the swap instead of filling badly.
 */
import { encodeFunctionData, parseAbi, type Hex } from "viem";
import routes from "./routes.json";
import { client, FEED_ABI, FEED_DECIMALS, USDG } from "./chain";
import { ASSETS } from "./assets";

export const ROUTER = "0x5b03ca37137feb729a9e4427c5683998b4ab09e3" as const;
const QUOTER = "0x8dc178efb8111bb0973dd9d722ebeff267c98f94" as const;
const ETH = "0x0000000000000000000000000000000000000000" as const;

export const ROUTER_ABI = parseAbi([
  "struct PoolKey { address currency0; address currency1; uint24 fee; int24 tickSpacing; address hooks; }",
  "struct Hop { PoolKey key; bool zeroForOne; }",
  "function swapExactInput(Hop[] path, uint256 amountIn, uint256 minOut, address to) payable returns (uint256 amountOut)",
]);
const QUOTER_ABI = parseAbi([
  "struct PoolKey { address currency0; address currency1; uint24 fee; int24 tickSpacing; address hooks; }",
  "struct QuoteExactSingleParams { PoolKey poolKey; bool zeroForOne; uint128 exactAmount; bytes hookData; }",
  "struct PathKey { address intermediateCurrency; uint24 fee; int24 tickSpacing; address hooks; bytes hookData; }",
  "struct QuoteExactParams { address exactCurrency; PathKey[] path; uint128 exactAmount; }",
  "function quoteExactInputSingle(QuoteExactSingleParams params) view returns (uint256 amountOut, uint256 gasEstimate)",
  "function quoteExactInput(QuoteExactParams params) view returns (uint256 amountOut, uint256 gasEstimate)",
]);
export const ERC20_ABI = parseAbi([
  "function balanceOf(address) view returns (uint256)",
  "function allowance(address owner, address spender) view returns (uint256)",
  "function approve(address spender, uint256 value) returns (bool)",
]);

type Pool = { c0: string; c1: string; fee: number; tickSpacing: number; liquidity: string };
type Key = { currency0: Hex; currency1: Hex; fee: number; tickSpacing: number; hooks: Hex };
type Hop = { key: Key; zeroForOne: boolean };
const ALL = routes as Pool[];
const keyOf = (p: Pool): Key => ({ currency0: p.c0 as Hex, currency1: p.c1 as Hex, fee: p.fee, tickSpacing: p.tickSpacing, hooks: ETH });
function pools(a: string, b: string) {
  const x = a.toLowerCase(), y = b.toLowerCase();
  return ALL.filter((p) => (p.c0 === x && p.c1 === y) || (p.c0 === y && p.c1 === x)).sort((p, q) => (BigInt(q.liquidity) > BigInt(p.liquidity) ? 1 : -1));
}
function paths(from: string, to: string): Hop[][] {
  const f = from.toLowerCase(), t = to.toLowerCase();
  const out: Hop[][] = pools(f, t).slice(0, 4).map((p) => [{ key: keyOf(p), zeroForOne: p.c0 === f }]);
  for (const mid of [ETH, USDG.address.toLowerCase()]) {
    if (mid === f || mid === t) continue;
    for (const a of pools(f, mid).slice(0, 2)) for (const b of pools(mid, t).slice(0, 2)) out.push([{ key: keyOf(a), zeroForOne: a.c0 === f }, { key: keyOf(b), zeroForOne: b.c0 === mid }]);
  }
  return out;
}

async function quote(path: Hop[], from: string, amountIn: bigint): Promise<bigint | null> {
  try {
    if (path.length === 1) {
      const [o] = await client.readContract({ address: QUOTER, abi: QUOTER_ABI, functionName: "quoteExactInputSingle", args: [{ poolKey: path[0].key, zeroForOne: path[0].zeroForOne, exactAmount: amountIn, hookData: "0x" }] });
      return o;
    }
    const pk = path.map((h) => ({ intermediateCurrency: (h.zeroForOne ? h.key.currency1 : h.key.currency0) as Hex, fee: h.key.fee, tickSpacing: h.key.tickSpacing, hooks: h.key.hooks, hookData: "0x" as Hex }));
    const [o] = await client.readContract({ address: QUOTER, abi: QUOTER_ABI, functionName: "quoteExactInput", args: [{ exactCurrency: from as Hex, path: pk, exactAmount: amountIn }] });
    return o;
  } catch {
    return null;
  }
}

async function best(from: string, to: string, amountIn: bigint) {
  const ps = paths(from, to);
  const qs = await Promise.all(ps.map((p) => quote(p, from, amountIn)));
  let i = -1;
  qs.forEach((q, k) => { if (q && (i < 0 || q > qs[i]!)) i = k; });
  return i < 0 ? null : { path: ps[i], out: qs[i]! };
}

export type Step = { label: string; to: Hex; data: Hex; value: string; approve?: { token: Hex; amount: string } };
export type Leg = { symbol: string; side: "buy" | "sell"; amountIn: string; out: string; minOut: string; hops: number; usd: number };
export type Plan = { pay: "ETH" | "USDG"; legs: Leg[]; steps: Step[]; skipped: string[]; slippageBps: number };

const minus = (v: bigint, bps: number) => (v * BigInt(10_000 - bps)) / 10_000n;
const swapStep = (label: string, path: Hop[], amountIn: bigint, minOut: bigint, to: Hex, value: bigint): Step => ({
  label, to: ROUTER, value: value.toString(),
  data: encodeFunctionData({ abi: ROUTER_ABI, functionName: "swapExactInput", args: [path, amountIn, minOut, to] }),
});
const approveStep = (token: Hex, amount: bigint, symbol: string): Step => ({
  label: `Allow ${symbol} for the swap router`, to: token, value: "0",
  data: encodeFunctionData({ abi: ERC20_ABI, functionName: "approve", args: [ROUTER, amount] }),
  approve: { token, amount: amount.toString() },
});

async function prices() {
  const r = await client.multicall({ allowFailure: false, contracts: ASSETS.map((a) => ({ address: a.feed, abi: FEED_ABI, functionName: "latestRoundData" }) as const) });
  return Object.fromEntries(ASSETS.map((a, i) => [a.symbol, Number(r[i][1]) / 10 ** FEED_DECIMALS]));
}

/** Buy the basket at the given weights with `amountIn` of ETH or USDG. */
export async function planBuy(user: Hex, pay: "ETH" | "USDG", amountIn: bigint, weights: Record<string, number>, slippageBps = 150, payUsd = 0): Promise<Plan> {
  const from = pay === "ETH" ? ETH : USDG.address;
  const legsIn = ASSETS.filter((a) => (weights[a.symbol] ?? 0) > 0);
  const tot = legsIn.reduce((s, a) => s + weights[a.symbol], 0);
  let left = amountIn;
  const parts = legsIn.map((a, i) => {
    const v = i === legsIn.length - 1 ? left : (amountIn * BigInt(Math.round((weights[a.symbol] / tot) * 1e6))) / 1_000_000n;
    left -= v;
    return { a, v };
  });
  const quotes = await Promise.all(parts.map((p) => best(from, p.a.token, p.v)));
  const legs: Leg[] = [], steps: Step[] = [], skipped: string[] = [];
  let spend = 0n;
  parts.forEach((p, i) => {
    const q = quotes[i];
    if (!q || p.v === 0n) { skipped.push(p.a.symbol); return; }
    const minOut = minus(q.out, slippageBps);
    spend += p.v;
    legs.push({ symbol: p.a.symbol, side: "buy", amountIn: p.v.toString(), out: q.out.toString(), minOut: minOut.toString(), hops: q.path.length, usd: payUsd * (weights[p.a.symbol] / tot) });
    steps.push(swapStep(`Buy ${p.a.symbol}`, q.path, p.v, minOut, user, pay === "ETH" ? p.v : 0n));
  });
  if (pay === "USDG" && spend > 0n) steps.unshift(approveStep(USDG.address, spend, "USDG"));
  return { pay, legs, steps, skipped, slippageBps };
}

export type Holding = { symbol: string; token: Hex; balance: string; units: number; price: number; usd: number; weight: number; target: number };

export async function readHoldings(user: Hex, target: Record<string, number>): Promise<{ rows: Holding[]; total: number }> {
  const [px, bals] = await Promise.all([
    prices(),
    client.multicall({ allowFailure: false, contracts: ASSETS.map((a) => ({ address: a.token, abi: ERC20_ABI, functionName: "balanceOf", args: [user] }) as const) }),
  ]);
  const rows = ASSETS.map((a, i) => {
    const units = Number(bals[i]) / 1e18;
    return { symbol: a.symbol, token: a.token, balance: bals[i].toString(), units, price: px[a.symbol], usd: units * px[a.symbol], weight: 0, target: target[a.symbol] ?? 0 };
  });
  const total = rows.reduce((s, r) => s + r.usd, 0);
  rows.forEach((r) => (r.weight = total > 0 ? r.usd / total : 0));
  return { rows, total };
}

/**
 * Bring the wallet's stock tokens to the agent's weights: sell what is above target into ETH,
 * then buy what is below with the ETH those sells are guaranteed to return (their minimum outputs).
 */
export async function planRebalance(user: Hex, target: Record<string, number>, slippageBps = 150, minTradeUsd = 1): Promise<Plan & { total: number; holdings: Holding[] }> {
  const { rows, total } = await readHoldings(user, target);
  if (total < 5) return { pay: "ETH", legs: [], steps: [], skipped: [], slippageBps, total, holdings: rows };
  const sells = rows.filter((r) => r.usd - r.target * total > minTradeUsd);
  const buys = rows.filter((r) => r.target * total - r.usd > minTradeUsd);
  const legs: Leg[] = [], steps: Step[] = [], skipped: string[] = [];
  let ethFromSells = 0n;
  for (const r of sells) {
    const sellUnits = BigInt(Math.floor(((r.usd - r.target * total) / r.price) * 1e18));
    const q = await best(r.token, ETH, sellUnits);
    if (!q) { skipped.push(r.symbol); continue; }
    const minOut = minus(q.out, slippageBps);
    ethFromSells += minOut;
    legs.push({ symbol: r.symbol, side: "sell", amountIn: sellUnits.toString(), out: q.out.toString(), minOut: minOut.toString(), hops: q.path.length, usd: r.usd - r.target * total });
    steps.push(approveStep(r.token, sellUnits, r.symbol), swapStep(`Sell ${r.symbol}`, q.path, sellUnits, minOut, user, 0n));
  }
  const need = buys.reduce((s, r) => s + (r.target * total - r.usd), 0);
  for (const r of buys) {
    const share = (r.target * total - r.usd) / need;
    const ethIn = (ethFromSells * BigInt(Math.floor(share * 1e6))) / 1_000_000n;
    if (ethIn === 0n) continue;
    const q = await best(ETH, r.token, ethIn);
    if (!q) { skipped.push(r.symbol); continue; }
    const minOut = minus(q.out, slippageBps);
    legs.push({ symbol: r.symbol, side: "buy", amountIn: ethIn.toString(), out: q.out.toString(), minOut: minOut.toString(), hops: q.path.length, usd: r.target * total - r.usd });
    steps.push(swapStep(`Buy ${r.symbol}`, q.path, ethIn, minOut, user, ethIn));
  }
  return { pay: "ETH", legs, steps, skipped, slippageBps, total, holdings: rows };
}

export async function ethUsd(): Promise<number> {
  // ETH/USD Chainlink feed is not in our set; price ETH through the deepest ETH/USDG pool instead.
  const q = await best(ETH, USDG.address, 10n ** 16n);
  return q ? (Number(q.out) / 1e6) * 100 : 0;
}
