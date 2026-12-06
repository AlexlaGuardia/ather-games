import type { Metadata } from 'next'

// Per-game metadata (M477): a real tab title ("Lucernyx · ather.games" via the root template) instead of the
// site default, plus the card art for a shared link, like the other cabinets. Server component wrapping the
// client page; render unchanged. The back-room gate is the tier in games.ts, not this file.
const CARD = '/lucernyx/card.webp'
const DESC = "rekindle the grey, don't slay it · jump to convert, light 3 torches — a board of light"

export const metadata: Metadata = {
  title: "Lucernyx",
  description: DESC,
  openGraph: { title: "Lucernyx · ather.games", description: DESC, images: [{ url: CARD, alt: "Lucernyx" }] },
  twitter: { card: 'summary_large_image', title: "Lucernyx · ather.games", description: DESC, images: [CARD] },
}

export default function LucernyxLayout({ children }: { children: React.ReactNode }) {
  return children
}
