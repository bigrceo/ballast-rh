#!/usr/bin/env node
// Ballast CLI: live prices read from Robinhood Chain, plus where to verify the agent.
import { createPublicClient, http, parseAbi, defineChain } from "viem";
const chain = defineChain({ id: 4663, name: "Robinhood Chain", nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 }, rpcUrls: { default: { http: ["https://rpc.mainnet.chain.robinhood.com"] } }, contracts: { multicall3: { address: "0xcA11bde05977b3631167028862bE2a173976CA11" } } });
const c = createPublicClient({ chain, transport: http() });
const abi = parseAbi(["function latestRoundData() view returns (uint80,int256,uint256,uint256,uint80)"]);
const FEEDS = { NVDA: "0x379EC4f7C378F34a1B47E4F3cbeBCbAC3E8E9F15", MSFT: "0x45C3C877C15E6BA2EBB19eA114Ea508d14C1Af2E", GOOGL: "0xF6f373a037c30F0e5010d854385cA89185AE638b", AAPL: "0x6B22A786bAa607d76728168703a39Ea9C99f2cD0", AMZN: "0xD5a1508ceD74c084eBf3cBe853e2C968fB2a651C", META: "0x7C38C00C30BEe9378381E7B6135d7283356D71b1", TSLA: "0x4A1166a659A55625345e9515b32adECea5547C38", SPY: "0x319724394D3A0e3669269846abE664Cd621f9f6A", QQQ: "0x80901d846d5D7B030F26B480776EE3b29374C2ae" };
const site = process.env.BALLAST_URL || "https://ballast-rh.vercel.app";
const syms = Object.keys(FEEDS);
const [res, block] = await Promise.all([c.multicall({ allowFailure: false, contracts: syms.map((s) => ({ address: FEEDS[s], abi, functionName: "latestRoundData" })) }), c.getBlockNumber()]);
console.log(`\n  BALLAST · Robinhood Chain block ${block}\n`);
syms.forEach((s, i) => console.log(`  ${s.padEnd(6)} $${(Number(res[i][1]) / 1e8).toFixed(2).padStart(9)}   round ${res[i][0]}`));
console.log(`\n  Journal and verification: ${site}/verify\n  Data for agents: ${site}/llms.txt\n`);
