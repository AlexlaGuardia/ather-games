// MANA'NANA feel pass (M416 s2) — run: npx tsx src/app/manana/lib/feel.test.ts
import { W, H, idx, gem, empty, puffCell, swapped, swapMakesMatch, isSpecial, anyMove, genBoard, type Cell } from './match3'
import { START_MOVES, MOVES_PER_MILESTONE, milestoneTarget, simulateRun, findMove, hintsOn, popupSize, LABELS, emptyRunStats, addMove, fromBest, keyAction } from './feel'

let ok = 0, bad = 0
const chk = (n: string, c: boolean, x = '') => { c ? ok++ : (bad++, console.error('  FAIL:', n, x)) }

// ── run length ───────────────────────────────────────────────────────────────
chk('Endless starts at 25 moves (was 20)', START_MOVES === 25)
chk('refill is +4 moves', MOVES_PER_MILESTONE === 4)
chk('targets rise', [0, 1, 2, 3, 4, 5].every((n) => milestoneTarget(n + 1) > milestoneTarget(n)))
chk('first target gentler than the old 1,200', milestoneTarget(0) < 1200)
chk('third target gentler than the old 5,600', milestoneTarget(2) < 5600)
const decent = simulateRun(100)
chk('a decent run (100/move) earns 3-5 refills', decent.refills >= 3 && decent.refills <= 5, JSON.stringify(decent))
const good = simulateRun(130)
chk('a good run (130/move) earns 3-5 refills', good.refills >= 3 && good.refills <= 5, JSON.stringify(good))
const weak = simulateRun(80)
chk('a weak run (80/move) still sees a refill', weak.refills >= 1, JSON.stringify(weak))
chk('a weak run earns fewer than a decent one', weak.refills < decent.refills)
chk('runs end (no infinite refill at 100/move)', decent.moves < 200)

// ── findMove ────────────────────────────────────────────────────────────────
let seed = 777
const rng = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff }
let agree = 0, valid = 0, found = 0
for (let t = 0; t < 200; t++) {
  const b = genBoard(rng)
  const m = findMove(b)
  if ((m !== null) === anyMove(b)) agree++
  if (m) found++
  if (m && (swapMakesMatch(b, m[0], m[1]) || isSpecial(b[m[0]]) || isSpecial(b[m[1]]))) valid++
}
chk('findMove agrees with anyMove on 200 boards', agree === 200, `${agree}`)
chk('every found move is a real swap', found > 0 && valid === found, `${valid}/${found}`)

// a hand board with exactly one move: a stripe of colours that never match, plus one setup
const dead = (): Cell[] => Array.from({ length: W * H }, (_, i) => gem(((i % W) + 2 * Math.floor(i / W)) % 5))
const d0 = dead()
chk('the striped board has no move', findMove(d0) === null)
// set up: row 0 cols 0,1 = colour 5, col 3 = 5 → swap (2,3) makes 5-5-5
const d1 = dead(); d1[idx(0, 0)] = gem(5); d1[idx(1, 0)] = gem(5); d1[idx(3, 0)] = gem(5)
const m1 = findMove(d1)
chk('finds the one planted swap', !!m1 && swapMakesMatch(d1, m1[0], m1[1]), JSON.stringify(m1))
chk('the planted swap is (2,0)<->(3,0)', !!m1 && m1[0] === idx(2, 0) && m1[1] === idx(3, 0), JSON.stringify(m1))
// a lone special counts as a move; but not one walled in by puffs
const d2 = dead(); d2[idx(4, 4)] = { ...gem(1), kind: 'prism' }
chk('a special is a move', !!findMove(d2))
const d3 = dead(); d3[idx(0, 0)] = { ...gem(1), kind: 'prism' }; d3[idx(1, 0)] = puffCell(); d3[idx(0, 1)] = puffCell()
chk('a special walled in by puffs is not offered', findMove(d3) === null)
chk('never offers an empty cell', findMove(Array.from({ length: W * H }, () => empty())) === null)
void swapped; void H

// ── hints off in Daily ──────────────────────────────────────────────────────
chk('hints on in Endless', hintsOn('endless'))
chk('hints on in Story', hintsOn('quests'))
chk('hints off in Daily', !hintsOn('daily'))

// ── popup ───────────────────────────────────────────────────────────────────
chk('popup grows with heat', popupSize(120, 2) > popupSize(120, 1))
chk('popup grows with gain', popupSize(2000, 1) > popupSize(30, 1))
chk('popup capped', popupSize(1e9, 9) <= 40)
chk('popup readable at the floor', popupSize(30, 1) >= 18)

