import { SYMBOLS } from "./assets";
/** A mix in a URL: "NVDA40-TSLA30-META30". */
export function encodeMix(w: Record<string, number>) {
  return SYMBOLS.filter((s) => w[s] > 0).map((s) => `${s}${Math.round(w[s])}`).join("-");
}
export function decodeMix(q: string | undefined | null): Record<string, number> | null {
  if (!q) return null;
  const w: Record<string, number> = {};
  for (const part of q.split("-")) {
    const m = /^([A-Z]+)(\d{1,3})$/.exec(part.trim().toUpperCase());
    if (m && SYMBOLS.includes(m[1])) w[m[1]] = Math.min(100, Number(m[2]));
  }
  return Object.values(w).some((v) => v > 0) ? w : null;
}
