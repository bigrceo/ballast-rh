"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ASSETS, SYMBOLS } from "@/lib/assets";
import { backtest, POLICY, runAgent, scoreCalls, tape } from "@/lib/agent";
import { decodeMix, encodeMix } from "@/lib/mix";
import { useHistory, useLivePrices } from "@/lib/live";
import { session } from "@/lib/market";
import { explorerAddress } from "@/lib/chain";
import { pct, short, usd } from "@/lib/fmt";
import { Line } from "./Chart";
import { Net } from "./Net";
import { Brand, Logo } from "./Logos";
import { RealDesk } from "./RealDesk";
import { CA, Status } from "./Chrome";

function CaLine() {
  const [ok, setOk] = useState(false);
  if (!CA) return <p className="mt-4 text-[13px] text-ink-3"><span className="label">$BALLAST</span>&nbsp;&nbsp;CA soon. Launching on <Brand name="Pons" size={13} />.</p>;
  return (
    <button onClick={() => { navigator.clipboard?.writeText(CA); setOk(true); setTimeout(() => setOk(false), 1500); }} className="mt-4 block max-w-full truncate text-left text-[13px] text-ink-2 hover:text-sea">
      <span className="label">$BALLAST CA</span>&nbsp;&nbsp;{CA}&nbsp;&nbsp;<span className="label" style={{ color: ok ? "var(--sea)" : "var(--ink-3)" }}>{ok ? "Copied" : "Copy"}</span>
    </button>
  );
}

const PAPER_KEY = "ballast:paper:v1";
type Paper = { cash: number; units: Record<string, number>; cost: number; at: number } | null;