// ── labels ──────────────────────────────────────────────────────────────────
chk('bonus bar shows the target number', LABELS.bonusBar(4, 3050) === '+4 moves at 3,050')
chk('no label says "ather meter"', !JSON.stringify(Object.values(LABELS).map((v) => (typeof v === 'function' ? (v as (a: number, b: number) => string)(4, 100) : v))).toLowerCase().includes('ather meter'))
chk('heat pill no longer says Ather', !LABELS.heat(1.5).toLowerCase().includes('ather'))
chk('the moves bar is Extra Moves (lark 12-04c MAIN)', LABELS.barName === 'Extra Moves' && !/ather/i.test(LABELS.barName))
chk('surge ready tap line is the lark 12-04d wording', LABELS.surgeReadyTap === 'Ready. Tap to Surge.')
chk('surge ready line has no "tap" (desktop wording)', !/tap/i.test(LABELS.surgeReady))
chk('home Endless line no longer promises no limit', !/no limit/i.test(LABELS.homeEndless))

// ── M416 s3 desktop labels ───────────────────────────────────────────────────
const squash = (t: string) => t.replace(/\s+/g, '')
chk('desktop legend reuses the footer words (no new wording beyond the title)', LABELS.legend.every((it) => squash(LABELS.specialsLine).includes(squash(it.text))))
chk('desktop legend names Surge, Prism and Star', ['Surge', 'Prism', 'Star'].every((k) => LABELS.legend.some((it) => it.text.includes(k))))
chk('desktop trail footer says click, never tap', /click/i.test(LABELS.trailFooterDesk) && !/tap/i.test(LABELS.trailFooterDesk))
chk('desktop trail footer = lark 12-04c MAIN', LABELS.trailFooterDesk === 'click your glowing pitstop to play')

// ── M416 s5 polish: run stats, best nudge, keys ─────────────────────────────
const st = (spawned: number, puffs: number) => ({ spawned: Array(spawned).fill(0), puffs })
let rs = emptyRunStats()
rs = addMove(rs, [st(1, 0), st(0, 2), st(0, 0)])
rs = addMove(rs, [st(0, 1)])
rs = addMove(rs, [st(2, 0), st(0, 0)])
chk('biggest cascade = the longest chain, not the sum', rs.biggestCascade === 3, JSON.stringify(rs))
chk('specials forged sum every spawn', rs.specialsForged === 3, JSON.stringify(rs))
chk('puffs cleared sum every burst', rs.puffsCleared === 3, JSON.stringify(rs))
chk('fromBest: short of the best = the gap', fromBest(1200, 2000) === 800)
chk('fromBest: tie / beat / no best = null', fromBest(2000, 2000) === null && fromBest(2500, 2000) === null && fromBest(10, 0) === null)
chk('fromBest label carries the number', LABELS.fromBest(800).includes('800'))
const K = (code: string, key = '', x: Record<string, boolean> = {}) => ({ code, key, ...x })
const live = { paused: false, over: false }, paused = { paused: true, over: false }, over = { paused: false, over: true }
chk('Esc pauses (and resumes) in play', keyAction(K('Escape', 'Escape'), live) === 'pause' && keyAction(K('Escape', 'Escape'), paused) === 'pause')
chk('Esc does nothing on the end screen', keyAction(K('Escape', 'Escape'), over) === null)
chk('R restarts, M mutes', keyAction(K('KeyR', 'r'), live) === 'restart' && keyAction(K('KeyM', 'm'), live) === 'mute' && keyAction(K('KeyR', 'r'), over) === 'restart')
chk('Space fires the Surge in play', keyAction(K('Space', ' '), live) === 'surge')
chk('Space is left to the focused button when paused / over (no double act)', keyAction(K('Space', ' '), paused) === null && keyAction(K('Space', ' '), over) === null)
chk('Ctrl+R / Cmd+R stay the browser reload', keyAction(K('KeyR', 'r', { ctrlKey: true }), live) === null && keyAction(K('KeyR', 'r', { metaKey: true }), live) === null)
chk('held keys do not repeat-act', keyAction(K('KeyM', 'm', { repeat: true }), live) === null)

console.log(`feel: ${ok} ok, ${bad} failed`)
if (bad) process.exit(1)
