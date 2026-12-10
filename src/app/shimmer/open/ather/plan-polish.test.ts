// BETA M532 (12-10): the M526 planning tester's code items. Run: npx tsx src/app/shimmer/open/ather/plan-polish.test.ts
//  (1) planning's toasts: short life, one at a time, gone on leaving planning, placed clear of the plan bar (hud-say.ts scope + place)
//  (2) Catalog cards wrap their cost; the tabs + Floor toggle are pinned (plan-ui.ts CAT_SUB / CAT_HEAD)
//  (3) a wall dragged across the plot's edge stops at the edge; fully off the plot is still refused (plot-walls.ts clipRunToHeld)
//  (4) the plan card's header fits one line (plan-ui.ts planCardHead / PLAN_HEAD_STYLE)
import { hudSay, linesAt, _resetSay, setSayScope, sayScope, SCOPE_TTL, setSayPlace, sayPlace, subscribe, fadeDelay, SAY_FADE } from '../shared/hud-say'
import { clipRunToHeld, runKeys, canLay } from './plot-walls'
import { CAT_SUB, CAT_HEAD, CAT_HEAD_H, CAT_PAD, planCardHead, PLAN_HEAD_FIT, PLAN_HEAD_STYLE } from './plan-ui'

let pass = 0
const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }
const texts = (t: number) => linesAt(t).map(l => l.text)

// ── (1) messages ────────────────────────────────────────────────────────────────────────────────────────────────────
_resetSay()
const t0 = 1000
hudSay('The Wilds', 'zone', undefined, t0)
hudSay('an old toast', 'info', undefined, t0)
setSayScope('plan')
ok(sayScope() === 'plan', 'scope set')
hudSay('Nothing there to take away.', 'info', undefined, t0 + 1)
ok(!texts(t0 + 1).includes('an old toast'), 'a planning toast replaces a toast from before planning')
ok(texts(t0 + 1).includes('The Wilds'), 'a zone line is not a toast: it stays')
hudSay('Editing the plan · nothing is spent', 'info', 6, t0 + 2)
ok(texts(t0 + 2).filter(t => t !== 'The Wilds').join('|') === 'Editing the plan · nothing is spent', 'one toast at a time: the second replaces the first (no run-together)')
ok(texts(t0 + 2 + SCOPE_TTL - 0.1).includes('Editing the plan · nothing is spent'), 'up for its short life')
ok(!texts(t0 + 2 + SCOPE_TTL + 0.1).includes('Editing the plan · nothing is spent'), `gone after SCOPE_TTL (${SCOPE_TTL} s), even asked for 6`)
ok(SCOPE_TTL <= 4, 'a planning toast lives 4 s at most')
hudSay('Tap a wall to put a window in it.', 'info', undefined, t0 + 3)
hudSay('9 m² of floor, on the plan.', 'info', undefined, t0 + 3.2)
ok(!texts(t0 + 3.2).includes('Tap a wall to put a window in it.'), 'a stale toast never answers the next action')
let pinged = 0; const un = subscribe(() => { pinged++ })
setSayScope(null)
ok(!texts(t0 + 3.3).some(t => t.startsWith('9 m')), 'leaving planning takes its toast down at once')
ok(pinged > 0, 'leaving planning tells the HUD')
un()
hudSay('a toast after planning', 'info', undefined, t0 + 4)
hudSay('another toast after planning', 'info', undefined, t0 + 4)
ok(texts(t0 + 4).includes('a toast after planning') && texts(t0 + 4).includes('another toast after planning'), 'outside planning toasts stack as before')
ok(texts(t0 + 7.9).includes('a toast after planning'), 'outside planning a toast keeps its own ttl (4 s)')
// the line fades itself out at the end of its life (CSS), whatever the HUD's redraw timer does
ok(Math.abs((fadeDelay({ at: 10, ttl: 3.5 }, 10) ?? -1) - (3.5 - SAY_FADE)) < 1e-9, 'a 3.5 s toast starts to fade at 3.2 s')
ok(fadeDelay({ at: 10, ttl: 3.5 }, 20) === 0, 'a line past its life fades at once')
ok(fadeDelay({ at: 10, ttl: 3.5, hold: true }, 10) === null, 'a held line (page not interactive yet) does not fade')
// placement
setSayPlace({ top: 140 }); ok(sayPlace()?.top === 140, 'the line can be placed under the plan bar')
setSayPlace(null); ok(sayPlace() === null, 'and handed back')
_resetSay()

