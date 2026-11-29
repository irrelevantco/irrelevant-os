import type { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "iRRELEVANT OS",
    short_name: "iRRELEVANT",
    description: "Build your position. Your business and brand studio.",
    start_url: "/dashboard",
    scope: "/",
    display: "standalone",
    background_color: "#0d0e0d",
    theme_color: "#0d0e0d",
    icons: [
      {
        src: "/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icon-maskable.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
