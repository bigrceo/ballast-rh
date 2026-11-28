import { isAddress, type Hex } from "viem";
import { SYMBOLS } from "@/lib/assets";
import { runAgent } from "@/lib/agent";
import { getHistory } from "@/lib/serverHistory";
import { readHoldings } from "@/lib/trade";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const user = new URL(req.url).searchParams.get("user") ?? "";
  if (!isAddress(user)) return Response.json({ error: "bad address" }, { status: 400 });
  const w = runAgent(await getHistory(), SYMBOLS).weights;
  return Response.json(await readHoldings(user as Hex, w));
}
