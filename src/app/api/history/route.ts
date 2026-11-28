import { buildHistory } from "@/lib/history";
import seed from "@/lib/history.seed.json";

export const revalidate = 3600;

export async function GET() {
  try {
    const h = await buildHistory();
    return Response.json(h, { headers: { "cache-control": "public, s-maxage=3600, stale-while-revalidate=86400" } });
  } catch {
    return Response.json(seed, { headers: { "x-ballast-source": "seed" } });
  }
}
