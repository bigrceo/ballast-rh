"use client";
export function Line({ series, labels, height = 280, colors = ["#13221f", "#b5832a"], names }: { series: number[][]; labels?: string[]; height?: number; colors?: string[]; names?: string[] }) {
  const W = 1000;
  const all = series.flat();
  if (!all.length) return <div style={{ height }} />;
  const min = Math.min(...all), max = Math.max(...all);
  const pad = (max - min) * 0.12 || 1;
  const lo = min - pad, hi = max + pad;
  const n = Math.max(...series.map((s) => s.length));
  const x = (i: number) => (i / Math.max(1, n - 1)) * W;
  const y = (v: number) => height - ((v - lo) / (hi - lo)) * height;
  const base = y(100);
  return (
    <div className="relative">
      <svg viewBox={`0 0 ${W} ${height}`} preserveAspectRatio="none" className="block w-full" style={{ height }}>
        {base > 0 && base < height && <line x1={0} x2={W} y1={base} y2={base} stroke="#13221f" strokeOpacity={0.18} strokeDasharray="3 5" vectorEffect="non-scaling-stroke" />}
        {series[0] && <path d={`M0 ${height} ` + series[0].map((v, i) => `L${x(i)} ${y(v)}`).join(" ") + ` L${x(series[0].length - 1)} ${height} Z`} fill={colors[0]} fillOpacity={0.06} />}
        {series.map((s, k) => (
          <path key={k} d={s.map((v, i) => `${i ? "L" : "M"}${x(i)} ${y(v)}`).join(" ")} fill="none" stroke={colors[k]} strokeWidth={k === 0 ? 2.2 : 1.6} strokeDasharray={k === 0 ? undefined : "6 5"} vectorEffect="non-scaling-stroke" />
        ))}
      </svg>
      {labels && (
        <div className="mt-2 flex justify-between text-[11px] text-ink-3">
          <span>{labels[0]}</span>
          {names && <span className="flex gap-5">{names.map((nm, k) => <span key={nm} className="flex items-center gap-2"><span className="inline-block h-[2px] w-5" style={{ background: colors[k] }} />{nm}</span>)}</span>}
          <span>{labels[labels.length - 1]}</span>
        </div>
      )}
    </div>
  );
}
