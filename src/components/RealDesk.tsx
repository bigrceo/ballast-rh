"use client";
import { useCallback, useEffect, useState } from "react";
import { formatUnits, type Hex } from "viem";
import { client, EXPLORER, USDG } from "@/lib/chain";
import { ERC20_ABI, ROUTER, type Leg, type Plan, type Step, type Holding } from "@/lib/trade";
import { pct, usd } from "@/lib/fmt";
import { Logo } from "./Logos";

type Eth = { request: (a: { method: string; params?: unknown[] }) => Promise<unknown>; on?: (e: string, f: (x: unknown) => void) => void };
const eth = () => (typeof window !== "undefined" ? ((window as unknown as { ethereum?: Eth }).ethereum ?? null) : null);
const CHAIN_HEX = "0x1237";

async function ensureChain(p: Eth) {
  try {
    await p.request({ method: "wallet_switchEthereumChain", params: [{ chainId: CHAIN_HEX }] });
  } catch {
    await p.request({ method: "wallet_addEthereumChain", params: [{ chainId: CHAIN_HEX, chainName: "Robinhood Chain", nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 }, rpcUrls: ["https://robinhood-rpc.publicnode.com", "https://rpc.mainnet.chain.robinhood.com"], blockExplorerUrls: [EXPLORER] }] });
  }
}

type Run = { state: "idle" | "quoting" | "ready" | "signing" | "done" | "error"; note?: string; txs: string[]; done: number };

