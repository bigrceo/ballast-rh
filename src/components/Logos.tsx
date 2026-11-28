/* eslint-disable @next/next/no-img-element */
/**
 * Logos of everything Ballast names: the nine stocks, ETH and USDG, and every outside service.
 * Single-colour brand marks (Simple Icons) are drawn through a CSS mask in their brand colour.
 */
const MONO: Record<string, string> = {
  robinhood: "#ccff00",
  chainlink: "#5a7bea",
  github: "#eceaf4",
  x: "#eceaf4",
  coinbase: "#3b7bff",
  vercel: "#eceaf4",
};
const FILES: Record<string, string> = {
  nvda: "NVDA.svg", msft: "MSFT.svg", googl: "GOOGL.svg", aapl: "AAPL.svg", amzn: "AMZN.svg", meta: "META.svg", tsla: "TSLA.svg", spy: "SPY.svg", qqq: "QQQ.svg",
  eth: "ETH.svg", usdg: "USDG.svg", pons: "PONS.png", uniswap: "uniswap.png", blockscout: "blockscout.png", dexscreener: "dexscreener.png", metamask: "metamask.png", rabby: "rabby.png",
};

export function Logo({ name, size = 18, className = "" }: { name: string; size?: number; className?: string }) {
  const k = name.toLowerCase();
  if (MONO[k]) {
    return <span aria-label={name} role="img" className={`inline-block shrink-0 ${className}`} style={{ width: size, height: size, background: MONO[k], WebkitMask: `url(/logos/${k}.svg) center/contain no-repeat`, mask: `url(/logos/${k}.svg) center/contain no-repeat` }} />;
  }
  const f = FILES[k];
  if (!f) return null;
  return <img src={`/logos/${f}`} alt={name} width={size} height={size} className={`inline-block shrink-0 rounded-full object-contain ${className}`} style={{ width: size, height: size }} />;
}

/** A name with its logo in front, for inline mentions. */
export function Brand({ name, logo, size = 15, className = "" }: { name: string; logo?: string; size?: number; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap align-[-2px] ${className}`}>
      <Logo name={logo ?? name} size={size} />
      {name}
    </span>
  );
}