export function Home() {
  const h = useHistory();
  const { q, block, err } = useLivePrices();
  const run = useMemo(() => runAgent(h, SYMBOLS), [h]);
  const [sess, setSess] = useState<string>("closed");
  useEffect(() => setSess(session()), []);

  const lastDay = h.days.length - 1;
  const liveNav = useMemo(() => {
    if (!q) return null;
    const close = SYMBOLS.reduce((a, s) => a + run.weights[s] * (q[s].p / h.closes[s][lastDay].p), 0);
    return run.nav[run.nav.length - 1].v * close;
  }, [q, run, h, lastDay]);
  const navSeries = run.nav.map((p) => p.v);
  const spyRet = backtest(h, { SPY: 1 }).at(-1)! - 100;
  const scored = scoreCalls(h, run, SYMBOLS).filter((c) => !c.open);
  const callsWon = scored.filter((c) => c.won).length, callsClosed = scored.length;
  const startNav = 100;
  const [boardKey, setBoardKey] = useState(0);

  return (
    <main>
      {/* HERO */}
      <section className="relative overflow-hidden border-b rule">
        <div className="pointer-events-none absolute inset-0 hidden lg:block"><Net weights={run.weights} /></div>
        <div className="relative mx-auto grid max-w-[1320px] gap-10 px-5 pb-24 pt-14 lg:grid-cols-[1fr_340px] md:px-10 md:pb-28 md:pt-20">
          <div className="max-w-[620px]">
            <p className="label flex flex-wrap items-center gap-x-4 gap-y-2" style={{ color: "var(--sea)" }}><Brand name="Robinhood Chain 4663" logo="robinhood" size={13} /><Brand name="Chainlink" size={13} /><Brand name="USDG" size={13} /><Brand name="Uniswap v4" logo="uniswap" size={13} /></p>
            <h1 className="display mt-6 text-[50px] md:text-[84px]">An agent-run stock basket. <em>Every rebalance on the record.</em></h1>
            <p className="mt-6 max-w-[500px] text-[16px] leading-relaxed text-ink-2">Nine stock tokens in one click. A rules-based agent rebalances at the US close, and each decision is hash-chained to the Chainlink rounds it read. Re-run it in your browser.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <a href="#desk" className="btn px-6 py-4 text-[15px]">Buy the basket</a>
              <a href="#playground" className="btn2 bg-paper/60 px-6 py-4 text-[15px] backdrop-blur">Beat the agent</a>
            </div>
            <CaLine />
            <p className="mt-3 text-[12px] text-ink-3">No deposit needed · Paper mode by default · Not investment advice</p>
          </div>
          <aside className="self-start rounded-2xl border rule bg-paper-2/85 p-5 backdrop-blur-md">
            <div className="flex items-center justify-between"><span className="label">Agent state</span><Status live={!!q && !err}>{q ? "Live" : "Reading"}</Status></div>
            <div className="mt-3 flex items-baseline justify-between">
              <span className="display text-[42px]">{(liveNav ?? navSeries[navSeries.length - 1]).toFixed(2)}</span>
              <span className="text-[14px]" style={{ color: (liveNav ?? navSeries[navSeries.length - 1]) >= 100 ? "var(--up)" : "var(--rust)" }}>{pct((liveNav ?? navSeries[navSeries.length - 1]) - 100)}</span>
            </div>
            <p className="text-[11.5px] text-ink-3">NAV since {h.days[POLICY.window]} · SPY {pct(spyRet)}</p>
            <div className="mt-4 space-y-2 border-t rule pt-3">
              {[...SYMBOLS].sort((a, b) => run.weights[b] - run.weights[a]).map((s) => {
                const tgt = run.journal[run.journal.length - 1].target[s];
                return (
                  <div key={s} className="grid grid-cols-[64px_1fr_44px] items-center gap-2.5 text-[12px]">
                    <span className="flex items-center gap-1.5"><Logo name={s} size={13} />{s}</span>
                    <span className="relative block h-1 rounded bg-white/10">
                      <span className="absolute inset-y-0 left-0 rounded bg-sea" style={{ width: `${Math.min(100, (run.weights[s] / 0.22) * 100)}%` }} />
                      <span className="absolute -top-[3px] h-2.5 w-px bg-ink" style={{ left: `${Math.min(100, (tgt / 0.22) * 100)}%` }} />
                    </span>
                    <span className="text-right text-ink-2">{(run.weights[s] * 100).toFixed(1)}%</span>
                  </div>
                );
              })}
            </div>
            <p className="mt-3 text-[11px] text-ink-3">Bar = weight · tick = target · trades past ±3 pts</p>
            <Link href={`/verify#e${run.journal.length}`} className="mt-3 block border-t rule pt-3 text-[12.5px] text-ink-2 hover:text-ink">
              <span className="label">Last decision · № {run.journal.length}</span>
              <span className="mt-1.5 block">{tape(run.journal[run.journal.length - 1])}</span>
              <span className="mt-1 block text-ink-3">{short(run.journal[run.journal.length - 1].hash)}</span>
            </Link>
          </aside>
        </div>
        <div className="relative mx-auto flex max-w-[1320px] flex-wrap justify-between gap-3 px-5 pb-5 md:px-10">
          <span className="label">{sess === "open" ? "US market open · agent checks at 16:00 ET" : sess === "weekend" ? "Weekend mode · Friday close held · next check Mon 16:00 ET" : "US market closed · last close held"}</span>
          <span className="label">{q ? <><span style={{ color: "var(--sea)" }}>●</span> Block <span className="text-ink">{Number(block).toLocaleString("en-US")}</span> · 9 feeds read live</> : "Reading feeds…"}</span>
        </div>
      </section>
      <div className="border-b rule">
        <div className="mx-auto grid max-w-[1320px] grid-cols-2 px-5 md:grid-cols-5 md:px-10">
          {[
            ["9", "Chainlink feeds read live", "chainlink"],
            [`${run.journal.length} / ${run.journal.length}`, "decisions re-checkable on-chain"],
            [`${callsWon} / ${callsClosed}`, "calls beat SPY"],
            [`${run.checks}`, "US closes checked"],
            ["npx", "github:bigrceo/ballast-rh", "github"],
          ].map(([a, b, lg], i) => (
            <div key={b} className={`py-5 ${i ? "md:border-l md:pl-5" : ""} rule`}><p className="display flex items-center gap-2 text-[26px]">{lg && <Logo name={lg} size={20} />}{a}</p><p className="text-[12.5px] text-ink-2">{b}</p></div>
          ))}
        </div>
      </div>

      {/* TAPE */}
      <section className="border-b rule bg-paper-2/60">
        <div className="mx-auto max-w-[1240px] overflow-x-auto px-5 md:px-10">
          <div className="flex min-w-max divide-x divide-ink/10">
            {ASSETS.map((a) => {
              const live = q?.[a.symbol];
              const close = h.closes[a.symbol][lastDay].p;
              const p = live?.p ?? close;
              const prev = h.closes[a.symbol][lastDay - 1]?.p ?? close;
              return (
                <a key={a.symbol} href={explorerAddress(a.feed)} target="_blank" rel="noreferrer" className="group block px-6 py-5 first:pl-0 hover:bg-paper">
                  <p className="label flex items-center gap-2"><Logo name={a.symbol} size={16} />{a.symbol}</p>
                  <p className="mt-1 text-[20px] font-medium">{usd(p)}</p>
                  <p className="text-[12px]" style={{ color: p >= prev ? "var(--sea)" : "var(--rust)" }}>{pct(((p - prev) / prev) * 100)} <span className="text-ink-3">· {(run.weights[a.symbol] * 100).toFixed(1)}%</span></p>
                </a>
              );
            })}
          </div>
        </div>
        <p className="mx-auto max-w-[1240px] px-5 pb-4 text-[12px] text-ink-3 md:px-10">
          {q ? <>Read from <Brand name="Chainlink" size={12} /> feeds at block {block?.toString()} via a public <Brand name="Robinhood Chain" logo="robinhood" size={12} /> RPC, refreshed every 20 s. Click a ticker to open its feed on <Brand name="Blockscout" size={12} />.</> : err ? "RPC unreachable, showing last close." : "Reading feeds…"}
        </p>
      </section>

      <Playground h={h} agentNav={navSeries} onPosted={() => setBoardKey((k) => k + 1)} />
      <Board k={boardKey} agent={navSeries[navSeries.length - 1] - 100} />
      <Rules run={run} />
      <Calls h={h} run={run} sess={sess} />
      <Desk q={q} weights={run.weights} h={h} />
      <Stack />
      {CA ? null : null}
    </main>
  );
}