export function RealDesk() {
  const [acct, setAcct] = useState<Hex | null>(null);
  const [bal, setBal] = useState<{ eth: number; usdg: number } | null>(null);
  const [pay, setPay] = useState<"ETH" | "USDG">("ETH");
  const [amt, setAmt] = useState("0.01");
  const [plan, setPlan] = useState<(Plan & { usd?: number; ethUsd?: number; total?: number }) | null>(null);
  const [run, setRun] = useState<Run>({ state: "idle", txs: [], done: 0 });
  const [hold, setHold] = useState<{ rows: Holding[]; total: number } | null>(null);
  const [ok, setOk] = useState(false);

  const refresh = useCallback(async (a: Hex) => {
    const [e, u, h] = await Promise.all([
      client.getBalance({ address: a }),
      client.readContract({ address: USDG.address, abi: ERC20_ABI, functionName: "balanceOf", args: [a] }),
      fetch(`/api/holdings?user=${a}`).then((r) => r.json()).catch(() => null),
    ]);
    setBal({ eth: Number(formatUnits(e, 18)), usdg: Number(formatUnits(u, 6)) });
    if (h?.rows) setHold(h);
  }, []);

  const connect = async () => {
    const p = eth();
    if (!p) { setRun({ state: "error", note: "No browser wallet found. Open this page in MetaMask, Rabby or Coinbase Wallet.", txs: [], done: 0 }); return; }
    const [a] = (await p.request({ method: "eth_requestAccounts" })) as Hex[];
    await ensureChain(p);
    setAcct(a);
    refresh(a);
  };
  useEffect(() => {
    const p = eth();
    p?.request({ method: "eth_accounts" }).then((x) => { const a = (x as Hex[])[0]; if (a) { setAcct(a); refresh(a); } }).catch(() => {});
  }, [refresh]);

  const quote = async (mode: "buy" | "rebalance") => {
    if (!acct) return;
    setRun({ state: "quoting", txs: [], done: 0 });
    setPlan(null);
    const r = await fetch("/api/plan", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ user: acct, mode, pay, amount: amt }) }).then((x) => x.json());
    if (r.error) { setRun({ state: "error", note: r.error, txs: [], done: 0 }); return; }
    if (!r.steps?.length) { setRun({ state: "error", note: mode === "rebalance" ? "Nothing to rebalance: hold at least $5 of these stocks, or your wallet is already within band." : "No route right now.", txs: [], done: 0 }); return; }
    setPlan(r);
    setRun({ state: "ready", txs: [], done: 0 });
  };

  const execute = async () => {
    const p = eth();
    if (!p || !acct || !plan) return;
    if (!ok) { setRun({ ...run, state: "error", note: "Tick the box to confirm you understand the risks." }); return; }
    setRun({ state: "signing", txs: [], done: 0 });
    try {
      await ensureChain(p);
      // Skip approvals already in place.
      const steps: Step[] = [];
      for (const s of plan.steps) {
        if (s.approve) {
          const cur = await client.readContract({ address: s.approve.token, abi: ERC20_ABI, functionName: "allowance", args: [acct, ROUTER] });
          if (cur >= BigInt(s.approve.amount)) continue;
        }
        steps.push(s);
      }
      const calls = steps.map((s) => ({ to: s.to, data: s.data, value: `0x${BigInt(s.value).toString(16)}` }));
      let batched = false;
      try {
        const res = (await p.request({ method: "wallet_sendCalls", params: [{ version: "2.0.0", chainId: CHAIN_HEX, from: acct, atomicRequired: false, calls }] })) as { id: string } | string;
        const id = typeof res === "string" ? res : res.id;
        batched = true;
        for (let i = 0; i < 90; i++) {
          await new Promise((r) => setTimeout(r, 2000));
          const st = (await p.request({ method: "wallet_getCallsStatus", params: [id] })) as { status: number | string; receipts?: { transactionHash: string }[] };
          if (st.receipts?.length) setRun((r) => ({ ...r, txs: st.receipts!.map((x) => x.transactionHash), done: st.receipts!.length }));
          if (st.status === 200 || st.status === "CONFIRMED") break;
          if (typeof st.status === "number" && st.status >= 400) throw new Error("The batch failed in the wallet.");
        }
      } catch (e) {
        if (batched) throw e;
        const txs: string[] = [];
        for (const c of calls) {
          const hash = (await p.request({ method: "eth_sendTransaction", params: [{ from: acct, ...c }] })) as Hex;
          txs.push(hash);
          setRun((r) => ({ ...r, txs: [...txs], done: txs.length - 1 }));
          const rc = await client.waitForTransactionReceipt({ hash, timeout: 120_000 });
          if (rc.status !== "success") throw new Error(`A swap reverted (${hash.slice(0, 10)}…). Nothing after it was sent. Prices moved past the slippage limit; quote again.`);
          setRun((r) => ({ ...r, done: txs.length }));
        }
      }
      setRun((r) => ({ ...r, state: "done" }));
      refresh(acct);
    } catch (e) {
      setRun((r) => ({ ...r, state: "error", note: (e as Error).message.slice(0, 220) }));
    }
  };

  if (!acct)
    return (
      <div className="py-6">
        <p className="text-[15px] leading-relaxed text-ink-2">Buy the nine real stock tokens straight into your own wallet, at the agent’s weights, with ETH or USDG. You sign every swap. Nothing is held by Ballast.</p>
        <button onClick={connect} className="btn mt-6 w-full py-4 text-[15px]">Connect wallet</button>
        <p className="mt-3 flex items-center gap-2 text-[12px] text-ink-3"><Logo name="metamask" size={14} /><Logo name="rabby" size={14} /><Logo name="coinbase" size={14} /> Any browser wallet · Robinhood Chain is added for you</p>
        {run.state === "error" && <p className="mt-3 text-[13px] text-rust">{run.note}</p>}
      </div>
    );

  return (
    <div className="pt-5">
      <div className="flex items-center justify-between text-[12px] text-ink-3">
        <span>{acct.slice(0, 6)}…{acct.slice(-4)}</span>
        {bal && <span className="flex items-center gap-3"><span className="flex items-center gap-1"><Logo name="eth" size={13} />{bal.eth.toFixed(4)}</span><span className="flex items-center gap-1"><Logo name="usdg" size={13} />{bal.usdg.toFixed(2)}</span></span>}
      </div>
      <div className="mt-4 flex gap-2">
        {(["ETH", "USDG"] as const).map((c) => (
          <button key={c} onClick={() => { setPay(c); setAmt(c === "ETH" ? "0.01" : "25"); setPlan(null); }} className={`flex flex-1 items-center justify-center gap-2 rounded-lg border py-2.5 text-[13px] font-medium ${pay === c ? "border-sea text-ink" : "rule text-ink-3"}`}><Logo name={c.toLowerCase()} size={16} />Pay with {c}</button>
        ))}
      </div>
      <p className="label mt-5">Amount</p>
      <div className="mt-1 flex items-baseline gap-3 border-b rule pb-2">
        <input inputMode="decimal" value={amt} onChange={(e) => { setAmt(e.target.value.replace(",", ".")); setPlan(null); }} className="display w-full bg-transparent text-[44px] outline-none" />
        <span className="text-[15px] text-ink-2">{pay}</span>
      </div>
      {bal && <button onClick={() => setAmt(pay === "ETH" ? Math.max(0, bal.eth - 0.0005).toFixed(5) : bal.usdg.toFixed(2))} className="mt-1 text-[12px] text-ink-3 underline">Max</button>}
      <button onClick={() => quote("buy")} disabled={run.state === "quoting" || run.state === "signing"} className="btn mt-5 w-full py-3.5 text-[15px] disabled:opacity-50">{run.state === "quoting" ? "Quoting nine swaps…" : "Get a live quote"}</button>

      {plan && <Quote plan={plan} />}
      {plan && run.state !== "done" && (
        <>
          <label className="mt-4 flex items-start gap-2.5 text-[12px] leading-relaxed text-ink-2">
            <input type="checkbox" checked={ok} onChange={(e) => setOk(e.target.checked)} className="mt-0.5 accent-[var(--sea)]" />
            Real swaps, real money, beta software. Stock tokens can lose value, and each swap reverts if the price moves more than {(plan.slippageBps / 100).toFixed(1)}%.
          </label>
          <button onClick={execute} disabled={run.state === "signing"} className="btn mt-3 w-full py-4 text-[15px] disabled:opacity-50">{run.state === "signing" ? `Signing… ${run.done}/${plan.steps.length}` : `Sign ${plan.steps.length} transaction${plan.steps.length > 1 ? "s" : ""}`}</button>
          <p className="mt-2 text-[11.5px] text-ink-3">Wallets that support batching (EIP-5792) ask once. Others ask per swap.</p>
        </>
      )}
      {run.state === "done" && <p className="mt-4 text-[14px] text-[var(--up)]">Done. The stocks are in your wallet.</p>}
      {run.state === "error" && <p className="mt-3 text-[13px] text-rust">{run.note}</p>}
      {run.txs.length > 0 && <div className="mt-3 space-y-1 text-[12px]">{run.txs.map((t) => <a key={t} href={`${EXPLORER}/tx/${t}`} target="_blank" rel="noreferrer" className="flex items-center gap-1.5 text-ink-2 hover:text-sea"><Logo name="blockscout" size={12} />{t.slice(0, 10)}…{t.slice(-6)}</a>)}</div>}

      {hold && hold.total > 0 && (
        <div className="mt-7 border-t rule pt-5">
          <div className="flex items-baseline justify-between"><span className="label">Your wallet vs the agent</span><span className="text-[14px]">{usd(hold.total)}</span></div>
          <div className="mt-3 space-y-1.5 text-[12.5px]">
            {hold.rows.filter((r) => r.usd > 0.01 || r.target > 0).map((r) => {
              const d = (r.weight - r.target) * 100;
              return (
                <div key={r.symbol} className="grid grid-cols-[20px_52px_1fr_56px] items-center gap-2">
                  <Logo name={r.symbol} size={16} /><span>{r.symbol}</span><span className="text-ink-3">{(r.weight * 100).toFixed(1)}% → {(r.target * 100).toFixed(1)}%</span>
                  <span className="text-right" style={{ color: Math.abs(d) > 3 ? "var(--rust)" : "var(--ink-3)" }}>{pct(d, 1).replace("%", " pts")}</span>
                </div>
              );
            })}
          </div>
          <button onClick={() => quote("rebalance")} className="btn2 mt-4 w-full py-3 text-[14px]">Rebalance my wallet to the agent</button>
        </div>
      )}
    </div>
  );
}

