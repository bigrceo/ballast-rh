"use client";
import { useRef, useState } from "react";

/** Line chart with a crosshair: hover or drag a finger to read any day. */
export function Line({ series, labels, days, height = 280, colors = ["#a78bfa", "#636175"], names, fmt = (v: number) => `${v >= 100 ? "+" : "−"}${Math.abs(v - 100).toFixed(2)}%` }: { series: number[][]; labels?: string[]; days?: string[]; height?: number; colors?: string[]; names?: string[]; fmt?: (v: number) => string }) {
  const W = 1000;
  const box = useRef<HTMLDivElement>(null);
  const [hi, setHi] = useState<number | null>(null);
  const all = series.flat();
  if (!all.length) return <div style={{ height }} />;
  const min = Math.min(...all), max = Math.max(...all);
  const pad = (max - min) * 0.12 || 1;
  const lo = min - pad, top = max + pad;
  const n = Math.max(...series.map((s) => s.length));
  const x = (i: number) => (i / Math.max(1, n - 1)) * W;
  const y = (v: number) => height - ((v - lo) / (top - lo)) * height;
  const base = y(100);
  const move = (clientX: number) => {
    const r = box.current?.getBoundingClientRect();
    if (!r) return;
    setHi(Math.max(0, Math.min(n - 1, Math.round(((clientX - r.left) / r.width) * (n - 1)))));
  };
  const pctX = hi === null ? 0 : (hi / Math.max(1, n - 1)) * 100;
  return (
    <div>
      <div ref={box} className="relative cursor-crosshair touch-none select-none" onMouseMove={(e) => move(e.clientX)} onMouseLeave={() => setHi(null)} onTouchStart={(e) => move(e.touches[0].clientX)} onTouchMove={(e) => move(e.touches[0].clientX)} onTouchEnd={() => setHi(null)}>
        <svg viewBox={`0 0 ${W} ${height}`} preserveAspectRatio="none" className="block w-full" style={{ height }}>
          {base > 0 && base < height && <line x1={0} x2={W} y1={base} y2={base} stroke="#eceaf4" strokeOpacity={0.18} strokeDasharray="3 5" vectorEffect="non-scaling-stroke" />}
          {series[0] && <path d={`M0 ${height} ` + series[0].map((v, i) => `L${x(i)} ${y(v)}`).join(" ") + ` L${x(series[0].length - 1)} ${height} Z`} fill={colors[0]} fillOpacity={0.06} />}
          {series.map((s, k) => (
            <path key={k} d={s.map((v, i) => `${i ? "L" : "M"}${x(i)} ${y(v)}`).join(" ")} fill="none" stroke={colors[k]} strokeWidth={k === 0 ? 2.2 : 1.6} strokeDasharray={k === 0 ? undefined : "6 5"} vectorEffect="non-scaling-stroke" />
          ))}
          {hi !== null && <line x1={x(hi)} x2={x(hi)} y1={0} y2={height} stroke="#eceaf4" strokeOpacity={0.35} vectorEffect="non-scaling-stroke" />}
        </svg>
        {hi !== null && series.map((s, k) => s[hi] !== undefined && (
          <span key={k} className="pointer-events-none absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-paper" style={{ left: `${pctX}%`, top: y(s[hi]), background: colors[k] }} />
        ))}
        {hi !== null && (
          <div className="pointer-events-none absolute top-0 rounded-lg border rule bg-paper-2 px-3 py-2 text-[12px] text-ink" style={{ left: `${pctX}%`, transform: `translateX(${pctX > 70 ? "calc(-100% - 10px)" : "10px"})` }}>
            {days?.[hi] && <p className="text-ink-3">{days[hi]}</p>}
            {series.map((s, k) => s[hi] !== undefined && <p key={k}><span style={{ color: colors[k] }}>{names?.[k] ?? ""}</span> {fmt(s[hi])}</p>)}
          </div>
        )}
      </div>
      {labels && (
        <div className="mt-2 flex flex-wrap justify-between gap-2 text-[11px] text-ink-3">
          <span>{labels[0]}</span>
          {names && <span className="flex gap-5">{names.map((nm, k) => <span key={nm} className="flex items-center gap-2"><span className="inline-block h-[2px] w-5" style={{ background: colors[k] }} />{nm}</span>)}</span>}
          <span>{labels[labels.length - 1]}</span>
        </div>
      )}
    </div>
  );
}