function Playground({ h, agentNav, onPosted }: { h: ReturnType<typeof useHistory>; agentNav: number[]; onPosted: () => void }) {
  const [w, setW] = useState<Record<string, number>>(() => Object.fromEntries(SYMBOLS.map((s) => [s, 11])));
  useEffect(() => {
    const m = decodeMix(new URLSearchParams(location.search).get("mix"));
    if (m) setW(Object.fromEntries(SYMBOLS.map((s) => [s, m[s] ?? 0])));
  }, []);
  const [name, setName] = useState("");
  const [posting, setPosting] = useState(false);
  const [rank, setRank] = useState<number | null>(null);
  const post = async () => {
    setPosting(true);
    try {
      const r = await fetch("/api/mixes", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ mix: encodeMix(w), name }) }).then((x) => x.json());
      if (r.rank) { setRank(r.rank); onPosted(); }
    } finally { setPosting(false); }
  };
  const share = () => {
    const url = `${location.origin}/m/${encodeMix(w)}`;
    const won = yours > agent;
    const text = won ? `My mix beat the Ballast agent: ${pct(yours)} vs ${pct(agent)}. Four lines of rules, beaten.` : `The Ballast agent beat my mix: ${pct(agent)} vs my ${pct(yours)}. Four lines of rules. Try it:`;
    window.open(`https://x.com/intent/post?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`, "_blank", "noopener");
  };
  const series = useMemo(() => backtest(h, w), [h, w]);
  const tot = SYMBOLS.reduce((a, s) => a + w[s], 0) || 1;
  const yours = series[series.length - 1] - 100;
  const agent = agentNav[agentNav.length - 1] - 100;
  const preset = (o: Record<string, number>) => setW(Object.fromEntries(SYMBOLS.map((s) => [s, o[s] ?? 0])));
  return (
    <section id="playground" className="mx-auto max-w-[1240px] px-5 pt-32 md:px-10">
      <p className="label">Playground</p>
      <h2 className="display mt-4 max-w-3xl text-[44px] md:text-[72px]">Bend the basket. <em>Beat the agent.</em></h2>
      <div className="mt-14 grid gap-14 md:grid-cols-[360px_1fr]">
        <div>
          <div className="mb-6 flex flex-wrap gap-x-5 gap-y-2 text-[13px] font-medium">
            <button onClick={() => preset(Object.fromEntries(SYMBOLS.map((s) => [s, 11])))} className="underline decoration-ink/25 hover:text-sea">Equal</button>
            <button onClick={() => preset({ NVDA: 40, TSLA: 30, META: 30 })} className="underline decoration-ink/25 hover:text-sea">All-in AI</button>
            <button onClick={() => preset({ SPY: 60, QQQ: 40 })} className="underline decoration-ink/25 hover:text-sea">Index only</button>
            <button onClick={() => preset({ TSLA: 100 })} className="underline decoration-ink/25 hover:text-sea">Just TSLA</button>
          </div>
          <div className="space-y-4">
            {ASSETS.map((a) => (
              <label key={a.symbol} className="grid grid-cols-[84px_1fr_44px] items-center gap-3">
                <span className="label flex items-center gap-2" style={{ color: "var(--ink)" }}><Logo name={a.symbol} size={16} />{a.symbol}</span>
                <input type="range" min={0} max={100} value={w[a.symbol]} onChange={(e) => setW({ ...w, [a.symbol]: Number(e.target.value) })} />
                <span className="text-right text-[13px] text-ink-2">{Math.round((w[a.symbol] / tot) * 100)}%</span>
              </label>
            ))}
          </div>
        </div>
        <div>
          <div className="flex flex-wrap gap-12">
            <div><p className="label">Your mix</p><p className="display mt-1 text-[56px]" style={{ color: yours >= 0 ? "var(--ink)" : "var(--rust)" }}>{pct(yours)}</p></div>
            <div><p className="label">The agent</p><p className="display mt-1 text-[56px] text-sea">{pct(agent)}</p></div>
          </div>
          <div className="mt-6"><Line days={h.days.slice(POLICY.window)} series={[series, agentNav]} labels={[h.days[POLICY.window], h.days[h.days.length - 1]]} names={["Your mix", "Agent"]} colors={["#eceaf4", "#a78bfa"]} height={300} /></div>
          <div className="mt-6 flex flex-wrap items-center gap-6">
            <button onClick={share} className="btn px-5 py-3 text-[14px] ">{yours > agent ? "I beat the agent · Share on X" : "Share my mix on X"}</button>
            <span className="text-[13px] text-ink-2">{yours > agent ? "Your mix is ahead. Post the card." : `The agent is ahead by ${(agent - yours).toFixed(2)} pts.`}</span>
          </div>
          <form onSubmit={(e) => { e.preventDefault(); post(); }} className="mt-5 flex max-w-md items-end gap-3 border-b rule pb-2">
            <input value={name} onChange={(e) => setName(e.target.value.slice(0, 24))} placeholder="Your name or @handle" className="min-w-0 flex-1 bg-transparent py-2 text-[15px] outline-none placeholder:text-ink-3" />
            <button disabled={posting} className="label shrink-0 py-2 hover:text-sea" style={{ color: "var(--ink)" }}>{posting ? "Scoring…" : "Post to the board"}</button>
          </form>
          {rank && <p className="mt-2 text-[13px] text-sea">Ranked #{rank} on the board, agent included.</p>}
          <p className="mt-4 max-w-xl text-[13px] text-ink-3">Buy-and-hold of your weights from the same start, priced on the same Chainlink daily closes the agent used. Past closes, not a promise.</p>
        </div>
      </div>
    </section>
  );
}

