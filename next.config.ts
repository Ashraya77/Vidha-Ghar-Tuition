import type { NextConfig } from "next";

const config: NextConfig = {
  output: "export",
  trailingSlash: true,
  images: { unoptimized: true },
  // Use the installed TypeScript 5 compiler API to avoid intermittent CLI output parsing failures.
  experimental: { useTypeScriptCli: false },
};

export default config;
