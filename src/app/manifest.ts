import type { MetadataRoute } from "next";

// PWA / install identity for ather.games. Next serves this at /manifest.webmanifest and auto-links it.
// BETA M313 s1: installable from desktop Chrome/Edge, opening in its own window at the game's front door (/shimmer).
// The asset-cache service worker is /sw.js (src/lib/sw-source.ts). Name/description = the site's own metadata strings.
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Ather: an open world in the Athernyx universe",
    short_name: "ather.games",
    description: "An open-world sandbox in the Athernyx universe. Walk it, build on it, play it with friends, free in your browser.",
    start_url: "/shimmer",
    scope: "/",
    display: "standalone",
    background_color: "#05060e",
    theme_color: "#05060e",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
    ],
  };
}
