// BETA M568 + M510 walk 9 N2: lark 12-12e (SIGNED by Alex 12-12 ALL MAIN, athernyx 15493da), word for word + where each fires. Run:
//   npx tsx src/app/shimmer/open/ather/lines-12-12e.test.ts
import { existsSync, readFileSync } from 'node:fs'
import { DOOR_PROMPT, doorPrompt } from '../business/door-prompt'
import { WALK_SETOFF, WALK_FOLLOW_QUEST, WALK_SPEAKER } from './greg-walk-lines'
import { walkPlan, walkStep, startWalkState, walkQuest, SETOFF_CUE } from './greg-walk'
import { gregWalkPlaces } from './greg-walk-places'

let fails = 0, n = 0
const ok = (c: boolean, m: string) => { n++; if (!c) { fails++; console.log(`✗ ${m}`) } }

// ── word for word: the MAIN column of each row
const F = '/root/athernyx/CANON/game/shimmer-lines-batch-2026-12-12e.md'
if (existsSync(F)) {
  const md = readFileSync(F, 'utf8')
  ok(/^\*\*SIGNED by Alex 2026-12-12 in the Magii seat: ALL MAIN\.\*\*/.test(md), '12-12e is signed ALL MAIN')
  const main = (key: string) => { const l = md.split('\n').find(x => x.startsWith(`| \`${key}\` |`)); if (!l) return null; const c = l.split(' | '); return c[c.length - 2] }
  ok(main('door.prompt') === DOOR_PROMPT, `door.prompt = MAIN (${main('door.prompt')})`)
  ok(main('quest.walk.follow') === `QUEST: ${WALK_FOLLOW_QUEST}`, `quest.walk.follow = MAIN, the HUD draws 'QUEST: ' (${main('quest.walk.follow')})`)
  ok(main('glade:walk-setoff') === `${WALK_SPEAKER.toUpperCase()}: ${WALK_SETOFF}`, `glade:walk-setoff = MAIN (${main('glade:walk-setoff')})`)
} else console.log('(canon file not on this box: the word-for-word leg skipped)')
ok(![DOOR_PROMPT, WALK_FOLLOW_QUEST, WALK_SETOFF].some(l => /[—;]/.test(l)), 'no em dash, no semicolon')

// ── door.prompt: the name fills in, a pad swaps the leading 'E · '
ok(doorPrompt('Travelers Station') === 'E · Travelers Station', `door pill: ${doorPrompt('Travelers Station')}`)
ok(doorPrompt('The manatech shop', '□') === '□ · The manatech shop', `pad: ${doorPrompt('The manatech shop', '□')}`)
ok(!/go in/.test(doorPrompt('Travelers Station')), "no 'go in'")

// ── glade:walk-setoff: once, on the walk's first frame of rules (the rig runs none while the pack tour holds him)
{
  const plan = walkPlan(gregWalkPlaces()), at = plan.route[0], me = { x: at.x + 3, z: at.z }
  let s = startWalkState(); const hits: number[] = []
  for (let k = 0, t = 0; t < SETOFF_CUE + 3; k++, t += 0.05) { const o = walkStep(plan, s, { greg: at, keeper: me, atStop: false }, k === 0 ? 0 : 0.05); s = o.s; if (o.setoff) hits.push(t) }
  ok(hits.length === 1 && hits[0] === 0, `set-off asked once, on the first frame (a 0 s first frame too): ${JSON.stringify(hits)}`)
  // a second walk (the check's again()) starts a fresh state: it says it again
  const o2 = walkStep(plan, startWalkState(), { greg: at, keeper: me, atStop: false }, 0.05)
  ok(!!o2.setoff && !!o2.cue, 'a fresh walk sets off with the cue')
}

// ── quest.walk.follow: 'Follow Greg.' while he walks you, the step's own line at the handoff / when the walk is off
const step = 'Talk to Bonn.'
ok(walkQuest(step, true, []) === WALK_FOLLOW_QUEST, 'walk on -> Follow Greg.')
ok(walkQuest(step, true, [{ id: 'walk-setoff' }, { id: 'walk-1' }, { id: 'walk-4' }]) === WALK_FOLLOW_QUEST, 'through the stops -> Follow Greg.')
ok(walkQuest(step, true, [{ id: 'walk-4' }, { id: 'walk-handoff' }]) === step, 'handoff said (walk still on for its pause) -> Talk to Bonn.')
ok(walkQuest(step, false, [{ id: 'walk-1' }]) === step, 'walk off (let go / over) -> Talk to Bonn.')

console.log(`${n - fails}/${n} passed`)
if (fails) process.exit(1)
