import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { SYMBOLS } from "@/lib/assets";
import { backtest, runAgent } from "@/lib/agent";
import { decodeMix } from "@/lib/mix";
import { getHistory } from "@/lib/serverHistory";

export const alt = "A mix vs the Ballast agent";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const sign = (x: number) => `${x >= 0 ? "+" : "−"}${Math.abs(x).toFixed(2)}%`;

export default async function Image({ params }: { params: Promise<{ mix: string }> }) {
  const { mix } = await params;
  const f = (n: string) => readFile(join(process.cwd(), "src/app/fonts", n));
  const [serif, italic, sans] = await Promise.all([f("InstrumentSerif.ttf"), f("InstrumentSerif-Italic.ttf"), f("Manrope-600.ttf")]);
  const h = await getHistory();
  const w = decodeMix(mix) ?? { SPY: 100 };
  const run = runAgent(h, SYMBOLS);
  const agent = run.nav[run.nav.length - 1].v - 100;
  const yours = backtest(h, w).at(-1)! - 100;
  const tot = Object.values(w).reduce((a, b) => a + b, 0);
  const won = yours > agent;
  const mixLine = Object.entries(w).map(([s, v]) => `${s} ${Math.round((v / tot) * 100)}%`).join("  ·  ");
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: "#ece6d9", color: "#13221f", padding: "64px 72px", fontFamily: "Serif" }}>
        <div style={{ display: "flex", fontFamily: "Sans", fontSize: 20, letterSpacing: 3, color: "#4a5753" }}>BALLAST · MY MIX VS THE AGENT</div>
        <div style={{ display: "flex", fontSize: 96, lineHeight: 1, marginTop: 36, letterSpacing: -2 }}>
          {won ? "I beat" : "The agent beat"}&nbsp;<span style={{ fontFamily: "Italic", color: "#1e4a42" }}>{won ? "the agent." : "my mix."}</span>
        </div>
        <div style={{ display: "flex", marginTop: 56 }}>
          <div style={{ display: "flex", flexDirection: "column", marginRight: 96 }}>
            <span style={{ fontFamily: "Sans", fontSize: 18, letterSpacing: 3, color: "#4a5753" }}>MY MIX</span>
            <span style={{ fontSize: 104, lineHeight: 1.05, color: yours >= 0 ? "#13221f" : "#a8432f" }}>{sign(yours)}</span>
          </div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <span style={{ fontFamily: "Sans", fontSize: 18, letterSpacing: 3, color: "#4a5753" }}>THE AGENT</span>
            <span style={{ fontSize: 104, lineHeight: 1.05, color: "#1e4a42" }}>{sign(agent)}</span>
          </div>
        </div>
        <div style={{ display: "flex", marginTop: "auto", justifyContent: "space-between", fontFamily: "Sans", fontSize: 22, color: "#4a5753" }}>
          <span>{mixLine.slice(0, 70)}</span>
          <span>{h.days[20]} → {h.days[h.days.length - 1]}</span>
        </div>
      </div>
    ),
    { ...size, fonts: [{ name: "Serif", data: serif, weight: 400 }, { name: "Italic", data: italic, weight: 400, style: "italic" }, { name: "Sans", data: sans, weight: 600 }] },
  );
}
