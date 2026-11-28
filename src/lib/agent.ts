/**
 * The Ballast agent, policy v1. Pure and deterministic: the same on-chain closes always give the same journal.
 * The browser re-runs this file on /verify against prices it re-reads from the feeds itself.
 *
 *  1. Every US trading day at the close, for each asset: 20-day volatility of daily returns and 20-day momentum.
 *  2. Target weight ∝ (1 / volatility) × (1 + momentum clamped to ±15%). Capped at 22%, floored at 4%.
 *  3. Rebalance only when one holding drifts more than 3 points from its target. Otherwise hold.
 *  4. Weekends and holidays: no close, no decision. The basket keeps Friday's prices.
 */
import { keccak256, toHex } from "viem";
import type { History } from "./history";

export const POLICY = { version: "ballast-v1", window: 20, momClamp: 0.15, cap: 0.22, floor: 0.04, band: 0.03 } as const;

export type Entry = {
  n: number;
  day: string;
  rounds: Record<string, string>;
  prices: Record<string, number>;
  before: Record<string, number>;
  target: Record<string, number>;
  turnover: number;
  nav: number;
  reason: string;
  prev: `0x${string}`;
  hash: `0x${string}`;
};

const r4 = (x: number) => Math.round(x * 1e4) / 1e4;
const r2 = (x: number) => Math.round(x * 100) / 100;

export function targetsAt(h: History, i: number, syms: string[]): Record<string, number> {
  const W = POLICY.window;
  const raw: Record<string, number> = {};
  for (const s of syms) {
    const c = h.closes[s];
    const rets: number[] = [];
    for (let k = i - W + 1; k <= i; k++) rets.push(c[k].p / c[k - 1].p - 1);
    const mean = rets.reduce((a, b) => a + b, 0) / W;
    const vol = Math.sqrt(rets.reduce((a, b) => a + (b - mean) ** 2, 0) / (W - 1)) || 1e-4;
    const mom = Math.max(-POLICY.momClamp, Math.min(POLICY.momClamp, c[i].p / c[i - W].p - 1));
    raw[s] = (1 / vol) * (1 + mom);
  }
  return capFloor(raw);
}

function capFloor(raw: Record<string, number>) {
  const keys = Object.keys(raw);
  let w: Record<string, number> = {};
  const tot = keys.reduce((a, k) => a + raw[k], 0);
  keys.forEach((k) => (w[k] = raw[k] / tot));
  for (let it = 0; it < 20; it++) {
    const fixed = keys.filter((k) => w[k] >= POLICY.cap || w[k] <= POLICY.floor);
    const fixedSum = fixed.reduce((a, k) => a + Math.min(POLICY.cap, Math.max(POLICY.floor, w[k])), 0);
    const free = keys.filter((k) => !fixed.includes(k));
    const freeSum = free.reduce((a, k) => a + w[k], 0);
    const next: Record<string, number> = {};
    fixed.forEach((k) => (next[k] = Math.min(POLICY.cap, Math.max(POLICY.floor, w[k]))));
    free.forEach((k) => (next[k] = freeSum > 0 ? (w[k] / freeSum) * (1 - fixedSum) : 0));
    w = next;
    if (keys.every((k) => w[k] <= POLICY.cap + 1e-9 && w[k] >= POLICY.floor - 1e-9)) break;
  }
  const out: Record<string, number> = {};
  keys.forEach((k) => (out[k] = r4(w[k])));
  return out;
}

export function hashEntry(e: Omit<Entry, "hash">): `0x${string}` {
  const ordered = { n: e.n, day: e.day, rounds: e.rounds, prices: e.prices, before: e.before, target: e.target, turnover: e.turnover, nav: e.nav, reason: e.reason, prev: e.prev, policy: POLICY.version };
  return keccak256(toHex(JSON.stringify(ordered)));
}

export type Run = { journal: Entry[]; nav: { day: string; v: number }[]; weights: Record<string, number>; checks: number };

