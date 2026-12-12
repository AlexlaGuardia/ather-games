'use client'
// BETA M493 s13c: THE TURN'S CUE (review s13: the guards' turn had no telegraph). When the Three Puppet Guards turn, the screen says so
// for TURN_CUE_S game seconds: the signed words (lark 12-12b row 4, crucible-airlock THRONE_SPENT), large, centred under the compass,
// in the Crucible's dark register. s14: NO red (colour = soul frequency, never a mood light): neutral dark + grey. The status line keeps saying it after the cue fades (clockLine). Reads the live Throne
// (crucible-guards throneLive), so it renders nothing outside a Crucible with squads.
import { useEffect, useState } from 'react'
import { throneLive, turnCueOn } from './crucible-guards'
import { THRONE_SPENT } from './crucible-airlock'

export function ThroneCue() {
  const [on, setOn] = useState(false)
  useEffect(() => {
    const h = setInterval(() => { const l = throneLive(); setOn(!!l && turnCueOn(l.t)) }, 150)
    return () => clearInterval(h)
  }, [])
  if (!on) return null
  return (
    <div data-cru-cue="turn" style={{ position: 'absolute', left: '50%', top: '22%', transform: 'translateX(-50%)', pointerEvents: 'none', zIndex: 34,
      padding: '8px 22px', borderRadius: 6, background: 'rgba(16,16,16,0.62)', outline: '1px solid rgba(170,170,166,0.55)',
      color: '#e8e6e1', font: '600 22px system-ui', letterSpacing: '0.18em', textShadow: '0 1px 3px rgba(0,0,0,0.8)', whiteSpace: 'nowrap' }}>
      {THRONE_SPENT}
    </div>
  )
}
