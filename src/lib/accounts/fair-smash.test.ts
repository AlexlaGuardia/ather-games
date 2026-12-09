// Thistledown Fair SMASH oracle (BETA M233 s1) — run: npx tsx src/lib/accounts/fair-smash.test.ts
import { readFileSync, unlinkSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { _openAt, upsertGoogleAccount, claimUsername, deleteAccount } from './db'
import { smashBoard, recordSmash } from './fair-smash'
import { SMASH_TRIES, SMASH_SEASON, MAX_HIT, cleanHit, smashDay } from '@/app/shimmer/open/ather/fair-smash-rules'
import { tentLabel, TENT_PLAN, SEASON } from '@/app/shimmer/open/ather/network'
import { smashHit, smashMove } from '@/app/shimmer/open/ather/fair-smash'

let failures = 0, passes = 0
const ok = (c: boolean, label: string) => { if (c) passes++; else { failures++; console.log(`  FAIL  ${label}`) } }

// ── the plan (M384 s4: the roving tents are deleted; TENT_PLAN = the Clash brackets the carnival's centre tent rotates) ──
const count = (c: string, l?: string) => TENT_PLAN.filter(t => t.contest === c && (l === undefined || t.level === l)).length
ok(count('clash') === 5 && count('clash', 'easy') === 2 && count('clash', 'average') === 2 && count('clash', 'difficult') === 1 && count('dash') === 1 && count('smash') === 1,
  `the season's plan: 5 Clash (2 easy, 2 average, 1 difficult), 1 Dash, 1 Smash (${TENT_PLAN.map(t => tentLabel(t)).join(', ')})`)
ok(TENT_PLAN.every(t => (t.contest === 'clash') === !!t.level), 'only Clash brackets carry a difficulty')
ok(SMASH_SEASON === SEASON, 'the board season is the network season')

// ── the rules ──
const canon = readFileSync('/root/athernyx/CANON/game/thistledown-fair-script.md', 'utf8')
ok(/"Three tries each\. Nobody counts the misses\."/.test(canon) && SMASH_TRIES === 3, 'three tries a day: the signed bark B3')
ok(cleanHit(5) === 5 && cleanHit(0) === null && cleanHit(1.5) === null && cleanHit(MAX_HIT + 1) === null && cleanHit('x') === null, 'a hit is a whole number 1..MAX_HIT')

// ── the hit: the battle system's damage ──
const fixed = () => 0.5   // no crit (0.5 > 0.0625), mid spread
const fresh = smashHit('fox', undefined, 'base', fixed), grown = smashHit('fox', { form: 'base', g: {}, plays: 0, grown: 20 }, 'base', fixed)
ok(fresh.hit >= 1 && grown.hit > fresh.hit * 3, `a grown spirit hits far harder (fresh ${fresh.hit}, grown 20: ${grown.hit})`)
const trained = smashHit('fox', { form: 'base', g: { pwr: 20 }, plays: 0, grown: 20 }, 'base', fixed)
ok(smashMove('fox').power >= 40 && (trained.hit >= grown.hit), `her hardest move swings (${smashMove('fox').name}); training never lowers a hit (${grown.hit} -> ${trained.hit})`)
ok(smashHit('fox', undefined, 'base', () => 0.01).crit, 'a crit roll crits')

// ── the board ──
const path = join(tmpdir(), `fair-smash-${process.pid}.db`)
_openAt(path)
const mk = (name: string) => { const a = upsertGoogleAccount(`g-${name}`, null, null); claimUsername(a.user_id, name); return a.user_id }
const [a, b] = ['smash_a', 'smash_b'].map(mk)
const t0 = Date.UTC(2026, 10, 27, 12)
ok(smashBoard(1, null, t0).top.length === 0 && !smashBoard(1, null, t0).signedIn && smashBoard(1, a, t0).triesLeft === SMASH_TRIES, 'an empty board; three tries')
const r1 = recordSmash(a, 1, { hit: 40, spirit: 'Vulnyx' }, t0)
ok(r1.ok && r1.value.best === 40 && r1.value.triesLeft === 2, 'a swing lands and spends a try')
recordSmash(a, 1, { hit: 25, spirit: 'Vulnyx' }, t0)
ok(smashBoard(1, a, t0).best === 40, 'a lower hit keeps the best')
const r3 = recordSmash(a, 1, { hit: 55, spirit: 'Vulnore<script>' }, t0)
ok(r3.ok && r3.value.best === 55 && r3.value.top[0].spirit === 'Vulnorescript' && r3.value.triesLeft === 0, 'a higher hit takes the best; the spirit name is cleaned')
const r4 = recordSmash(a, 1, { hit: 999, spirit: 'x' }, t0)
ok(!r4.ok && smashBoard(1, a, t0).best === 55, 'a fourth swing that day is refused')
ok(recordSmash(a, 1, { hit: 30, spirit: 'x' }, t0 + 86400000).ok && smashDay(t0 + 86400000) !== smashDay(t0), 'the tries come back the next day')
ok(!recordSmash(b, 1, { hit: MAX_HIT + 5 }, t0).ok && smashBoard(1, b, t0).triesLeft === SMASH_TRIES, 'a hit past the cap is refused and spends no try')
recordSmash(b, 1, { hit: 70, spirit: 'Hexl' }, t0)
const seenByB = smashBoard(1, b, t0)
ok(seenByB.top.map(r => `${r.who}:${r.best}:${r.mine}`).join() === 'smash_b:70:true,smash_a:55:false', `keeper B sees both, best first (${seenByB.top.map(r => `${r.who}:${r.best}`)})`)
ok(smashBoard(2, b, t0).top.length === 0, 'a new season, a clean board')
deleteAccount(a)
ok(smashBoard(1, b, t0).top.length === 1, 'a deleted keeper leaves the board')
try { unlinkSync(path) } catch { /* */ }

console.log(`fair-smash: ${passes}/${failures}`)
process.exit(failures ? 1 : 0)
