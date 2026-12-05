// BETA M436: the six signed Moglin {KEEPER} lines (lark 12-04d › A5, SIGNED by Alex 12-04 all MAIN; kept 12-05, athernyx
// 3a164bb), word for word against the canon file, + the name rule (the player's chosen keeper name, else 'Keeper') + the
// triggers (greet / return / M158 wins its slot / met memory). The canon half needs /root/athernyx; elsewhere it SKIPs that half.
//   npx tsx src/app/shimmer/open/ather/lines-m436.test.ts
import { existsSync, readFileSync } from 'node:fs'
import { MOGLIN_NAME, SIGNED, GREETS, moglinNameKey, moglinLine, type MoglinNameKey } from './moglin-name-lines'
import { spokenName, parseMemory, freshMemory, hasMet, withMet, noteVisit, rememberLine, MET_CAP } from './folk-memory'
import { folkTalk, helloFor, _resetHeard, type FolkTalkActs } from './folk-talk'
import { folkOf, freshTrust } from './settlement-folk'
import type { Settlement } from './network'

let fails = 0, n = 0
const ok = (c: boolean, m: string) => { n++; if (!c) { fails++; console.log(`✗ ${m}`) } }
const KEYS: MoglinNameKey[] = ['greet1', 'greet2', 'return', 'sit', 'thanks', 'leave']

// ── canon: all six MAIN, word for word ──
const BATCH = '/root/athernyx/CANON/game/shimmer-lines-batch-2026-12-04d.md'
if (existsSync(BATCH)) {
  const src = readFileSync(BATCH, 'utf8')
  ok(/^\*\*SIGNED by Alex 2026-12-04[^\n]*all MAIN/m.test(src), 'the 12-04d batch is SIGNED, all MAIN')
  const rows = new Map([...src.matchAll(/^\| `moglin\.name\.([a-z0-9]+)` \| [^|]+ \| `([^`]+)` \| `([^`]+)` \|$/gm)].map(m => [m[1], m[2]]))
  ok(rows.size === 6, `6 moglin.name rows in canon (got ${rows.size})`)
  for (const k of KEYS) ok(MOGLIN_NAME[k] === rows.get(k), `${k}: game "${MOGLIN_NAME[k]}" vs canon MAIN "${rows.get(k)}"`)
} else console.log('SKIP canon half: athernyx not on this machine')
ok(SIGNED === true, 'moglin-name-lines SIGNED=true')
ok(Object.keys(MOGLIN_NAME).length === 6 && KEYS.every(k => MOGLIN_NAME[k].split('{KEEPER}').length === 2), 'six lines, one {KEEPER} slot each')

// ── the name rule: the chosen keeper name, else the word 'Keeper' in the same slot ──
ok(moglinLine('greet2', spokenName('Wren')) === 'Wren! Come in, come in.', 'a chosen name fills the slot')
ok(moglinLine('leave', spokenName(null)) === 'Mind how you go, Keeper.', 'no name: Keeper')
ok(moglinLine('thanks', spokenName('')) === 'Thank you, Keeper. That was kind.', 'empty name: Keeper')
ok(moglinLine('return', spokenName('xx_gamer99')) === 'Back again, Keeper. I thought that might be your step.', 'a non-name (digits/symbols): Keeper')
ok(moglinLine('sit', spokenName('fuck face')) === 'Sit a moment, Keeper, if you like.', 'a refused name: Keeper')
ok(moglinLine('greet1', 'A$&b') === 'Hello, A$&b. Mind the yard, I only just swept it.', 'a $ in a name is not a replace pattern')
ok(KEYS.every(k => !moglinLine(k, 'Wren').includes('{KEEPER}')), 'no {KEEPER} left once filled')