function Rules({ run }: { run: ReturnType<typeof runAgent> }) {
  const last = run.journal.slice(-4).reverse();
  return (
    <section className="mx-auto max-w-[1240px] px-5 pt-32 md:px-10">
      <div className="grid gap-16 md:grid-cols-2">
        <div>
          <p className="label">The rules, in full</p>
          <h2 className="display mt-4 text-[44px] md:text-[64px]">Four lines. No discretion.</h2>
          <ol className="mt-10 space-y-6 text-[16px] leading-relaxed">
            {[
              "At each US close, measure every holding’s 20-day volatility and 20-day momentum.",
              "Target weight follows calm and trend: 1 ÷ volatility × (1 + momentum, clamped ±15%). Cap 22%, floor 4%.",
              "Trade only when a holding drifts more than 3 points from target. Otherwise hold.",
              "Weekends and holidays: no close, no trade. Friday’s prices hold until Monday.",
            ].map((t, i) => (
              <li key={i} className="grid grid-cols-[40px_1fr] border-t rule pt-5"><span className="display text-[28px] text-sea">{i + 1}</span><span>{t}</span></li>
            ))}
          </ol>
        </div>
        <div>
          <div className="flex items-baseline justify-between"><p className="label">Agent journal</p><Status live>{run.journal.length} entries · {run.checks} closes checked</Status></div>
          <div className="mt-6 divide-y divide-ink/10 border-y rule">
            {last.map((e) => (
              <Link key={e.hash} href={`/verify#e${e.n}`} className="block py-5 hover:bg-paper-2/50">
                <div className="flex items-baseline justify-between"><span className="display text-[26px]">№ {e.n} · {e.day}</span><span className="text-[12px] text-ink-3">turnover {(e.turnover * 100).toFixed(1)}%</span></div>
                <p className="mt-1 text-[15px]">{tape(e)}</p>
                <p className="mt-1 text-[13px] text-ink-3">Trigger: {e.reason}</p>
                <p className="mt-2 text-[12px] text-ink-3">hash {short(e.hash)} · prev {short(e.prev)}</p>
              </Link>
            ))}
          </div>
          <Link href="/verify" className="mt-6 inline-block text-[14px] font-medium underline decoration-ink/30 hover:text-sea">Re-run the agent in your browser →</Link>
        </div>
      </div>
    </section>
  );
}

