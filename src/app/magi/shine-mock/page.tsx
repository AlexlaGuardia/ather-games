'use client'
// BETA M512 (magi lane, 2026-12-09): the SHINIES reference sheet. Not linked from anywhere. Since s3 it shows the LIVE
// default finish, through the real FinishCard: plain / Shimmer / Gleam rows x one card per element (so the shimmer tint
// and the Gleam medallions show). The moment flares are driven by window.__m512(kind) (draw | pick | play | win) so a check
// can film them; hover any shiny for the pick-up flare. Words: none new (Shimmer / Gleam badges are canon).
import { useEffect, useState } from 'react'
import { FinishCard } from '../../magii/packets-panel'
import { POOL, type Finish } from '../../magii/lib/packets'
import type { FlareKind } from '../../magii/lib/shine'

const ROW: Finish[] = ['plain', 'shimmer', 'gleam']
/** one pool card per element (first three elements that have one), fixed so every shot shows the same cards */
const PICKS: string[] = (() => {
  const seen = new Set<string>()
  const out: string[] = []
  for (const p of POOL) {
    if (seen.has(p.element) || out.length >= 3) continue
    seen.add(p.element); out.push(p.id)
  }
  return out
})()

declare global { interface Window { __m512?: (k: FlareKind) => void } }

export default function ShineMock() {
  const [flare, setFlare] = useState<{ kind: FlareKind; n: number } | null>(null)
  useEffect(() => {
    window.__m512 = k => setFlare(p => ({ kind: k, n: (p?.n ?? 0) + 1 }))
    return () => { delete window.__m512 }
  }, [])
  return (
    <div className="min-h-screen bg-[#07060c] py-6 px-2" data-m512-sheet>
      <div className="mx-auto max-w-[520px] rounded-xl bg-[#120f1c] border border-white/10 p-4 flex flex-col gap-6" data-m512-default>
        {ROW.map(f => (
          <div key={f} className="flex gap-4 justify-center" data-m512-row={f}>
            {PICKS.map(id => (
              <FinishCard key={id} id={id} finish={f} size="md" k={`m512${f}`} flare={f === 'plain' ? null : flare} />
            ))}
          </div>
        ))}
      </div>
    </div>
  )
}
