/** US equity session in New York time. Holidays are not modelled; feeds simply don't move on them. */
export function nyParts(d = new Date()) {
  const f = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", weekday: "short", hour: "numeric", minute: "numeric", hour12: false, year: "numeric", month: "2-digit", day: "2-digit" });
  const p = Object.fromEntries(f.formatToParts(d).map((x) => [x.type, x.value]));
  return { wd: p.weekday as string, h: Number(p.hour) % 24, m: Number(p.minute), date: `${p.year}-${p.month}-${p.day}` };
}
export type Session = "open" | "closed" | "weekend";
export function session(d = new Date()): Session {
  const { wd, h, m } = nyParts(d);
  if (wd === "Sat" || wd === "Sun") return "weekend";
  const mins = h * 60 + m;
  return mins >= 570 && mins < 960 ? "open" : "closed";
}
