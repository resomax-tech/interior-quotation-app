import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // the PDF maker's browser files must stay as they are, not be bundled
  serverExternalPackages: ["@sparticuz/chromium", "puppeteer-core"],
  // basic browser protections on every page
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Strict-Transport-Security", value: "max-age=31536000" },
        ],
      },
    ];
  },
};

export default nextConfig;
