import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  logging: {
    fetches: {
      fullUrl: process.env.NODE_ENV === "development",
    },
  },

  async headers() {
    return [
      {
        // Terapkan ke semua routes
        source: "/(.*)",
        headers: [
          {
            key: "Content-Security-Policy",
            value: [
              // 'self' + blob: agar snarkjs bisa membuat Web Worker dari blob URL
              // wasm-unsafe-eval diperlukan agar WebAssembly bisa dikompilasi
              "default-src 'self'",
              "script-src 'self' 'unsafe-inline' 'unsafe-eval' 'wasm-unsafe-eval' blob: https://cdn.jsdelivr.net",
              // worker-src blob: adalah kunci utama — snarkjs spawn worker dari blob URL
              "worker-src 'self' blob:",
              "style-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net",
              "font-src 'self' https://cdn.jsdelivr.net data:",
              "img-src 'self' data: blob:",
              // connect-src: izinkan snark artifacts lokal + CDN fallback + thirdweb
              "connect-src 'self' blob: https://snark-artifacts.pse.dev https://*.thirdweb.com wss://*.thirdweb.com https://*.wallet-connect.org wss://*.wallet-connect.org https://*.thirdweb.com",
            ].join("; "),
          },
        ],
      },
    ];
  },
};

export default nextConfig;
