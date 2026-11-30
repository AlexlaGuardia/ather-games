import type { Metadata } from 'next'
import { FinePointerProbe } from './probe'
import { PHONE_CARD_COPY } from './copy'

// M305 DESKTOP ONLY: the card a touch-only device sees instead of the main game (src/lib/desktop-only.ts).
// The proxy REWRITES phone /shimmer pages here, so this page must stay light: no three.js, no game imports.
export const metadata: Metadata = {
  title: 'Desktop only',
  robots: { index: false, follow: false },
}


export default function DesktopOnlyPage() {
  const c = PHONE_CARD_COPY
  return (
    <main
      data-testid="desktop-only-card"
      className="gx-chrome fixed inset-0 z-50 flex items-center justify-center px-4 bg-[#05060e]"
    >
      <FinePointerProbe />
      <section className="gx-card w-full max-w-sm px-6 py-8 text-center">
        <h1 className="gx-title text-xl text-[#d4a843]" style={{ textShadow: '0 0 18px rgba(212,168,67,0.45)' }}>
          {c.headline}
        </h1>
        <p className="mt-4 text-sm leading-relaxed text-white/80">{c.line1}</p>
        <p className="mt-3 text-sm leading-relaxed text-white/60">{c.line2}</p>
        <a href="/arcade" className="gx-btn mt-6 inline-block px-5 py-2.5 text-xs text-[#d4a843]">
          {c.button}
        </a>
      </section>
    </main>
  )
}
