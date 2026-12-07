// M368 s2: /magi wears the same tavern layout + metadata as the code's home, src/app/magii.
// M393 s1: plus its own install identity (manifest) and the offline worker.
import type { Metadata } from 'next'
import MagiiLayout, { metadata as base } from '../magii/layout'
import MagiSwBoot from './magi-sw-boot'

export const metadata: Metadata = { ...base, manifest: '/magi/manifest.webmanifest', appleWebApp: { title: 'Magi', capable: true } }

export default function MagiLayout({ children }: { children: React.ReactNode }) {
  return <MagiiLayout><MagiSwBoot />{children}</MagiiLayout>
}
