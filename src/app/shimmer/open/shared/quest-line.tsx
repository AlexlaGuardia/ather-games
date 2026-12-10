'use client'

// ── THE QUEST LINE (the pill over the hotbar: an arrow that points the way, the step, the distance) ────────────────────────
// BETA M536 (walk 4 N1): drawn by trade-ui.tsx TradeHud on the continent since M402 s2; the Ather page (the plot, the Glade, the
// Wilds) had none, so a spine step there was a passing caption at most, and after Greg's T13 nothing at all. The pill is shared
// now, and SpineQuestLine keeps the spine's line up on the Ather page (spine.ts › spineQuest), pointed at the marker's spot.

import { useEffect, useState, type RefObject } from 'react'
import { questDistLabel } from './quest-distance'   // BETA M521
import { OBJECTIVE_BOTTOM } from './hud-prompt'   // BETA M402 s8d: the prompt stack lifts over this line
import { spineQuest, type Spine } from './spine'
import { spineNow, spotIn } from './spine-store'
import type { Zone } from './journal'

const GOLD = '#d4a843'
export type QuestObjective = { text: string; km: number | null; turn: number }

export function QuestLine({ objective }: { objective: QuestObjective }) {
  return (
    <div data-hud="objective" style={{ position: 'absolute', left: '50%', bottom: OBJECTIVE_BOTTOM, /* over the speedometer; the bar is top-left in the template */ transform: 'translateX(-50%)', display: 'flex', alignItems: 'center', gap: 10, padding: '7px 14px', borderRadius: 999,
      background: 'rgba(10,12,18,0.7)', color: '#f4efe2', font: '600 12px system-ui', pointerEvents: 'none' }}>
      {objective.km !== null && <span style={{ display: 'inline-block', transform: `rotate(${objective.turn}rad)`, color: GOLD, fontSize: 16, lineHeight: 1 }}>▲</span>}
      {/* M521: 'here' only within reach, metres under a km, nothing with no spot */}
      {objective.text}{questDistLabel(objective.km) !== null && ` · ${questDistLabel(objective.km)}`}
    </div>
  )
}

/** the arrow's turn (radians, screen) from a pose to a spot; same maths as the continent's objective (continent/page.tsx) */
export function questTurn(pose: { x: number; z: number; yaw: number }, at: { x: number; z: number }): number {
  let d = Math.atan2(-(at.x - pose.x), -(at.z - pose.z)) - pose.yaw
  while (d > Math.PI) d -= 2 * Math.PI
  while (d < -Math.PI) d += 2 * Math.PI
  return -d
}

/** the spine's quest line in `zone` for the Ather page; `hidden` = a talk / panel / cutscene / the builder is up (the line waits) */
export function SpineQuestLine({ spine, zone, pose, hidden }: { spine: Spine | null; zone: Zone; pose: RefObject<{ x: number; z: number; yaw: number }>; hidden: boolean }) {
  const [, tick] = useState(0)
  const text = spine ? spineQuest(spine) : null
  useEffect(() => {
    if (!text || hidden) return
    const id = setInterval(() => tick(n => n + 1), 250)
    return () => clearInterval(id)
  }, [text, hidden])
  if (!text || hidden) return null
  const t = spineNow(), at = t ? spotIn(t, zone) : null, p = pose.current
  return <QuestLine objective={!at || !p ? { text, km: null, turn: 0 } : { text, km: Math.hypot(at.x - p.x, at.z - p.z) / 1000, turn: questTurn(p, at) }} />
}
