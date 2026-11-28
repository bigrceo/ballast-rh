import Link from "next/link";

const X = process.env.NEXT_PUBLIC_X_URL || "";
const GH = "https://github.com/bigrceo/ballast-rh";
export const CA = process.env.NEXT_PUBLIC_TOKEN_CA || "";

export function Nav() {
  return (
    <header className="mx-auto flex max-w-[1240px] items-center justify-between px-5 py-6 md:px-10">
      <Link href="/" className="flex items-center gap-2.5">
        <svg width="26" height="26" viewBox="0 0 64 64" aria-hidden><path d="M14 40h36l-6 10H20z" fill="#b5832a"/><rect x="30" y="12" width="4" height="26" fill="#13221f"/><path d="M34 14l14 20H34z" fill="#13221f"/></svg>
        <span className="display text-[28px]">Ballast</span>
      </Link>
      <nav className="flex items-center gap-6 text-[13px] font-medium">
        <Link href="/#playground" className="hidden hover:text-sea md:inline">Playground</Link>
        <Link href="/verify" className="hover:text-sea">Verify</Link>
        <a href="/llms.txt" className="hidden hover:text-sea md:inline">llms.txt</a>
        <a href={GH} target="_blank" rel="noreferrer" className="hidden hover:text-sea md:inline">GitHub</a>
        {X && <a href={X} target="_blank" rel="noreferrer" className="hover:text-sea">X</a>}
        <Link href="/#desk" className="bg-ink px-4 py-2.5 text-paper hover:bg-sea">Buy the basket</Link>
      </nav>
    </header>
  );
}

export function Footer() {
  return (
    <footer className="border-t rule mt-32">
      <div className="mx-auto grid max-w-[1240px] gap-10 px-5 py-14 md:grid-cols-[1.4fr_1fr_1fr] md:px-10">
        <div>
          <p className="display text-[40px]">Ballast</p>
          <p className="mt-3 max-w-sm text-[14px] leading-relaxed text-ink-2">An agent-run basket of tokenized US stocks on Robinhood Chain, settled in USDG. Not investment advice. Paper mode by default.</p>
        </div>
        <div className="space-y-2 text-[14px]">
          <p className="label mb-3">Build</p>
          <a className="block hover:text-sea" href={GH}>GitHub</a>
          <a className="block hover:text-sea" href="/llms.txt">llms.txt</a>
          <p className="text-ink-2">npx github:bigrceo/ballast-rh</p>
        </div>
        <div className="space-y-2 text-[14px]">
          <p className="label mb-3">$BALLAST</p>
          <p className="break-all text-ink-2">{CA || "CA soon. Launching on Pons."}</p>
          <a className="block hover:text-sea" href="/verify">Verify the agent</a>
        </div>
      </div>
    </footer>
  );
}

export function Status({ live, children }: { live: boolean; children: React.ReactNode }) {
  return (
    <span className="label inline-flex items-center gap-2" style={{ color: live ? "var(--sea)" : "var(--ink-3)" }}>
      <span className="inline-block h-[7px] w-[7px] rounded-full" style={{ background: live ? "var(--sea)" : "transparent", border: live ? "none" : "1px solid var(--ink-3)", boxShadow: live ? "0 0 0 3px #1e4a4222" : "none" }} />
      {children}
    </span>
  );
}
