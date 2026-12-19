import type { MetadataRoute } from "next"
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Kamrawala",
    short_name: "Kamrawala",
    description: "Find rooms and talk directly with owners",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#f5f8f3",
    theme_color: "#276e58",
    lang: "en",
    icons: [
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  }
}
