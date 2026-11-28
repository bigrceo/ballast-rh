import type { NextConfig } from "next";
import path from "node:path";
const nextConfig: NextConfig = { turbopack: { root: path.resolve(process.cwd()) },
  outputFileTracingIncludes: { "/m/**": ["./src/app/fonts/**"] },
};
export default nextConfig;