// ── (2) Catalog card + header ─────────────────────────────────────────────────────────────────────────────────────
ok(CAT_SUB.whiteSpace !== 'nowrap' && CAT_SUB.textOverflow !== 'ellipsis' && CAT_SUB.overflow !== 'hidden', 'a card line wraps, never cut with an ellipsis')
ok(CAT_HEAD.position === 'sticky' && CAT_HEAD.top === -CAT_PAD, 'tabs + Floor toggle pinned flush with the panel top')
ok(CAT_HEAD_H >= 44, 'the list scroll-pads past the pinned row (a card brought into view is not under it)')
ok(!!CAT_HEAD.background && CAT_HEAD.background !== 'transparent', 'the pinned row is opaque (cards scroll under it)')

// ── (3) wall across the plot edge ─────────────────────────────────────────────────────────────────────────────────
// held ground: x in [0, 6], z in [0, 6]
const held = (x: number, z: number) => x >= 0 && x <= 6 && z >= 0 && z <= 6
const a = { i: 3, j: 2 }, b = { i: 10, j: 2 }
const keys = runKeys(a, b)
ok(keys.length === 7, 'the drag is 7 m')
const clip = clipRunToHeld(a, keys, held)
ok(clip.join(' ') === 'h,3,2 h,4,2 h,5,2', `clipped at the east edge: 3 m kept (${clip.join(' ')})`)
const blocked = { rects: [], circles: [] }
ok(!canLay({}, keys, 'goldwood', held, blocked).ok, 'the whole run is refused (as before)')
ok(canLay({}, clip, 'goldwood', held, blocked).ok, 'the clipped run is laid')
// dragged from outside in: keeps the inside stretch
const back = clipRunToHeld({ i: 10, j: 2 }, runKeys({ i: 10, j: 2 }, { i: 3, j: 2 }), held)
ok(back.join(' ') === 'h,3,2 h,4,2 h,5,2', 'dragged from outside in: the held stretch is kept')
// fully off the plot: nothing to keep (the caller keeps the whole run and refuses it)
ok(clipRunToHeld({ i: 8, j: 2 }, runKeys({ i: 8, j: 2 }, { i: 12, j: 2 }), held).length === 0, 'fully off the plot: nothing kept, so refused')
// an L-shaped hold: in, out, in again -> the stretch at the drag's start
const hold2 = (x: number) => (x >= 0 && x <= 3) || (x >= 5 && x <= 9)
const two = clipRunToHeld({ i: 0, j: 0 }, runKeys({ i: 0, j: 0 }, { i: 9, j: 0 }), (x) => hold2(x))
ok(two.join(' ') === 'h,0,0 h,1,0 h,2,0', `two held stretches: the one at the drag's start (${two.join(' ')})`)
const two2 = clipRunToHeld({ i: 9, j: 0 }, runKeys({ i: 9, j: 0 }, { i: 0, j: 0 }), (x) => hold2(x))
ok(two2[0] === 'h,5,0' && two2.length === 4, `from the other end: the far stretch (${two2.join(' ')})`)
// all held: unchanged
ok(clipRunToHeld(a, runKeys(a, { i: 6, j: 2 }), held).length === 3, 'all on held ground: the run is unchanged')

// ── (4) plan card header ─────────────────────────────────────────────────────────────────────────────────────────
ok(PLAN_HEAD_STYLE.whiteSpace === 'nowrap', 'the header never wraps')
const h1 = planCardHead({ pieces: 30, set: [], rooms: 2 })
ok(h1.length <= PLAN_HEAD_FIT, `'${h1}' fits (${h1.length} <= ${PLAN_HEAD_FIT})`)
ok(h1 === 'Plan · 30 m · 2 rooms · materials' || h1 === 'Plan · 30 m of wall · 2 rooms · materials', `the tester's plan reads '${h1}'`)
ok(planCardHead({ pieces: 6, set: [], rooms: 0 }) === 'Plan · 6 m of wall · materials', 'a short plan keeps the long form')
for (const p of [{ pieces: 120, set: [{ n: 12 }], rooms: 12 }, { pieces: 999, set: [{ n: 99 }], rooms: 9 }, { pieces: 0, set: [{ n: 3 }], rooms: 0 }]) {
  const h = planCardHead(p); ok(h.length <= PLAN_HEAD_FIT, `'${h}' fits (${h.length})`)
}

console.log(`plan-polish: ${pass} pass, ${fails.length} fail`)
if (fails.length) { for (const f of fails) console.log('  FAIL ' + f); process.exit(1) }
