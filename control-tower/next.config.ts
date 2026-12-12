import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",

  typescript: {
    ignoreBuildErrors: true,
  },

  turbopack: {
    root: __dirname,
  },

  // /transaction was a second, worse copy of the dashboard simulator. One
  // scoring surface only.
  async redirects() {
    return [
      { source: "/transaction", destination: "/dashboard?tab=simulator", permanent: false },
    ];
  },
};

export default nextConfig;