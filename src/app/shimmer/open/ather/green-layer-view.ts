// ── BETA M272 s1b: the home Green's published scenery (World Builder map 'green', world/green-builder.ts), fetched on each trip home so a
//    Publish shows on the next arrival with no build. Only the pieces go out (GET /shimmer/open/green-edits); cleaned again here.
'use client'
import { useEffect, useState } from 'react'
import { greenPublishedProps } from '../../world/green-builder'
import type { Prop } from '../../world/builder-props'

const NONE: Prop[] = []
export function useGreenProps(atHome: boolean): Prop[] {
  const [props, setProps] = useState<Prop[]>(NONE)
  useEffect(() => {
    if (!atHome) return
    let live = true
    fetch('/shimmer/open/green-edits', { cache: 'no-store' }).then(r => r.ok ? r.json() : null).then(j => { if (live && j) setProps(greenPublishedProps(j)) }).catch(() => { /* none: the bare Green */ })
    return () => { live = false }
  }, [atHome])
  return props
}