// ── which line ──
ok(moglinNameKey('s1-3:a', undefined, false, false) === null, 'Back / card hello (no rep): no named line')
ok(moglinNameKey('s1-3:a', 0, false, true) === null && moglinNameKey('s1-3:a', 0, true, true) === null, "M158's return-visit greeting wins rep 0: never two greetings")
ok(moglinNameKey('s1-3:a', 0, true, false) === 'return', 'a met Moglin, first hello: return')
ok(moglinNameKey('s1-3:a', 2, true, false) === 'return' && moglinNameKey('s1-3:a', 1, true, true) === 'return', 'a reopen with a met Moglin: return')
ok(moglinNameKey('s1-3:a', 1, false, false) === null, 'a reopen, never met: nothing')
const picks = new Set<string>()
for (let i = 0; i < 60; i++) { const k = moglinNameKey(`s1-${i}:m${i}`, 0, false, false); ok(!!k && GREETS.includes(k), `first meeting ${i}: a greet (${k})`); picks.add(k!) }
ok(picks.size === 3, `greet1 / greet2 / sit all picked across Moglins (${[...picks]})`)
ok(moglinNameKey('s1-3:a', 0, false, false) === moglinNameKey('s1-3:a', 0, false, false), 'one Moglin keeps one greeting')

// ── the met memory (garden folk memory `m`) ──
{ let m = freshMemory()
  ok(!hasMet(m, 'k1', 'f1'), 'fresh: nobody met')
  m = withMet(m, 'k1', 'f1'); ok(hasMet(m, 'k1', 'f1') && !hasMet(m, 'k2', 'f1'), 'met per keeper (k2 has not met f1)')
  ok(withMet(m, 'k1', 'f1') === m, 'met twice: unchanged')
  const back = parseMemory(JSON.stringify(m)); ok(hasMet(back, 'k1', 'f1'), 'met survives save + load')
  const visited = noteVisit(back, 's1-3', 'k1', 1000, new Set()).mem; ok(hasMet(visited, 'k1', 'f1'), 'a visit keeps the met list')
  ok(!parseMemory(JSON.stringify({ v: 1, s: {}, m: { k1: [3, null, ''] } })).m, 'junk met ids dropped')
  let big = freshMemory(); for (let i = 0; i < MET_CAP + 5; i++) big = withMet(big, 'k', `f${i}`)
  ok(big.m!.k.length === MET_CAP && !hasMet(big, 'k', 'f0') && hasMet(big, 'k', `f${MET_CAP + 4}`), 'capped, oldest dropped')
}

// ── folkTalk: the named line opens the hello; M158's greeting takes the slot alone ──
{ const s: Settlement = { id: 's1-3', name: 's1-3', x: 0, z: 0, biome: 'meadow' }
  const folk = folkOf(s, 1), f = folk[0], noop = () => {}
  const acts: FolkTalkActs = { go: noop, give: noop, recruit: noop, bye: noop }
  const asked: [number, boolean][] = []
  const named = (_: unknown, rep: number, remembered: boolean) => { asked.push([rep, remembered]); return remembered ? null : rep === 0 ? 'Wren! Come in, come in.' : 'Back again, Wren. I thought that might be your step.' }
  const ctx = (greet?: (f: { id: string }) => string | null) => ({ folk, home: folk, trust: freshTrust(), have: () => 0, room: 3, greet, named })
  _resetHeard()
  const first = folkTalk(ctx(() => null), helloFor(f.id), acts)
  ok(first.line === `Wren! Come in, come in. ${f.dream}`, `first visit, first hello: named greet + dream ("${first.line}")`)
  const again = folkTalk(ctx(() => null), helloFor(f.id), acts)
  ok(again.line.startsWith('Back again, Wren.') && again.line.endsWith(f.dream), 'reopened: the return line + dream')
  ok(folkTalk(ctx(() => null), { fid: f.id, screen: 'hello' }, acts).line === f.dream, 'Back to the hello: the dream alone')
  _resetHeard()
  const g = (x: { id: string }) => rememberLine(x.id, 2, 0, 3600_000, 'Wren')
  const rv = folkTalk(ctx(g), helloFor(f.id), acts)
  ok(rv.line === `${g(f)} ${f.dream}` && asked.at(-1)![1] === true, "return visit: M158's greeting alone (named told it was taken)")
  const glade = { ...f, id: 'moonwell:hazel', home: 'moonwell' }; _resetHeard()
  ok(!folkTalk({ ...ctx(() => null), folk: [glade], home: [glade] }, helloFor(glade.id), acts).line.includes('Wren'), 'the Glade keeps its own signed hello')
}

console.log(fails ? `lines-m436: FAIL ${fails}/${n}` : `lines-m436: PASS ${n}/${n}`); process.exit(fails ? 1 : 0)
