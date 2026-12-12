import type { NextConfig } from "next"
const config: NextConfig = {
  async rewrites() {
    const apiOrigin = process.env.API_ORIGIN?.replace(/\/$/, "")
    const backend =
      apiOrigin || (process.env.VERCEL ? null : "http://127.0.0.1:8080")
    return [
      {
        source: "/api/:path*",
        destination: backend ? `${backend}/api/:path*` : "/service-unavailable",
      },
    ]
  },
}
export default config
