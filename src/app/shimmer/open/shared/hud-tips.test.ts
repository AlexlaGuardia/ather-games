// Run: npx tsx src/app/shimmer/open/shared/hud-tips.test.ts
// BETA M517: the HUD first-view tips' rules (pure half of shared/hud-tips.ts) + the wiring that makes them true in the game.
import { readFileSync } from 'fs'
import { nextTip, retire, parseTips, step, tipVisible, NO_TIPS, START_RUN, TIP_MS, TIP_GAP_MS, HUD_TIPS, HUD_TIPS_KEY, HUD_TIP_ORDER, type TipRun, type TipsState } from './hud-tips'
import { KEEPER_KEY_SPECS } from '../../../../lib/keeper-key-specs'
let pass = 0, fail = 0
const ok = (c: unknown, m: string) => { if (c) pass++; else { fail++; console.log('FAIL', m) } }

const ALL = ['clock', 'where', 'marks', 'deeds']
// queue order + one-time
ok(nextTip(ALL, NO_TIPS) === 'clock', 'a newborn: the first tip is the first chip in queue order (clock)')
ok(nextTip(['marks', 'clock'], NO_TIPS) === 'clock', 'queue order is the tips order, not the chip list order')
ok(nextTip(ALL, retire(NO_TIPS, 'clock')) === 'where', 'a seen tip is skipped: the next one owed')
ok(nextTip(['gun'], NO_TIPS) === 'gun', 'a chip that shows later (the gun chip) gets its tip then')
ok(nextTip(['deeds'], { done: HUD_TIP_ORDER }) === null, 'all seen: no tip ever again')
ok(nextTip([], NO_TIPS) === null, 'no chip on screen: no tip')
ok(retire(retire(NO_TIPS, 'marks'), 'marks').done.length === 1, 'retire is idempotent')
ok(parseTips(null) === NO_TIPS && parseTips({ done: ['a', 3] }).done.join() === 'a' && parseTips('x') === NO_TIPS, 'parse is defensive')

// the runner: drive it like the page does
function drive(run: TipRun, tips: TipsState, ms: number, o: { present?: string[]; hold?: boolean } = {}) {
  const shown: string[] = []
  for (let t = 0; t < ms; t += 100) {
    const r = step(run, { present: o.present ?? ALL, tips, hold: !!o.hold, dtMs: 100 })
    run = r.run; if (r.retire) tips = retire(tips, r.retire)
    const v = tipVisible(run, !!o.hold); if (v && shown[shown.length - 1] !== v) shown.push(v)
  }
  return { run, tips, shown }
}
// held the whole time (the opening, the creator): nothing shows, nothing retires
let d = drive(START_RUN, NO_TIPS, 60_000, { hold: true })
ok(d.shown.length === 0 && d.tips.done.length === 0 && d.run.id === null, 'held (opening / creator): no tip shows, none is spent')
// released: the gap first, then the tips one at a time, each once, in order
d = drive(d.run, d.tips, TIP_GAP_MS - 200)
ok(d.shown.length === 0, 'the quiet gap after a hold: no tip pops the instant the hold ends')
d = drive(d.run, d.tips, 4 * (TIP_MS + TIP_GAP_MS) + 1000)
ok(d.shown.join() === 'clock,where,marks,deeds', `one at a time, each once, in order (got ${d.shown.join()})`)
ok(d.tips.done.length === 4 && d.run.id === null, 'all four retired after their time; none up after')
// one at a time: never two visible: tipVisible returns ONE id by construction; and a tip runs its full TIP_MS
let r: TipRun = { id: 'clock', shownMs: 0, gapMs: 0 }
r = step(r, { present: ALL, tips: NO_TIPS, hold: false, dtMs: TIP_MS - 1 }).run
ok(r.id === 'clock', 'a tip stays up until TIP_MS')
const fin = step(r, { present: ALL, tips: NO_TIPS, hold: false, dtMs: 1 })
ok(fin.retire === 'clock' && fin.run.id === null && fin.run.gapMs === TIP_GAP_MS, 'at TIP_MS it retires and the gap starts')
// a hold mid-tip hides it and freezes its clock (it is not spent unseen)
r = { id: 'marks', shownMs: 3000, gapMs: 0 }
const h = step(r, { present: ALL, tips: NO_TIPS, hold: true, dtMs: 60_000 })
ok(h.run.id === 'marks' && h.run.shownMs === 3000 && h.retire === null && tipVisible(h.run, true) === null, 'a hold mid-tip: hidden, clock frozen, not retired')
// dismissed (clicked): dropped, the gap, then the next
const c = step({ id: 'clock', shownMs: 500, gapMs: 0 }, { present: ALL, tips: retire(NO_TIPS, 'clock'), hold: false, dtMs: 100 })
ok(c.run.id === null && c.run.gapMs === TIP_GAP_MS - 100, 'a clicked tip is dropped at once, then the gap')
// its chip left the screen: dropped (not retired: it comes back with the chip)
const g = step({ id: 'gun', shownMs: 500, gapMs: 0 }, { present: ALL, tips: NO_TIPS, hold: false, dtMs: 100 })
ok(g.run.id === null && g.retire === null, 'chip gone (gun stowed): the tip drops, unspent')
// after a reload (the saved state): nothing again
d = drive(START_RUN, { done: [...ALL] }, 60_000)
ok(d.shown.length === 0, 'reload with all seen: no tip')

// words: placeholders, every one short, one line
ok(Object.values(HUD_TIPS).every(w => w.length > 0 && w.length <= 60 && !w.includes('—')), 'every tip is one short line, no em dash')
ok(KEEPER_KEY_SPECS.some(s => s.base === HUD_TIPS_KEY && !s.worldTied), 'HUD_TIPS_KEY is in KEEPER_KEY_SPECS (per keeper)')

// wiring
const hud = readFileSync(new URL('./game-hud.tsx', import.meta.url), 'utf8')
ok((hud.match(/<HudTip /g) ?? []).length === 1, 'GameHud draws the tip once (desktop only)')
ok(/tipsHold !== undefined && <HudTip/.test(hud), 'opt-in: a page that passes no tipsHold shows no tips')
ok(/hold=\{tipsHold \|\| !input \|\| !!fight/.test(hud), 'the tip is held by the page, a panel (input off) and a fight')
ok(/data-tip=\{s\.tip\}/.test(hud), 'status chips carry their tip id')
const clock = readFileSync(new URL('../../ui/hearth-hud.tsx', import.meta.url), 'utf8')
ok(/data-hud="clock"/.test(clock), 'the clock pill is findable (data-hud="clock")')
const page = readFileSync(new URL('../continent/page.tsx', import.meta.url), 'utf8')
ok(/tipsHold=\{openingDue \|\| !!talk \|\| errBirth === null \|\| birthRitual \|\| !clickPlayed\}/.test(page), 'the continent holds tips through the opening, talk, birth gate, creator, Click-to-play')
for (const t of ['where', 'marks', 'deeds', 'gun']) ok(new RegExp(`tip: '${t}'`).test(page), `the continent tags the ${t} chip`)

console.log(`hud-tips: ${pass} pass, ${fail} fail`)
if (fail) process.exit(1)
