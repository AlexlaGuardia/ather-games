// ── GREG'S WILDS MAP AS A CUTSCENE (BETA M251 s3a; the map itself is M236 s2) ─────────────────────────────────────────────────
// "The Wilds?" at Greg used to lay the map over live play in his talk's panel slot. Now it is a cutscene (shared/cutscene.ts):
// input held, the Ather Wilds map full screen (greg-wilds-map.tsx GregWildsMap = panels.tsx AreaView + SpreadLegend, the seat
// rule: never a new map drawing), Greg's four SIGNED Wilds lines one per stage, Skip returns to play.
// Lines: glade-tutorial-lines.ts (generated from athernyx CANON/game/shimmer-quest-glade-tutorial.md), greg.b1.wilds.1-4, and
// the [SCENE] greg.b1.wilds.scene on line 3, exactly where his talk showed it (glade-greg-talk.ts SENT_AT). No words of its own.
// ★ PURE: data only. The page gives onEnd (it commits the Wilds as heard and closes his talk) and draws the 'greg-map' panel.
import type { Cutscene, CutsceneStep } from '../shared/cutscene'
import { line } from './glade-tutorial-lines'
import { BRANCH_LINES, SENT_AT } from './glade-greg-talk'
import { stageOfLine } from './greg-map'

export const GREG_MAP_CUTSCENE = 'greg-wilds-map'
export const GREG_MAP_PANEL = 'greg-map'
/** the speaker's plate (his talk bubble's own name, page.tsx TalkBubble name="Gregory") */
export const GREG_PLATE = 'Gregory'

export function gregMapCutscene(onEnd: Cutscene['onEnd']): Cutscene {
  const steps: CutsceneStep[] = []
  for (let i = 0; i < BRANCH_LINES.wilds; i++) {
    const key = `greg.b1.wilds.${i + 1}`
    steps.push({ kind: 'panel', panel: GREG_MAP_PANEL, props: { stage: stageOfLine('wilds', i) } })
    steps.push({ kind: 'line', speaker: GREG_PLATE, key, text: line(key), scene: i === SENT_AT ? line('greg.b1.wilds.scene') : undefined })
  }
  return { id: GREG_MAP_CUTSCENE, steps, onEnd }
}
