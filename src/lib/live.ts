"use client";
import { useEffect, useState } from "react";
import { client, FEED_ABI, FEED_DECIMALS } from "./chain";
import { ASSETS } from "./assets";
import type { History } from "./history";
import seed from "./history.seed.json";

export type Quote = { p: number; t: number; r: string };

/** Latest Chainlink round of every asset, read straight from Robinhood Chain by this browser. */
export function useLivePrices(ms = 20_000) {
  const [q, setQ] = useState<Record<string, Quote> | null>(null);
  const [block, setBlock] = useState<bigint | null>(null);
  const [err, setErr] = useState(false);
  useEffect(() => {
    let dead = false;
    const tick = async () => {
      try {
        const [res, b] = await Promise.all([
          client.multicall({ contracts: ASSETS.map((a) => ({ address: a.feed, abi: FEED_ABI, functionName: "latestRoundData" }) as const), allowFailure: false }),
          client.getBlockNumber(),
        ]);
        if (dead) return;
        const o: Record<string, Quote> = {};
        ASSETS.forEach((a, i) => (o[a.symbol] = { p: Number(res[i][1]) / 10 ** FEED_DECIMALS, t: Number(res[i][3]), r: res[i][0].toString() }));
        setQ(o);
        setBlock(b);
        setErr(false);
      } catch {
        if (!dead) setErr(true);
      }
    };
    tick();
    const id = setInterval(tick, ms);
    return () => ((dead = true), clearInterval(id));
  }, [ms]);
  return { q, block, err };
}

export function useHistory() {
  const [h, setH] = useState<History>(seed as History);
  useEffect(() => {
    fetch("/api/history").then((r) => r.json()).then(setH).catch(() => {});
  }, []);
  return h;
}
