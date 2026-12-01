import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  // Load the database packages from node_modules at run time instead of bundling them:
  // @azure/identity reaches for OS tools (powershell.exe) that Turbopack cannot bundle.
  serverExternalPackages: ["mssql", "tedious", "@azure/identity"],
  // Next 16 only allows quality 75 unless listed here; the category pictures use 90 so they stay sharp.
  images: { qualities: [75, 90] },
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
