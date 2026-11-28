import postgres from "postgres";
let sql: ReturnType<typeof postgres> | null = null;
let ready: Promise<void> | null = null;
export async function db() {
  if (!process.env.DATABASE_URL) return null;
  sql ??= postgres(process.env.DATABASE_URL, { ssl: "require", max: 3, idle_timeout: 20 });
  ready ??= sql`create table if not exists bl_mixes (mix text primary key, name text not null, ret double precision not null, agent double precision not null, days text not null, tries int not null default 1, created_at timestamptz not null default now(), updated_at timestamptz not null default now())`.then(() => {});
  await ready;
  return sql;
}
