// ── BETA M272 s1b: the home Green's published scenery (World Builder map 'green', world/green-builder.ts), fetched on each trip home so a
//    Publish shows on the next arrival with no build. Only the pieces go out (GET /shimmer/open/green-edits); cleaned again here.
//    M367 s2: + the Green's comic-ground paint (the World Builder's Paint brush), cleaned the same way.
'use client'
import { useEffect, useState } from 'react'
import { greenPublishedProps, greenPublishedPaint } from '../../world/green-builder'
import type { Prop } from '../../world/builder-props'
import type { GroundPaint } from './ground-paint'

export interface GreenLayer { props: Prop[]; gpaint: GroundPaint | null }
const NONE: GreenLayer = { props: [], gpaint: null }
export function useGreenLayer(atHome: boolean): GreenLayer {
  const [layer, setLayer] = useState<GreenLayer>(NONE)
  useEffect(() => {
    if (!atHome) return
    let live = true
    fetch('/shimmer/open/green-edits', { cache: 'no-store' }).then(r => r.ok ? r.json() : null).then(j => {
      if (!live || !j) return
      const gp = greenPublishedPaint(j)
      setLayer({ props: greenPublishedProps(j), gpaint: Object.keys(gp).length ? gp : null })
    }).catch(() => { /* none: the bare Green */ })
    return () => { live = false }
  }, [atHome])
  return layer
}
