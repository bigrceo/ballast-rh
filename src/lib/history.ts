/**
 * Daily closes rebuilt from Chainlink rounds on Robinhood Chain.
 * For every feed we read every round of the current phase (multicall), then keep, for each New York
 * trading day, the last round updated before 16:00 ET. Each close keeps its roundId so anyone can re-read it.
 */
import { client, FEED_ABI, FEED_DECIMALS } from "./chain";
import { ASSETS } from "./assets";
import { nyParts } from "./market";

export type Close = { p: number; r: string; t: number };
export type History = { days: string[]; closes: Record<string, Close[]>; builtAt: number; block: string };

async function rounds(feed: `0x${string}`) {
  const latest = await client.readContract({ address: feed, abi: FEED_ABI, functionName: "latestRoundData" });
  const id = latest[0];
  const phase = id >> 64n;
  const last = id & ((1n << 64n) - 1n);
  const ids: bigint[] = [];
  for (let i = 1n; i <= last; i++) ids.push((phase << 64n) | i);
  const out: { r: bigint; p: number; t: number }[] = [];
  for (let k = 0; k < ids.length; k += 1500) {
    const chunk = ids.slice(k, k + 1500);
    const res = await client.multicall({ contracts: chunk.map((r) => ({ address: feed, abi: FEED_ABI, functionName: "getRoundData", args: [r] }) as const), allowFailure: true });
    res.forEach((x, j) => {
      if (x.status === "success" && x.result[3] > 0n) out.push({ r: chunk[j], p: Number(x.result[1]) / 10 ** FEED_DECIMALS, t: Number(x.result[3]) });
    });
  }
  return out;
}

export async function buildHistory(): Promise<History> {
  const block = await client.getBlockNumber();
  const per = await Promise.all(ASSETS.map((a) => rounds(a.feed)));
  const byDay = ASSETS.map((_, i) => {
    const m = new Map<string, Close>();
    for (const x of per[i]) {
      const n = nyParts(new Date(x.t * 1000));
      if (n.wd === "Sat" || n.wd === "Sun" || n.h >= 16) continue;
      if (n.h * 60 + n.m < 570) continue;
      const prev = m.get(n.date);
      if (!prev || x.t > prev.t) m.set(n.date, { p: x.p, r: x.r.toString(), t: x.t });
    }
    return m;
  });
  const days = [...byDay[0].keys()].filter((d) => byDay.every((m) => m.has(d))).sort();
  const closes: Record<string, Close[]> = {};
  ASSETS.forEach((a, i) => (closes[a.symbol] = days.map((d) => byDay[i].get(d)!)));
  return { days, closes, builtAt: Date.now(), block: block.toString() };
}
