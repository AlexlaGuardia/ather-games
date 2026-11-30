import type { Metadata } from 'next'
import { DesktopOnlyGuard } from './desktop-only-guard'

export const metadata: Metadata = {
  title: 'Shimmer — Athernyx',
  description: 'Your personal Ather domain. Raise spirits in the golden mist.',
}

export default function ShimmerLayout({ children }: { children: React.ReactNode }) {
  // M305: phones are rewritten to /desktop-only by the proxy; the guard catches Mac-UA iPads (src/lib/desktop-only.ts)
  return <><DesktopOnlyGuard />{children}</>
}
