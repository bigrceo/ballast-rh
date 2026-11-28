import type { History } from "./history";
import seed from "./history.seed.json";
export async function getHistory(): Promise<History> {
  const host = process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.NEXT_PUBLIC_DOMAIN;
  if (!host) return seed as History;
  try {
    const r = await fetch(`https://${host}/api/history`, { next: { revalidate: 3600 } });
    if (!r.ok) throw 0;
    return (await r.json()) as History;
  } catch {
    return seed as History;
  }
}
