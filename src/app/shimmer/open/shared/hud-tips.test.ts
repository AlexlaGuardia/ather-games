// Run: npx tsx src/app/shimmer/open/shared/hud-tips.test.ts
// BETA M517: the HUD first-view tips' rules (pure half of shared/hud-tips.ts) + the wiring that makes them true in the game.
import { readFileSync } from 'fs'
import { momentsOf, GROUND_TIP_R, isMomentTip, MOMENT_TIPS, tipMs, guideHoldsTips, nextTip, retire, parseTips, settleTips, isTipsNewborn, step, tipVisible, NO_TIPS, START_RUN, TIP_MS, TIP_GAP_MS, HUD_TIPS, HUD_TIPS_KEY, HUD_TIP_ORDER, type TipRun, type TipsState } from './hud-tips'
import { KEEPER_KEY_SPECS } from '../../../../lib/keeper-key-specs'
let pass = 0, fail = 0
const ok = (c: unknown, m: string) => { if (c) pass++; else { fail++; console.log('FAIL', m) } }

const ALL = ['clock', 'where', 'marks', 'deeds']
const NB: TipsState = { done: [], newborn: true }   // a newborn, owed every tip (M517 s2)
// queue order + one-time
ok(nextTip(ALL, NB) === 'clock', 'a newborn: the first tip is the first chip in queue order (clock)')
ok(nextTip(['marks', 'clock'], NB) === 'clock', 'queue order is the tips order, not the chip list order')
ok(nextTip(ALL, retire(NB, 'clock')) === 'where', 'a seen tip is skipped: the next one owed')
ok(nextTip(['gun'], NB) === 'gun', 'a chip that shows later (the gun chip) gets its tip then')
ok(nextTip(['deeds'], { done: HUD_TIP_ORDER, newborn: true }) === null, 'all seen: no tip ever again')
ok(nextTip([], NB) === null, 'no chip on screen: no tip')
// BETA M551 (walk 6 N4): a moment tip owed now jumps the chip queue (Grey matter + Grimoire held 'ground' back until Greg's talk took the screen)
ok(nextTip(['greyMatter', 'grimoire', 'ground'], NB) === 'ground', 'M551: the ground moment goes before the chip tips queued ahead of it')
ok(nextTip(['greyMatter', 'grimoire', 'ground'], retire(NB, 'ground')) === 'greyMatter', 'M551: once the moment tip is seen, the chips resume in order')
ok(nextTip(['clock', 'gate', 'ground'], NB) === 'gate', 'M551: two moments owed: the tips order between them')
ok(retire(retire(NB, 'marks'), 'marks').done.length === 1, 'retire is idempotent')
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
let d = drive(START_RUN, NB, 60_000, { hold: true })
ok(d.shown.length === 0 && d.tips.done.length === 0 && d.run.id === null, 'held (opening / creator): no tip shows, none is spent')
// released: the gap first, then the tips one at a time, each once, in order
d = drive(d.run, d.tips, TIP_GAP_MS - 200)
ok(d.shown.length === 0, 'the quiet gap after a hold: no tip pops the instant the hold ends')
d = drive(d.run, d.tips, 4 * (TIP_MS + TIP_GAP_MS) + 1000)
ok(d.shown.join() === 'clock,where,marks,deeds', `one at a time, each once, in order (got ${d.shown.join()})`)
ok(d.tips.done.length === 4 && d.run.id === null, 'all four retired after their time; none up after')
// one at a time: never two visible: tipVisible returns ONE id by construction; and a tip runs its full TIP_MS
let r: TipRun = { id: 'clock', shownMs: 0, gapMs: 0 }
r = step(r, { present: ALL, tips: NB, hold: false, dtMs: TIP_MS - 1 }).run
ok(r.id === 'clock', 'a tip stays up until TIP_MS')
const fin = step(r, { present: ALL, tips: NB, hold: false, dtMs: 1 })
ok(fin.retire === 'clock' && fin.run.id === null && fin.run.gapMs === TIP_GAP_MS, 'at TIP_MS it retires and the gap starts')
// a hold mid-tip hides it and freezes its clock (it is not spent unseen)
r = { id: 'marks', shownMs: 3000, gapMs: 0 }
const h = step(r, { present: ALL, tips: NB, hold: true, dtMs: 60_000 })
ok(h.run.id === 'marks' && h.run.shownMs === 3000 && h.retire === null && tipVisible(h.run, true) === null, 'a hold mid-tip: hidden, clock frozen, not retired')
// dismissed (clicked): dropped, the gap, then the next
const c = step({ id: 'clock', shownMs: 500, gapMs: 0 }, { present: ALL, tips: retire(NB, 'clock'), hold: false, dtMs: 100 })
ok(c.run.id === null && c.run.gapMs === TIP_GAP_MS - 100, 'a clicked tip is dropped at once, then the gap')
// its chip left the screen: dropped (not retired: it comes back with the chip)
const g = step({ id: 'gun', shownMs: 500, gapMs: 0 }, { present: ALL, tips: NB, hold: false, dtMs: 100 })
ok(g.run.id === null && g.retire === null, 'chip gone (gun stowed): the tip drops, unspent')
// after a reload (the saved state): nothing again
d = drive(START_RUN, { done: [...ALL], newborn: true }, 60_000)
ok(d.shown.length === 0, 'reload with all seen: no tip')

