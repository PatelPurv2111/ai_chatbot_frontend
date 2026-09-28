import type { NextConfig } from "next"

const nextConfig: NextConfig = {
  // Keep the dev-only Next.js badge away from the sidebar footer.
  devIndicators: { position: "bottom-right" },
  turbopack: {
    root: __dirname,
  },
}

export default nextConfig