function Desk({ q, weights, h }: { q: ReturnType<typeof useLivePrices>["q"]; weights: Record<string, number>; h: ReturnType<typeof useHistory> }) {
  const [mode, setMode] = useState<"paper" | "usdg">("paper");
  const [amt, setAmt] = useState(1000);
  const [paper, setPaper] = useState<Paper>(null);
  useEffect(() => {
    try { const s = localStorage.getItem(PAPER_KEY); if (s) setPaper(JSON.parse(s)); } catch {}
  }, []);
  const px = (s: string) => q?.[s]?.p ?? h.closes[s][h.days.length - 1].p;
  const buy = () => {
    const units: Record<string, number> = { ...(paper?.units ?? {}) };
    SYMBOLS.forEach((s) => (units[s] = (units[s] ?? 0) + (weights[s] * amt) / px(s)));
    const next = { cash: 0, units, cost: (paper?.cost ?? 0) + amt, at: paper?.at ?? Date.now() };
    setPaper(next);
    try { localStorage.setItem(PAPER_KEY, JSON.stringify(next)); } catch {}
  };
  const reset = () => { setPaper(null); try { localStorage.removeItem(PAPER_KEY); } catch {} };
  const value = paper ? SYMBOLS.reduce((a, s) => a + (paper.units[s] ?? 0) * px(s), 0) : 0;
  return (
    <section id="desk" className="mt-32 border-y rule bg-paper-2">
      <div className="mx-auto grid max-w-[1240px] gap-14 px-5 py-24 md:grid-cols-[1fr_440px] md:px-10">
        <div>
          <p className="label" >The desk</p>
          <h2 className="display mt-4 text-[48px] md:text-[80px]">One click. <em>Nine</em> stocks.</h2>
          <p className="mt-6 max-w-md text-[16px] leading-relaxed text-ink-2">Paper mode buys the agent’s weights at the live on-chain price, with no wallet and no deposit. Real mode buys the nine stock tokens straight into your own wallet with ETH or USDG, one swap each on Uniswap v4, and rebalances your wallet to the agent in one click.</p>
          {paper && (
            <div className="mt-12 grid max-w-lg grid-cols-3 gap-6 border-t border-paper/15 pt-6">
              <div><p className="label" >Put in</p><p className="mt-1 text-[22px]">{usd(paper.cost, 0)}</p></div>
              <div><p className="label" >Worth now</p><p className="mt-1 text-[22px]">{usd(value)}</p></div>
              <div><p className="label" >P&amp;L</p><p className="mt-1 text-[22px]" style={{ color: value >= paper.cost ? "#7ee0b5" : "#ff6b6b" }}>{pct(((value - paper.cost) / paper.cost) * 100)}</p></div>
            </div>
          )}
        </div>
        <div className="rounded-2xl border rule bg-paper p-7 text-ink">
          <div className="flex gap-6 border-b rule text-[14px] font-medium">
            <button onClick={() => setMode("paper")} className={`-mb-px border-b-2 pb-3 ${mode === "paper" ? "border-ink" : "border-transparent text-ink-3"}`}>Paper</button>
            <button onClick={() => setMode("usdg")} className={`-mb-px border-b-2 pb-3 ${mode === "usdg" ? "border-ink" : "border-transparent text-ink-3"}`}>Real · Beta</button>
          </div>
          {mode === "paper" ? (
            <>
              <p className="label mt-6 flex items-center gap-2">Amount, paper <Brand name="USDG" size={12} /></p>
              <input type="number" min={10} value={amt} onChange={(e) => setAmt(Math.max(0, Number(e.target.value)))} className="display mt-2 w-full border-b rule bg-transparent pb-2 text-[56px] outline-none" />
              <div className="mt-5 space-y-1.5 text-[13px]">
                {SYMBOLS.map((s) => (
                  <div key={s} className="flex justify-between"><span className="flex items-center gap-2 text-ink-2"><Logo name={s} size={14} />{s} · {(weights[s] * 100).toFixed(1)}%</span><span>{((weights[s] * amt) / px(s)).toFixed(4)} @ {usd(px(s))}</span></div>
                ))}
              </div>
              <button onClick={buy} disabled={amt <= 0} className="mt-7 w-full btn py-4 text-[15px]  disabled:opacity-40">Buy the basket · No deposit needed</button>
              {paper && <button onClick={reset} className="mt-3 w-full text-[12px] text-ink-3 underline">Reset paper position</button>}
            </>
          ) : (
            <RealDesk />
          )}
        </div>
      </div>
    </section>
  );
}

