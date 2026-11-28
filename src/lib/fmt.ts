export const usd = (x: number, d = 2) => x.toLocaleString("en-US", { style: "currency", currency: "USD", minimumFractionDigits: d, maximumFractionDigits: d });
export const pct = (x: number, d = 2) => `${x >= 0 ? "+" : ""}${x.toFixed(d)}%`;
export const short = (h: string) => `${h.slice(0, 8)}…${h.slice(-6)}`;