// ── M517 s2 (Alex 12-09): NEWBORNS ONLY ──
ok(nextTip(ALL, NO_TIPS) === null, 'no record / undecided: no tip (the safe default)')
ok(nextTip(ALL, { done: [], newborn: false }) === null, 'an existing keeper with nothing seen: still no tip')
ok(drive(START_RUN, { done: [], newborn: false }, 120_000).shown.length === 0, 'an existing keeper: two minutes of HUD, no tip ever')
ok(parseTips({ done: [] }).newborn === false && parseTips({ done: [], newborn: true }).newborn === true, 'parse: newborn only when saved true (s1 records = not newborn)')
ok(retire(NB, 'clock').newborn === true, 'retiring a tip keeps the newborn mark')
// who is a newborn: on the spine at act 1, Veyra not yet heard, not the owner sandbox
ok(isTipsNewborn({ act: 1, intro: false }, false), 'act 1, intro not heard: newborn')
ok(!isTipsNewborn({ act: 1, intro: true }, false), 'act 1, Veyra heard (past the opening): NOT a newborn')
ok(!isTipsNewborn({ act: 3, intro: true }, false) && !isTipsNewborn({ act: 7, intro: false }, false), 'later acts: NOT a newborn')
ok(!isTipsNewborn(null, false), 'off the spine (the old flow, a returning keeper): NOT a newborn')
ok(!isTipsNewborn({ act: 1, intro: false }, true), 'the owner spine sandbox: NOT a newborn')
// the one-time decision + the migration
const fresh = settleTips(null, true)
ok(fresh?.newborn === true && fresh.done.length === 0, 'no record + newborn: owed every tip')
const old = settleTips(null, false)
ok(old?.newborn === false && HUD_TIP_ORDER.every(t => old.done.includes(t)), 'no record + existing keeper: saved as all seen (migration)')
ok(settleTips(JSON.stringify(old), true) === null, 'a saved record is never re-decided (a later spine reset cannot turn tips on)')
ok(settleTips(JSON.stringify({ done: [] }), true) === null, 'an s1-era record is kept (and reads not-newborn)')
// wiring: the continent decides once, right after spineEntry
const pg = readFileSync(new URL('../continent/page.tsx', import.meta.url), 'utf8')
ok(/useEffect\(\(\) => \{ const sp = spineEntry\(\); settleTipsFor\(isTipsNewborn\(sp, spineSandboxOn\(\)\)\) \}, \[\]\)/.test(pg), 'the continent settles the tips from spineEntry() on mount')
const store = readFileSync(new URL('./hud-tips.ts', import.meta.url), 'utf8')
ok(/if \(s\.newborn\) put\(retire\(s, id\)\)/.test(store), 'retireTip never writes an undecided record (it would block the decision)')

// words: placeholders, every one short, one line
ok(HUD_TIP_ORDER.filter(id => !isMomentTip(id)).every(id => HUD_TIPS[id].length > 0 && HUD_TIPS[id].length <= (id === 'greyMatter' || id === 'grimoire' ? 80 : 60)), 'every CHIP tip is one short line (the two signed 12-10d D7 lines: one sentence and a half, <= 80)')
ok(Object.values(HUD_TIPS).every(w => !w.includes('—')), 'no em dash')
ok(KEEPER_KEY_SPECS.some(s => s.base === HUD_TIPS_KEY && !s.worldTied), 'HUD_TIPS_KEY is in KEEPER_KEY_SPECS (per keeper)')