function Stack() {
  const rows: [string, boolean | "beta", string, string][] = [
    ["Live Chainlink prices in the browser", true, "multicall to Robinhood Chain from your device", "chainlink"],
    ["Agent journal, hash-chained", true, "recomputed from on-chain rounds on /verify", "blockscout"],
    ["Paper desk", true, "no deposit, stored in this browser", "usdg"],
    ["Beat-the-agent board", true, "mixes scored on the server, shareable X card", "x"],
    ["npx ballast · llms.txt", true, "agents and terminals read the same data", "github"],
    ["Real buys and wallet rebalance, ETH or USDG", "beta", "your wallet signs every swap on Uniswap v4; $2,000 cap per buy", "uniswap"],
    ["Journal hashes anchored on-chain", false, "one tx per rebalance, needs an agent wallet with gas", "robinhood"],
  ];
  return (
    <section className="mx-auto max-w-[1240px] px-5 pt-32 md:px-10">
      <p className="label">What runs today</p>
      <div className="mt-8 divide-y divide-ink/10 border-y rule">
        {rows.map(([t, live, d, lg]) => (
          <div key={t} className="grid gap-2 py-5 md:grid-cols-[1fr_1fr_160px] md:items-center">
            <span className="display flex items-center gap-3 text-[24px]"><Logo name={lg} size={22} />{t}</span>
            <span className="text-[14px] text-ink-2">{d}</span>
            <span className="md:text-right"><Status live={live === true}>{live === true ? "Live" : live === "beta" ? "Beta" : "Soon"}</Status></span>
          </div>
        ))}
      </div>
      <div className="mt-16 grid gap-6 md:grid-cols-2">
        <pre className="overflow-x-auto bg-paper-2 p-6 text-[14px] leading-relaxed" style={{ fontFamily: "inherit" }}>{`npx github:bigrceo/ballast-rh\n\n→ live NAV, weights and the latest\n  journal hash, read from the chain`}</pre>
        <div className="p-2 text-[15px] leading-relaxed text-ink-2">Agents can read the same data: <a className="underline" href="/llms.txt">/llms.txt</a> describes the policy, the feeds and the <a className="underline" href="/api/history">/api/history</a> endpoint.</div>
      </div>
    </section>
  );
}

