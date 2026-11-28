// ── GREG'S WILDS MAP AS A CUTSCENE (BETA M251 s3a; the map itself is M236 s2) ─────────────────────────────────────────────────
// "The Wilds?" at Greg used to lay the map over live play in his talk's panel slot. Now it is a cutscene (shared/cutscene.ts):
// input held, the Ather Wilds map full screen (greg-wilds-map.tsx GregWildsMap = panels.tsx AreaView + SpreadLegend, the seat
// rule: never a new map drawing), Skip returns to his talk.
// Alex 11-28 (via the hub): the map is NARRATED by Greg, 2-3 lines over its stages (uncovered -> the zones ripple infected ->
// it fades dark). @lark is writing them: until they are signed, each step shows its stage's SIGNED legend word as the caption
// (spread-map.ts STATE_WORD: Clear / Hollow ground / Unseen). The lines drop in with no code change: once lark's
// greg.map.narr.<n> lands in canon and glade-tutorial-lines.ts is regenerated, line(key) wins over the caption.
// After it, Greg's talk resumes on his four signed Wilds lines (greg.b1.wilds.1-4, glade-greg-talk.ts), as before.
// ★ PURE: data only. The page gives onEnd and draws the 'greg-map' panel.
import type { Cutscene, CutsceneStep } from '../shared/cutscene'
import { GLADE_LINES } from './glade-tutorial-lines'
import { stageState, type GregMapStage } from './greg-map'
import { STATE_WORD } from './spread-map'

export const GREG_MAP_CUTSCENE = 'greg-wilds-map'
export const GREG_MAP_PANEL = 'greg-map'
/** the speaker's plate (his talk bubble's own name, page.tsx TalkBubble name="Gregory") */
export const GREG_PLATE = 'Gregory'
/** the narration: one line per stage. The keys are PLACEHOLDERS for @lark (greg.map.narr.1-3) until signed. */
export const GREG_MAP_NARRATION: readonly { key: string; stage: GregMapStage }[] = [
  { key: 'greg.map.narr.1', stage: 'clear' },    // the Ather uncovered, every zone Clear
  { key: 'greg.map.narr.2', stage: 'ripple' },   // the infection ripples zone by zone (ends all Hollow ground)
  { key: 'greg.map.narr.3', stage: 'dark' },     // it fades to the newborn's own map: all Unseen
]
/** the signed line for `key` once it exists, else the stage's signed legend word (a caption, not a line) */
export function narration(key: string, stage: GregMapStage): { text: string; placeholder: boolean } {
  const l = GLADE_LINES[key]
  return l ? { text: l.text, placeholder: false } : { text: STATE_WORD[stageState(stage)], placeholder: true }
}

export function gregMapCutscene(onEnd: Cutscene['onEnd']): Cutscene {
  const steps: CutsceneStep[] = []
  for (const { key, stage } of GREG_MAP_NARRATION) {
    steps.push({ kind: 'panel', panel: GREG_MAP_PANEL, props: { stage } })
    steps.push({ kind: 'line', speaker: GREG_PLATE, key, text: narration(key, stage).text })
  }
  return { id: GREG_MAP_CUTSCENE, steps, onEnd }
}