// M517 s4 (Alex 12-10: tips AFTER the course-start guide): which live guide holds the tips
ok(!guideHoldsTips({ on: false, beat: null }), 'no guide up: no hold')
ok(guideHoldsTips({ on: true, beat: 'spine:course-start' }), 'the course-start trail holds')
ok(guideHoldsTips({ on: true, beat: 'spine:course' }), 'a timed course run holds')
for (const b of ['wake', 'walk', 'bonn', 'tour-hazel', 'greg-talk']) ok(!guideHoldsTips({ on: true, beat: b }), `M553 N2: a tutorial-director beat (${b}) does not hold: after Greg's talks the tour's beats stood for good and the chip tips never came`)
for (const b of ['spine:veyra', 'spine:yard', 'spine:mailbox', 'spine:courser', 'spine:greg']) ok(!guideHoldsTips({ on: true, beat: b }), `the spine's later trail (${b}) does not hold: the tips can show after the course-start guide`)

// wiring
const hud = readFileSync(new URL('./game-hud.tsx', import.meta.url), 'utf8')
ok((hud.match(/<HudTip /g) ?? []).length === 1, 'GameHud draws the tip once (desktop only)')
ok(/tipsHold !== undefined && <HudTip/.test(hud), 'opt-in: a page that passes no tipsHold shows no tips')
ok(/hold=\{tipsHold \|\| !input \|\| !!fight/.test(hud), 'the tip is held by the page, a panel (input off) and a fight')
ok(/tgOn\.current = guideHoldsTips\(tg\)/.test(hud), 'the live guide holds through guideHoldsTips (course-start, not the whole spine)')
ok(/data-tip=\{s\.tip\}/.test(hud), 'status chips carry their tip id')
const clock = readFileSync(new URL('../../ui/hearth-hud.tsx', import.meta.url), 'utf8')
ok(/data-hud="clock"/.test(clock), 'the clock pill is findable (data-hud="clock")')
const page = readFileSync(new URL('../continent/page.tsx', import.meta.url), 'utf8')
ok(/tipsHold=\{openingDue \|\| !!talk \|\| errBirth === null \|\| birthRitual \|\| !clickPlayed\}/.test(page), 'the continent holds tips through the opening, talk, birth gate, creator, Click-to-play')
for (const t of ['where', 'marks', 'deeds', 'gun']) ok(new RegExp(`tip: '${t}'`).test(page), `the continent tags the ${t} chip`)

// ── M540 (Alex 12-10): the old first-load paragraph, as MOMENT tips ──
// lark 12-10d F (SIGNED Alex 12-10, MAIN) replaced the old paragraph's verbatim sentences: the words are diffed against the canon
// file in shared/lines-12-10d.test.ts (this file keeps the shape: one line each, queued after the chip tips, no placeholder marker)
ok(MOMENT_TIPS.length === 7 && MOMENT_TIPS.every(id => HUD_TIP_ORDER.indexOf(id) > HUD_TIP_ORDER.indexOf('gun')), 'seven moment tips (12-10d F + F2 waymark), queued after the chip tips')
const tipsSrc = readFileSync(new URL('./hud-tips.ts', import.meta.url), 'utf8')
for (const id of MOMENT_TIPS) ok(new RegExp(`\\n  ${id}: .*// signed 12-10d F`).test(tipsSrc) && !HUD_TIPS[id].includes('\n'), `moment tip ${id} is marked signed (12-10d) in code, one line`)
// triggers
const AT = { zone: 'plot' as const, crucible: false, near: null, prompt: null, treePrompt: false, bagGrew: false }
ok(momentsOf(AT).length === 0, 'standing on the plot, nothing in reach: no moment (nothing at first load)')
ok(momentsOf({ ...AT, near: 'gate', prompt: 'E · the gate (fold map)' }).join() === 'gate', 'at a fold-map gate: the gate tip')
ok(momentsOf({ ...AT, zone: 'glade', near: 'gate', prompt: 'E · the gate' }).length === 0, "the tutorial's straight-out gate (no fold map): no gate tip")
ok(momentsOf({ ...AT, zone: 'glade', near: 'greg', prompt: 'E · Gregory (buy ground)' }).join() === 'ground', 'near Gregory: the ground tip')
// M546 N4 (Alex 12-11): within GROUND_TIP_R (8 m) of Greg, no aiming at him needed; past it, nothing
ok(GROUND_TIP_R === 8, 'M546 N4 the ground tip radius is 8 m')
ok(momentsOf({ ...AT, zone: 'glade', gregDist: 6.6 }).join() === 'ground', 'M546 N4 6.6 m off Greg (the gate hop spot), not aimed: the ground tip')
ok(momentsOf({ ...AT, zone: 'glade', gregDist: 8 }).join() === 'ground', 'M546 N4 at 8 m: the ground tip')
ok(momentsOf({ ...AT, zone: 'glade', gregDist: 8.5 }).length === 0, 'M546 N4 past 8 m, not aimed: no tip')
ok(momentsOf({ ...AT, zone: 'glade', near: 'greg', gregDist: 2 }).join() === 'ground', 'M546 N4 aimed and close: one ground tip, not two')
ok(/gregDist: Math\.hypot\(lc\.px - gregLive\.current\.x, lc\.pz - gregLive\.current\.z\)/.test(readFileSync(new URL('../ather/page.tsx', import.meta.url), 'utf8')), 'M546 N4 the plot page passes the keeper-to-Greg distance')
ok(momentsOf({ ...AT, zone: 'wilds' }).join() === 'hollows,home', 'in the Wilds: the Hollows + Repeater tip, then H home')
ok(momentsOf({ ...AT, zone: 'wilds', crucible: true }).length === 0, 'in the Crucible: not the Wilds tips')
ok(momentsOf({ ...AT, treePrompt: true }).join() === 'prune', 'a tree in reach: the prune tip')
ok(momentsOf({ ...AT, bagGrew: true }).join() === 'bag', 'something landed in the bag: the bag tip')
// a moment tip outlives its moment once up (walking past a gate), and a long one stays up long enough to read
const mg = step({ id: 'gate', shownMs: 500, gapMs: 0 }, { present: [], tips: NB, hold: false, dtMs: 100 })
ok(mg.run.id === 'gate' && mg.run.shownMs === 600, 'moment gone: the moment tip stays up')
ok(tipMs('hollows') > TIP_MS && tipMs('clock') === TIP_MS && tipMs('home') === TIP_MS, 'a long moment line stays up longer (12-10d: hollows is the long one now); chip tips keep TIP_MS')
const mr = step({ id: 'gate', shownMs: tipMs('gate') - 1, gapMs: 0 }, { present: [], tips: NB, hold: false, dtMs: 1 })
ok(mr.retire === 'gate', 'the moment tip retires after its own time')
// once only, newborns only: a moment that comes again after retiring shows nothing; an existing keeper never sees one
d = drive(START_RUN, NB, 90_000, { present: ['clock', 'where', 'marks', 'deeds', 'gun', 'gate'] })
ok(d.shown.join() === 'gate,clock,where,marks,deeds,gun' && d.tips.done.includes('gate'), `M551: the gate moment tip FIRST (was after the chip tips), once (got ${d.shown.join()})`)
ok(drive(d.run, d.tips, 30_000, { present: ['gate'] }).shown.length === 0, 'at the gate again: nothing')
ok(drive(START_RUN, { done: [], newborn: false }, 30_000, { present: ['gate', 'ground', 'hollows'] }).shown.length === 0, 'an existing keeper: no moment tip')
ok(settleTips(null, false)!.done.includes('gate'), 'a keeper settled as not-newborn has every moment tip saved as seen')
// wiring: the plot page
const ather = readFileSync(new URL('../ather/page.tsx', import.meta.url), 'utf8')
ok(/tipsHold=\{!played \|\| !!tour\?\.talk \|\| birthUp\} moments=\{moments\}/.test(ather), 'the plot page opts into the tips with its moments, held under Click-to-play / Greg talking / the creator')
ok(/const mo = momentsOf\(\{ zone: zone\.kind, crucible: !!crucibleRef\.current, near: n\?\.kind \?\? null, prompt: p,/.test(ather), 'the plot page reports its moments off the HUD tick (the same near + prompt the E prompt uses)')
ok(/\.\.\.moments\]\} hold=/.test(hud) && /if \(isMomentTip\(id\)\)/.test(hud), 'GameHud queues the moments and draws a moment tip unanchored')

console.log(`hud-tips: ${pass} pass, ${fail} fail`)
if (fail) process.exit(1)
