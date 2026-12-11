import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@fast-food/business", "@fast-food/contracts"],
};

export default nextConfig;
