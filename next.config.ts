import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /** Cabecera para comprobar en DevTools → Red → documento → que es ESTE build */
  headers: async () => [
    {
      source: "/:path*",
      headers: [{ key: "X-Piense-Build", value: "dark-gold-2025-03" }],
    },
  ],
};

export default nextConfig;