function Calls({ h, run, sess }: { h: ReturnType<typeof useHistory>; run: ReturnType<typeof runAgent>; sess: string }) {
  const calls = scoreCalls(h, run, SYMBOLS);
  const closed = calls.filter((c) => !c.open);
  const won = closed.filter((c) => c.won).length;
  const open = calls[calls.length - 1];
  const top = Object.entries(run.journal[run.journal.length - 1].target).sort((a, b) => b[1] - a[1]).slice(0, 3);
  return (
    <section className="mx-auto max-w-[1240px] px-5 pt-32 md:px-10">
      <div className="grid gap-16 md:grid-cols-[1fr_1.2fr]">
        <div>
          <p className="label">Scorecard</p>
          <h2 className="display mt-4 text-[44px] md:text-[64px]">Every call, <em className="text-sea">scored</em> against SPY.</h2>
          <p className="display mt-10 text-[120px] leading-none">{won}<span className="text-ink-3">/{closed.length}</span></p>
          <p className="mt-2 text-[15px] text-ink-2">closed calls where the agent’s weights beat holding SPY until its next decision.</p>
          <div className="mt-10 border-t rule pt-5">
            <p className="label">{sess === "open" ? "Open call" : sess === "weekend" ? "Monday’s call · set at Friday’s close" : "Next session’s call"}</p>
            <p className="display mt-2 text-[34px]">{top.map(([s, v]) => `${s} ${(v * 100).toFixed(0)}%`).join(" · ")}</p>
            <p className="mt-2 text-[14px] text-ink-2">Live since {open.from}: agent {pct(open.agent)} vs SPY {pct(open.spy)}. Scored at each US close{sess === "weekend" ? ", starting Monday" : ""}.</p>
          </div>
        </div>
        <div className="divide-y divide-ink/10 border-y rule self-start">
          {[...calls].reverse().map((c) => (
            <div key={c.n} className="grid grid-cols-[56px_1fr_80px_60px] md:grid-cols-[70px_1fr_90px_90px_70px] items-baseline gap-2 py-3.5 text-[14px]">
              <span className="display text-[22px]">№ {c.n}</span>
              <span className="text-ink-2">{c.from} → {c.open ? "now" : c.to}</span>
              <span className="text-right">{pct(c.agent)}</span>
              <span className="hidden text-right text-ink-3 md:inline">{pct(c.spy)}</span>
              <span className="label text-right" style={{ color: c.open ? "var(--ink-3)" : c.won ? "var(--sea)" : "var(--rust)" }}>{c.open ? "Open" : c.won ? "Won" : "Lost"}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

type Row = { mix: string; name: string; ret: number; tries: number };
function Board({ k, agent }: { k: number; agent: number }) {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [total, setTotal] = useState(0);
  useEffect(() => {
    fetch("/api/mixes", { cache: "no-store" }).then((r) => r.json()).then((d) => { setRows(d.rows ?? []); setTotal(d.total ?? 0); }).catch(() => setRows([]));
  }, [k]);
  if (!rows) return null;
  const above = rows.filter((r) => r.ret > agent);
  const below = rows.filter((r) => r.ret <= agent);
  const Item = ({ r, i }: { r: Row; i: number }) => (
    <Link href={`/?mix=${r.mix}#playground`} scroll className="grid grid-cols-[36px_1fr_auto] items-baseline gap-3 py-3.5 hover:bg-paper-2/50">
      <span className="text-[13px] text-ink-3">{i}</span>
      <span className="min-w-0"><span className="text-[15px] font-medium">{r.name}</span><span className="ml-3 hidden text-[12px] text-ink-3 md:inline">{r.mix.replaceAll("-", " ")}</span></span>
      <span className="text-[15px]" style={{ color: r.ret >= 0 ? "var(--ink)" : "var(--rust)" }}>{pct(r.ret)}</span>
    </Link>
  );
  return (
    <section className="mx-auto max-w-[1240px] px-5 pt-24 md:px-10">
      <div className="grid gap-12 md:grid-cols-[1fr_1.4fr]">
        <div>
          <p className="label">The board</p>
          <h2 className="display mt-4 text-[44px] md:text-[64px]">{above.length ? <>{above.length} {above.length === 1 ? "mix is" : "mixes are"} <em className="text-sea">ahead</em> of the agent.</> : <>Nobody has beaten <em className="text-sea">the agent</em> yet.</>}</h2>
          <p className="mt-4 text-[14px] text-ink-2">{total} mixes posted. Each one is scored on the server from the same on-chain closes, not from what the browser sends.</p>
        </div>
        <div className="divide-y divide-ink/10 border-y rule">
          {above.map((r, i) => <Item key={r.mix} r={r} i={i + 1} />)}
          <div className="grid grid-cols-[36px_1fr_auto] items-baseline gap-3 bg-sea/15 px-3 py-3.5 text-ink">
            <span className="text-[13px] text-sea">{above.length + 1}</span>
            <span className="text-[15px] font-medium">The Ballast agent</span>
            <span className="text-[15px]">{pct(agent)}</span>
          </div>
          {below.slice(0, 8).map((r, i) => <Item key={r.mix} r={r} i={above.length + i + 2} />)}
          {rows.length === 0 && <p className="py-4 text-[14px] text-ink-3">Be the first to post a mix.</p>}
        </div>
      </div>
    </section>
  );
}