function Quote({ plan }: { plan: Plan & { usd?: number; ethUsd?: number } }) {
  const dec = plan.pay === "USDG" ? 6 : 18;
  const fmtIn = (l: Leg) => (l.side === "sell" ? `${Number(formatUnits(BigInt(l.amountIn), 18)).toFixed(4)} sh` : `${Number(formatUnits(BigInt(l.amountIn), plan.pay === "USDG" ? dec : 18)).toFixed(plan.pay === "USDG" ? 2 : 5)} ${plan.pay}`);
  return (
    <div className="mt-5 rounded-xl border rule p-4">
      <div className="flex justify-between"><span className="label">Live quote · Uniswap v4</span>{plan.usd ? <span className="text-[13px] text-ink-2">≈ {usd(plan.usd)}</span> : null}</div>
      <div className="mt-3 space-y-1.5 text-[12.5px]">
        {plan.legs.map((l) => (
          <div key={l.symbol + l.side} className="grid grid-cols-[20px_1fr_auto] items-center gap-2">
            <Logo name={l.symbol} size={16} />
            <span><span className={l.side === "sell" ? "text-rust" : ""}>{l.side === "sell" ? "Sell" : "Buy"}</span> {l.symbol} <span className="text-ink-3">· {fmtIn(l)}{l.hops > 1 ? " · via ETH" : ""}</span></span>
            <span>{l.side === "sell" ? `${Number(formatUnits(BigInt(l.out), 18)).toFixed(5)} ETH` : `${Number(formatUnits(BigInt(l.out), 18)).toFixed(5)} sh`}</span>
          </div>
        ))}
      </div>
      {plan.skipped.length > 0 && <p className="mt-2 text-[12px] text-rust">No route right now for {plan.skipped.join(", ")}: skipped, your {plan.pay} stays in your wallet.</p>}
      <p className="mt-3 text-[11.5px] text-ink-3">Each swap has a minimum output {(plan.slippageBps / 100).toFixed(1)}% below the quote. No fee is added by Ballast.</p>
    </div>
  );
}
