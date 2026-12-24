import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "EnhanceVision — AI Image Super-Resolution",
    short_name: "EnhanceVision",
    description:
      "Deep learning-based image super-resolution for smartphone photographs. Enhance at 2x or 4x with tiled, edge-aware detail synthesis.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#0b1420",
    theme_color: "#0b1420",
    categories: ["photo", "utilities", "education"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
