'use client'
// BETA M512 s1 (magi lane, 2026-12-09): the SHINIES sheet for Alex. Not linked from anywhere. plain / shimmer / gleam rows
// x the two WHERE variants side by side (A = frame + plate only, B = whole card), one card per element so the shimmer tint
// shows. The moment flares are driven by window.__m512(kind) (draw | pick | play | win) so a check can film them; hover
// any shiny for the pick-up flare. Words: none new (Shimmer / Gleam badges are canon; A / B are sheet letters).
import { useEffect, useState } from 'react'
import { ShineCard } from '../../magii/shine-card'
import { POOL, type Finish } from '../../magii/lib/packets'
import { ELEMENTS, type Card as CardType } from '../../magii/lib/data'
import type { FlareKind, ShineMode } from '../../magii/lib/shine'
import { PITCHES } from '../../magii/lib/shine-frames'

const ROW: Finish[] = ['plain', 'shimmer', 'gleam']
const LABEL: Record<Finish, string> = { plain: '', shimmer: 'Shimmer', gleam: 'Gleam' }
/** one pool card per element (first three elements that have one), fixed so every shot shows the same cards */
const PICKS: CardType[] = (() => {
  const seen = new Set<string>()
  const out: CardType[] = []
  for (const p of POOL) {
    if (seen.has(p.element) || out.length >= 3) continue
    seen.add(p.element)
    out.push({ id: `${p.id}-m512`, element: p.element, rune: p.rune, spirit: p.spirit, color: ELEMENTS[p.element].color })
  }
  return out
})()

declare global { interface Window { __m512?: (k: FlareKind) => void } }

function Panel({ mode, flare }: { mode: ShineMode; flare: { kind: FlareKind; n: number } | null }) {
  return (
    <div className="rounded-xl bg-[#120f1c] border border-white/10 p-3" data-m512-panel={mode}>
      <p className="text-center text-white/80 font-bold text-[18px] mb-3">{mode.toUpperCase()}</p>
      <div className="flex flex-col gap-5">
        {ROW.map(f => (
          <div key={f} className="flex gap-3 justify-center" data-m512-row={f}>
            {PICKS.map((c, i) => (
              <ShineCard key={i} card={c} finish={f} size="md" mode={mode} label={LABEL[f]} flare={f === 'plain' ? null : flare} />
            ))}
          </div>
        ))}
      </div>
    </div>
  )
}

// s2 (2026-12-09): Alex picked A and asked for a more intricate border, as two pitches. Each pitch panel = plain / Shimmer /
// Gleam rows x the same three element cards, variant A + the pitch's border (?shine=a1 / a2). The A / B panels stay below.
function PitchPanel({ pitch, flare }: { pitch: 1 | 2; flare: { kind: FlareKind; n: number } | null }) {
  const mode: ShineMode = pitch === 1 ? 'a1' : 'a2'
  return (
    <div className="rounded-xl bg-[#120f1c] border border-white/10 p-3" data-m512-pitch={pitch}>
      <p className="text-center text-white/85 font-bold text-[18px]">{PITCHES[pitch].name}</p>
      <p className="text-center text-white/55 text-[12px] mb-4 px-2">{PITCHES[pitch].idea}</p>
      <div className="flex flex-col gap-6">
        {ROW.map(f => (
          <div key={f} className="flex gap-4 justify-center" data-m512-prow={f}>
            {PICKS.map((c, i) => (
              <ShineCard key={i} card={c} finish={f} size="md" mode={mode} label={LABEL[f]} flare={f === 'plain' ? null : flare} />
            ))}
          </div>
        ))}
      </div>
    </div>
  )
}

export default function ShineMock() {
  const [flare, setFlare] = useState<{ kind: FlareKind; n: number } | null>(null)
  useEffect(() => {
    window.__m512 = k => setFlare(p => ({ kind: k, n: (p?.n ?? 0) + 1 }))
    return () => { delete window.__m512 }
  }, [])
  return (
    <div className="min-h-screen bg-[#07060c] py-4 px-2" data-m512-sheet>
      <div className="mx-auto max-w-[1100px] grid grid-cols-1 lg:grid-cols-2 gap-4 mb-6" data-m512-pitches>
        <PitchPanel pitch={1} flare={flare} />
        <PitchPanel pitch={2} flare={flare} />
      </div>
      <div className="mx-auto max-w-[1100px] grid grid-cols-1 lg:grid-cols-2 gap-4" data-m512-ab>
        <Panel mode="a" flare={flare} />
        <Panel mode="b" flare={flare} />
      </div>
    </div>
  )
}
