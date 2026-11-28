import { db } from "@/server/db";
import { SYMBOLS } from "@/lib/assets";
import { backtest, runAgent } from "@/lib/agent";
import { decodeMix, encodeMix } from "@/lib/mix";
import { getHistory } from "@/lib/serverHistory";

export const dynamic = "force-dynamic";

/** The board: best mixes, re-scored on the server with the latest closes. Names are free text, 24 chars. */
export async function GET() {
  const sql = await db();
  if (!sql) return Response.json({ rows: [], live: false });
  const rows = await sql`select mix, name, ret, agent, tries from bl_mixes order by ret desc limit 25`;
  const [{ n }] = await sql`select count(*)::int as n from bl_mixes`;
  return Response.json({ rows, total: n, live: true }, { headers: { "cache-control": "no-store" } });
}

export async function POST(req: Request) {
  const sql = await db();
  if (!sql) return Response.json({ error: "board offline" }, { status: 503 });
  const body = (await req.json().catch(() => ({}))) as { mix?: string; name?: string };
  const w = decodeMix(body.mix);
  if (!w) return Response.json({ error: "bad mix" }, { status: 400 });
  const tot = Object.values(w).reduce((a, b) => a + b, 0);
  const norm: Record<string, number> = {};
  for (const [s, v] of Object.entries(w)) norm[s] = Math.round((v / tot) * 100);
  const mix = encodeMix(norm);
  const name = (body.name ?? "").replace(/[^\p{L}\p{N} _.@$-]/gu, "").trim().slice(0, 24) || "anon";
  const h = await getHistory();
  const ret = backtest(h, norm).at(-1)! - 100;
  const run = runAgent(h, SYMBOLS);
  const agent = run.nav[run.nav.length - 1].v - 100;
  await sql`insert into bl_mixes (mix, name, ret, agent, days) values (${mix}, ${name}, ${ret}, ${agent}, ${h.days[h.days.length - 1]})
    on conflict (mix) do update set tries = bl_mixes.tries + 1, ret = excluded.ret, agent = excluded.agent, days = excluded.days, updated_at = now()`;
  const [{ rank }] = await sql`select count(*)::int + 1 as rank from bl_mixes where ret > ${ret}`;
  // The agent holds a seat on the board: it counts when it is ahead.
  return Response.json({ mix, ret, agent, rank: rank + (agent > ret ? 1 : 0), beat: ret > agent });
}
