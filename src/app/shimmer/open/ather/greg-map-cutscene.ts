// ── GREG'S WILDS MAP AS A CUTSCENE (BETA M251 s3a; the map itself is M236 s2) ─────────────────────────────────────────────────
// "The Wilds?" at Greg used to lay the map over live play in his talk's panel slot. Now it is a cutscene (shared/cutscene.ts):
// input held, the Ather Wilds map full screen (greg-wilds-map.tsx GregWildsMap = panels.tsx AreaView + SpreadLegend, the seat
// rule: never a new map drawing), Skip returns to his talk.
// Beat sheet (docs/tutorial-script.md beat 5, signed): after greg.b1.wilds.1, the map runs its stages ON A TIMER (not taps),
// each captioned by its signed legend word (GregWildsMap's own caption, spread-map.ts STATE_WORD) and NARRATED by Greg:
// greg.map.narr.1-3, SIGNED by Alex 11-28 (athernyx CANON/game/shimmer-lines-batch-2026-11-28a.md, via glade-tutorial-lines.ts),
// word for word. Timer end or Skip -> back to Greg's talk on greg.b1.wilds.2 (beat 6).
// ★ PURE: data only. The page gives onEnd and draws the 'greg-map' panel.
import type { Cutscene, CutsceneStep } from '../shared/cutscene'
import { line } from './glade-tutorial-lines'
import { FADE_MS, type GregMapStage } from './greg-map'

export const GREG_MAP_CUTSCENE = 'greg-wilds-map'
/** M552 N3: the dark stage's fade runs this long (the whole FADE_MS + the 40 ms raise + a slow frame's slack) before its line */
export const GREG_DARK_LEAD_MS = FADE_MS + 400
export const GREG_MAP_PANEL = 'greg-map'
/** the speaker's plate (his talk bubble's own name, page.tsx TalkBubble name 'Greg') */
export const GREG_PLATE = 'Greg'   // lark 12-10d gap 2: one nameplate everywhere = Greg (signed)
/** the narration: one signed line per stage, and how long the stage holds (ms; Jin's pacing, a look call for Alex). The ripple
 *  stage holds past greg-map.ts RIPPLE_MS, the dark one past FADE_MS, so each stage has finished before the next. */
export const GREG_MAP_NARRATION: readonly { key: string; stage: GregMapStage; ms: number; /** hold the stage this long BEFORE its line */ lead?: number }[] = [
  { key: 'greg.map.narr.1', stage: 'clear', ms: 4500 },    // the Ather uncovered, every zone Clear
  { key: 'greg.map.narr.2', stage: 'ripple', ms: 5500 },   // Hollow ground ripples zone by zone (RIPPLE_MS 3200)
  // fades to the newborn's own map: all Unseen. M552 N3 (walk 6): the line used to land WITH the fade's start, so "Yours is dark"
  // played over a map still mostly lit (ease-in, FADE_MS); now the fade runs first (narr.2 stays up) and the line lands on the dark map
  { key: 'greg.map.narr.3', stage: 'dark', ms: 5000, lead: GREG_DARK_LEAD_MS },
]

export function gregMapCutscene(onEnd: Cutscene['onEnd']): Cutscene {
  const steps: CutsceneStep[] = []
  for (const { key, stage, ms, lead } of GREG_MAP_NARRATION) {
    steps.push({ kind: 'panel', panel: GREG_MAP_PANEL, props: { stage } })
    if (lead) steps.push({ kind: 'wait', ms: lead })
    steps.push({ kind: 'line', speaker: GREG_PLATE, key, text: line(key), ms })
  }
  return { id: GREG_MAP_CUTSCENE, steps, onEnd }
}
