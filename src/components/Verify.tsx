"use client";
import { useMemo, useState } from "react";
import { ASSETS, SYMBOLS } from "@/lib/assets";
import { hashEntry, POLICY, runAgent, tape, type Entry } from "@/lib/agent";
import { client, explorerAddress, FEED_ABI, FEED_DECIMALS } from "@/lib/chain";
import { useHistory } from "@/lib/live";
import { short } from "@/lib/fmt";
import { Status } from "./Chrome";
import { Brand, Logo } from "./Logos";

type Check = { state: "idle" | "running" | "ok" | "fail"; note?: string };

export function Verify() {
  const h = useHistory();
  const run = useMemo(() => runAgent(h, SYMBOLS), [h]);
  const [checks, setChecks] = useState<Record<number, Check>>({});
  const feedOf = Object.fromEntries(ASSETS.map((a) => [a.symbol, a.feed]));

  async function check(e: Entry) {
    setChecks((c) => ({ ...c, [e.n]: { state: "running" } }));
    try {
      const res = await client.multicall({ allowFailure: false, contracts: SYMBOLS.map((s) => ({ address: feedOf[s], abi: FEED_ABI, functionName: "getRoundData", args: [BigInt(e.rounds[s])] }) as const) });
      const bad = SYMBOLS.filter((s, i) => Number(res[i][1]) / 10 ** FEED_DECIMALS !== e.prices[s]);
      if (bad.length) throw new Error(`On-chain price differs for ${bad.join(", ")}`);
      const { hash, ...body } = e;
      if (hashEntry(body) !== hash) throw new Error("Hash does not match the entry body");
      const prev = run.journal[e.n - 2];
      if (prev && prev.hash !== e.prev) throw new Error("Chain broken: prev hash mismatch");
      setChecks((c) => ({ ...c, [e.n]: { state: "ok", note: `${SYMBOLS.length} rounds re-read from Robinhood Chain, hash recomputed, link to ${e.n > 1 ? `№ ${e.n - 1}` : "genesis"} intact.` } }));
    } catch (err) {
      setChecks((c) => ({ ...c, [e.n]: { state: "fail", note: (err as Error).message.slice(0, 160) } }));
    }
  }
  const all = async () => { for (const e of run.journal) await check(e); };
  const head = run.journal[run.journal.length - 1];
  const okCount = Object.values(checks).filter((c) => c.state === "ok").length;

  return (
    <main className="mx-auto max-w-[1240px] px-5 pt-10 md:px-10 md:pt-16">
      <p className="label">Verify</p>
      <h1 className="display mt-6 max-w-4xl text-[52px] md:text-[96px]">Don’t trust the agent. <em className="text-sea">Re-run it.</em></h1>
      <div className="mt-10 grid gap-12 md:grid-cols-2">
        <div className="space-y-4 text-[16px] leading-relaxed text-ink-2">
          <p>Each journal entry names the exact <Brand name="Chainlink" size={14} /> round it priced from, for every stock. This page re-reads those rounds from <Brand name="Robinhood Chain" logo="robinhood" size={14} /> in your browser, re-runs policy <span className="text-ink">{POLICY.version}</span> and recomputes the keccak-256 hash of every decision. Each hash includes the previous one, so editing any past entry breaks every entry after it.</p>
          <p>The code that runs here is the code that wrote the journal: <a className="underline" href="https://github.com/bigrceo/ballast-rh/blob/main/src/lib/agent.ts">src/lib/agent.ts</a>.</p>
        </div>
        <div className="border-t rule pt-5">
          <p className="label">Head of the chain</p>
          <p className="display mt-2 break-all text-[28px]">{head ? short(head.hash) : "…"}</p>
          <p className="mt-1 text-[13px] text-ink-3">{run.journal.length} decisions · {run.checks} closes checked · {h.days[POLICY.window]} → {h.days[h.days.length - 1]}</p>
          <button onClick={all} className="mt-6 btn px-6 py-4 text-[15px] ">Verify all {run.journal.length} against the chain</button>
          {okCount > 0 && <p className="mt-3"><Status live>{okCount} / {run.journal.length} verified on-chain</Status></p>}
        </div>
      </div>

      <div className="mt-20 divide-y divide-ink/10 border-y rule">
        {[...run.journal].reverse().map((e) => {
          const c = checks[e.n] ?? { state: "idle" };
          return (
            <article id={`e${e.n}`} key={e.hash} className="grid gap-6 py-8 md:grid-cols-[220px_1fr_220px]">
              <div>
                <p className="display text-[40px]">№ {e.n}</p>
                <p className="text-[13px] text-ink-2">{e.day} · US close</p>
                <p className="mt-2 text-[13px] text-ink-3">NAV {e.nav.toFixed(2)} · turnover {(e.turnover * 100).toFixed(1)}%</p>
              </div>
              <div>
                <p className="text-[16px]">{tape(e)}</p><p className="mt-1 text-[13px] text-ink-3">Trigger: {e.reason}</p>
                <div className="mt-4 grid grid-cols-3 gap-x-6 gap-y-1.5 text-[12px] md:grid-cols-5">
                  {SYMBOLS.map((s) => (
                    <a key={s} href={explorerAddress(feedOf[s]) + "?tab=read_contract"} target="_blank" rel="noreferrer" className="hover:text-sea" title={`round ${e.rounds[s]}`}>
                      <span className="inline-flex items-center gap-1 font-semibold"><Logo name={s} size={12} />{s}</span> <span className="text-ink-3">{(e.before[s] * 100).toFixed(1)}→</span>{(e.target[s] * 100).toFixed(1)}%
                    </a>
                  ))}
                </div>
                <p className="mt-4 break-all text-[12px] text-ink-3">hash {e.hash}<br />prev {e.prev}</p>
              </div>
              <div className="md:text-right">
                {c.state === "idle" && <button onClick={() => check(e)} className="text-[14px] font-medium underline decoration-ink/30 hover:text-sea">Verify on-chain</button>}
                {c.state === "running" && <span className="label">Reading rounds…</span>}
                {c.state === "ok" && <Status live>Verified</Status>}
                {c.state === "fail" && <span className="label" style={{ color: "var(--rust)" }}>Mismatch</span>}
                {c.note && <p className="mt-2 text-[12px] text-ink-3">{c.note}</p>}
              </div>
            </article>
          );
        })}
      </div>
    </main>
  );
}