export function runAgent(h: History, syms: string[]): Run {
  const W = POLICY.window;
  const journal: Entry[] = [];
  const nav: { day: string; v: number }[] = [];
  let units: Record<string, number> = {};
  let value = 100;
  let prev: `0x${string}` = `0x${"0".repeat(64)}`;
  let checks = 0;
  for (let i = W; i < h.days.length; i++) {
    const px = (s: string) => h.closes[s][i].p;
    if (Object.keys(units).length) value = syms.reduce((a, s) => a + units[s] * px(s), 0);
    const before: Record<string, number> = {};
    syms.forEach((s) => (before[s] = Object.keys(units).length ? r4((units[s] * px(s)) / value) : 0));
    const target = targetsAt(h, i, syms);
    checks++;
    const drift = Math.max(...syms.map((s) => Math.abs(before[s] - target[s])));
    const first = journal.length === 0;
    if (first || drift > POLICY.band) {
      const worst = syms.reduce((a, s) => (Math.abs(before[s] - target[s]) > Math.abs(before[a] - target[a]) ? s : a), syms[0]);
      const reason = first ? "Genesis: basket opened at target weights." : `${worst} drifted ${r2(Math.abs(before[worst] - target[worst]) * 100)} pts from target (band ${POLICY.band * 100} pts).`;
      const turnover = r4(syms.reduce((a, s) => a + Math.abs(before[s] - target[s]), 0) / 2);
      const rounds: Record<string, string> = {};
      const prices: Record<string, number> = {};
      syms.forEach((s) => ((rounds[s] = h.closes[s][i].r), (prices[s] = px(s))));
      const body = { n: journal.length + 1, day: h.days[i], rounds, prices, before, target, turnover, nav: r4(value), reason, prev };
      const hash = hashEntry(body);
      journal.push({ ...body, hash });
      prev = hash;
      units = {};
      syms.forEach((s) => (units[s] = (target[s] * value) / px(s)));
    }
    nav.push({ day: h.days[i], v: r4(value) });
  }
  const last = h.days.length - 1;
  const weights: Record<string, number> = {};
  syms.forEach((s) => (weights[s] = r4((units[s] * h.closes[s][last].p) / value)));
  return { journal, nav, weights, checks };
}

/** Buy-and-hold of any weights over the same window: the homepage playground. */
export function backtest(h: History, w: Record<string, number>, from = POLICY.window) {
  const syms = Object.keys(w).filter((s) => w[s] > 0);
  const tot = syms.reduce((a, s) => a + w[s], 0) || 1;
  const out: number[] = [];
  for (let i = from; i < h.days.length; i++) out.push(syms.reduce((a, s) => a + (w[s] / tot) * (h.closes[s][i].p / h.closes[s][from].p), 0) * 100);
  return out;
}

/** Each decision is a call: did the agent's new weights beat SPY until the next decision (or today)? */
export type Call = { n: number; from: string; to: string; agent: number; spy: number; won: boolean; open: boolean };
export function scoreCalls(h: History, run: Run, syms: string[]): Call[] {
  const idx = new Map(h.days.map((d, i) => [d, i]));
  return run.journal.map((e, k) => {
    const a = idx.get(e.day)!;
    const next = run.journal[k + 1];
    const b = next ? idx.get(next.day)! : h.days.length - 1;
    const agent = (syms.reduce((s, x) => s + e.target[x] * (h.closes[x][b].p / h.closes[x][a].p), 0) / syms.reduce((s, x) => s + e.target[x], 0) - 1) * 100;
    const spy = (h.closes.SPY[b].p / h.closes.SPY[a].p - 1) * 100;
    return { n: e.n, from: e.day, to: h.days[b], agent: r2(agent), spy: r2(spy), won: agent > spy, open: !next };
  });
}

/** Plain-English reading of a decision, built only from the entry's own numbers. */
export function tape(e: Entry): string {
  const syms = Object.keys(e.target);
  if (e.n === 1) {
    const top = [...syms].sort((a, b) => e.target[b] - e.target[a]).slice(0, 3);
    return `Opened the basket. Heaviest: ${top.map((s) => `${s} ${(e.target[s] * 100).toFixed(0)}%`).join(", ")}, the calmest and steadiest names over 20 days.`;
  }
  const d = syms.map((s) => ({ s, d: e.target[s] - e.before[s] })).sort((a, b) => a.d - b.d);
  const cut = d.filter((x) => x.d < -0.005).slice(0, 2);
  const add = d.filter((x) => x.d > 0.005).reverse().slice(0, 2);
  const f = (x: { s: string; d: number }) => `${x.s} ${x.d > 0 ? "+" : "−"}${Math.abs(x.d * 100).toFixed(1)} pts`;
  const parts = [];
  if (cut.length) parts.push(`Trimmed ${cut.map(f).join(", ")}`);
  if (add.length) parts.push(`added ${add.map(f).join(", ")}`);
  return `${parts.join("; ")}. ${(e.turnover * 100).toFixed(1)}% of the basket changed hands.`.replace(/^a/, "A");
}
