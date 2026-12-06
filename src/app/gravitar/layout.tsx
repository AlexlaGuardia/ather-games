import type { Metadata } from 'next'

// Per-game metadata (M482): a real tab title ("Gravitar · ather.games" via the root template) instead of the site
// default "Ather: an open world", like Lucernyx (M477). No card art exists for Gravitar yet, so no OG image. Server
// component wrapping the client page; render unchanged. The tier gate is games.ts, not this file.
const DESC = "round the gravity wells, gather the cores · turn + thrust, mind the rocks — a physics-orbit run"

export const metadata: Metadata = {
  title: "Gravitar",
  description: DESC,
  openGraph: { title: "Gravitar · ather.games", description: DESC },
  twitter: { card: 'summary', title: "Gravitar · ather.games", description: DESC },
}

export default function GravitarLayout({ children }: { children: React.ReactNode }) {
  return children
}
