import { createPublicClient, defineChain, fallback, http, parseAbi } from "viem";

export const robinhood = defineChain({
  id: 4663,
  name: "Robinhood Chain",
  nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
  rpcUrls: { default: { http: ["https://rpc.mainnet.chain.robinhood.com"] } },
  blockExplorers: { default: { name: "Blockscout", url: "https://robinhoodchain.blockscout.com" } },
  contracts: { multicall3: { address: "0xcA11bde05977b3631167028862bE2a173976CA11" } },
});

export const EXPLORER = "https://robinhoodchain.blockscout.com";
export const explorerAddress = (a: string) => `${EXPLORER}/address/${a}`;
export const explorerToken = (a: string) => `${EXPLORER}/token/${a}`;

export const client = createPublicClient({
  chain: robinhood,
  batch: { multicall: { batchSize: 2048 } },
  // PublicNode answers browsers (CORS); the official endpoint is the fallback for servers.
  transport: fallback([
    ...(process.env.NEXT_PUBLIC_RPC_URL ? [http(process.env.NEXT_PUBLIC_RPC_URL)] : []),
    http("https://robinhood-rpc.publicnode.com", { retryCount: 2, timeout: 30_000 }),
    http("https://rpc.mainnet.chain.robinhood.com", { retryCount: 2, timeout: 30_000 }),
  ]),
});

export const FEED_ABI = parseAbi([
  "function latestRoundData() view returns (uint80 roundId, int256 answer, uint256 startedAt, uint256 updatedAt, uint80 answeredInRound)",
  "function getRoundData(uint80 roundId) view returns (uint80 roundId, int256 answer, uint256 startedAt, uint256 updatedAt, uint80 answeredInRound)",
]);
export const FEED_DECIMALS = 8;

export const USDG = { address: "0x5fc5360D0400a0Fd4f2af552ADD042D716F1d168", decimals: 6 } as const;
