import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Native / WASM-backed database drivers must stay external to the server bundle.
  serverExternalPackages: ["pg", "@electric-sql/pglite"],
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
