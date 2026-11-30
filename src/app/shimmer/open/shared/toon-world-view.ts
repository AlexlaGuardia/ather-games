'use client'
// ── BETA M286 s3: ONE MATERIAL STYLE, the view (rules + why in toon-world.ts) ─────────────────────────────────────────────────
// useToonWorld() runs inside VoxelDayNight (every open-world Canvas has one). It does nothing unless the URL asks ?toon=1 AND
// /api/owner says owner (a player who types the flag gets nothing: default OFF, players unchanged). Then it re-walks the scene
// twice a second (new tiles, plots and props stream in) and swaps lit materials for their toon twins on the folk ramp, and
// keeps the twins in step with their sources every frame. Probe: window.__toonWorld { on, swapped, twins, kinds, passes }.
import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { folkRamp } from './folk-model'
import { toonAsked, newToonState, swapScene, syncAll, toonKinds, type ToonState } from './toon-world'

type Probe = { on: boolean; asked: boolean; swapped: number; twins: number; passes: number; kinds: Record<string, number> }

export function useToonWorld() {
  const scene = useThree(s => s.scene)
  const asked = useMemo(() => typeof window !== 'undefined' && toonAsked(location.search), [])
  const st = useRef<ToonState | null>(null), next = useRef(0)
  const probe = (): Probe => { const w = window as unknown as { __toonWorld?: Probe }; return (w.__toonWorld ??= { on: false, asked, swapped: 0, twins: 0, passes: 0, kinds: {} }) }

  useEffect(() => {
    if (!asked) return
    let alive = true
    const dev = process.env.NODE_ENV !== 'production'
    const start = () => { if (alive && !st.current) { st.current = newToonState(folkRamp()); probe().on = true } }
    if (dev) start()
    else fetch('/api/owner', { cache: 'no-store' }).then(r => (r.ok ? r.json() : { owner: false })).then((d: { owner?: boolean }) => { if (d.owner) start() }).catch(() => {})
    return () => { alive = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [asked])

  useFrame(({ clock }) => {
    const s = st.current
    if (!s) return
    const t = clock.elapsedTime
    if (t >= next.current) {
      next.current = t + 0.5
      const p = probe(), n = swapScene(scene, s)
      p.swapped += n; p.passes++; p.twins = s.twins.size; p.kinds = toonKinds(s)
    }
    syncAll(s)
  })
}
