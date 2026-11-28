import { isAddress, parseEther, parseUnits, type Hex } from "viem";
import { SYMBOLS } from "@/lib/assets";
import { runAgent } from "@/lib/agent";
import { getHistory } from "@/lib/serverHistory";
import { ethUsd, planBuy, planRebalance } from "@/lib/trade";

export const dynamic = "force-dynamic";
const MAX_USD = Number(process.env.MAX_BUY_USD || 2000);

/** Builds the transactions for the user's own wallet to sign. The server never holds funds or keys. */
export async function POST(req: Request) {
  const b = (await req.json().catch(() => ({}))) as { user?: string; mode?: string; pay?: string; amount?: string; slippageBps?: number };
  if (!b.user || !isAddress(b.user)) return Response.json({ error: "Connect a wallet first." }, { status: 400 });
  const slip = Math.min(500, Math.max(30, Number(b.slippageBps) || 150));
  const h = await getHistory();
  const w = runAgent(h, SYMBOLS).weights;
  try {
    if (b.mode === "rebalance") return Response.json(await planRebalance(b.user as Hex, w, slip));
    const pay = b.pay === "USDG" ? "USDG" : "ETH";
    const amt = Number(b.amount);
    if (!(amt > 0)) return Response.json({ error: "Enter an amount." }, { status: 400 });
    const eth = await ethUsd();
    const usd = pay === "ETH" ? amt * eth : amt;
    if (usd > MAX_USD) return Response.json({ error: `Beta cap: $${MAX_USD} per buy.` }, { status: 400 });
    if (usd < 5) return Response.json({ error: "Minimum $5, so each of the nine swaps is worth its gas." }, { status: 400 });
    const amountIn = pay === "ETH" ? parseEther(String(amt)) : parseUnits(String(amt), 6);
    return Response.json({ ...(await planBuy(b.user as Hex, pay, amountIn, w, slip, usd)), usd, ethUsd: eth });
  } catch (e) {
    return Response.json({ error: (e as Error).message.slice(0, 200) }, { status: 500 });
  }
}
