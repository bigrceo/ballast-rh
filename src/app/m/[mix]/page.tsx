import Link from "next/link";
import { Footer, Nav } from "@/components/Chrome";
import { SYMBOLS } from "@/lib/assets";
import { backtest, POLICY, runAgent } from "@/lib/agent";
import { decodeMix } from "@/lib/mix";
import { getHistory } from "@/lib/serverHistory";
import { pct } from "@/lib/fmt";

export const revalidate = 3600;

export async function generateMetadata({ params }: { params: Promise<{ mix: string }> }) {
  const { mix } = await params;
  return { title: `A mix vs the agent: ${mix.replaceAll("-", " ")}`, description: "Built in the Ballast playground. Can you beat four lines of rules?" };
}

export default async function Page({ params }: { params: Promise<{ mix: string }> }) {
  const { mix } = await params;
  const w = decodeMix(mix);
  const h = await getHistory();
  const run = runAgent(h, SYMBOLS);
  const agent = run.nav[run.nav.length - 1].v - 100;
  const yours = w ? backtest(h, w).at(-1)! - 100 : null;
  const tot = w ? Object.values(w).reduce((a, b) => a + b, 0) : 1;
  const won = yours !== null && yours > agent;
  return (
    <>
      <Nav />
      <main className="mx-auto max-w-[1240px] px-5 pt-10 md:px-10 md:pt-16">
        <p className="label">A mix vs the agent · {h.days[POLICY.window]} → {h.days[h.days.length - 1]}</p>
        <h1 className="display mt-6 text-[56px] md:text-[104px]">{yours === null ? "That mix doesn’t parse." : won ? <>This mix <em className="text-sea">beat</em> the agent.</> : <>The agent <em className="text-sea">won</em> this one.</>}</h1>
        {w && yours !== null && (
          <div className="mt-12 grid gap-12 md:grid-cols-[1fr_1fr_1.2fr]">
            <div><p className="label">The mix</p><p className="display mt-2 text-[72px]">{pct(yours)}</p></div>
            <div><p className="label">The agent</p><p className="display mt-2 text-[72px] text-sea">{pct(agent)}</p></div>
            <div className="space-y-1.5 border-t rule pt-4 text-[15px]">
              {Object.entries(w).map(([s, v]) => <div key={s} className="flex justify-between"><span className="font-semibold">{s}</span><span className="text-ink-2">{Math.round((v / tot) * 100)}%</span></div>)}
            </div>
          </div>
        )}
        <div className="mt-14 flex flex-wrap gap-6">
          <Link href={`/?mix=${mix}#playground`} className="bg-ink px-6 py-4 text-[15px] font-medium text-paper hover:bg-sea">Try to beat it</Link>
          <Link href="/verify" className="px-2 py-4 text-[15px] font-medium underline decoration-ink/30">How the agent decides →</Link>
        </div>
      </main>
      <Footer />
    </>
  );
}
