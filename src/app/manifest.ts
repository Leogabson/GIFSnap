import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "GIFSnap — Twitter/X GIF to WhatsApp Sticker Converter",
    short_name: "GIFSnap",
    description:
      "Turn public Twitter/X GIFs and short videos into WhatsApp-ready animated stickers and looped MP4s.",
    start_url: "/",
    display: "standalone",
    background_color: "#090D0C",
    theme_color: "#10B981",
    icons: [
      {
        src: "/icon-192.png",
        sizes: "192x192",
        type: "image/png",
      },
      {
        src: "/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
