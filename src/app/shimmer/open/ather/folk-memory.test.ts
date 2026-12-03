// folk-memory.ts (BETA M158 s1): settlements remember the keepers who visit and say their name.
//   npx tsx src/app/shimmer/open/ather/folk-memory.test.ts
import { freshMemory, parseMemory, noteVisit, spokenName, fillKeeper, rememberSlot, rememberLine, FOLK_MEMORY_KEY, VISIT_GAP_MS, OFTEN_VISITS, LONG_AWAY_MS, KEEPER_FALLBACK } from './folk-memory'
import { REMEMBER, SIGNED } from './folk-memory-lines'
import { folkTalk, helloFor, _resetHeard, type FolkTalkActs } from './folk-talk'
import { folkOf, freshTrust } from './settlement-folk'
import { GARDEN_KEY_SPECS, KEEPER_KEY_SPECS } from '@/lib/keeper-key-specs'
import type { Settlement } from './network'
let pass = 0, fail = 0
const ok = (c: boolean, m: string) => { if (c) pass++; else { fail++; console.log('  FAIL', m) } }
const T0 = 1_800_000_000_000, H = 3600 * 1000

// ── the record: two keepers, one settlement, reload-safe ──
{ let m = freshMemory(); const page1 = new Set<string>()
  let v = noteVisit(m, 's1-3', 'kA', T0, page1); m = v.mem
  ok(v.counted && v.n === 1 && v.prevLast === null, 'first visit counted, n=1, no previous')
  v = noteVisit(m, 's1-3', 'kA', T0 + 60_000, page1); m = v.mem
  ok(!v.counted && v.n === 1, 'a second talk on the same page, a minute later, is the same visit')
  v = noteVisit(m, 's1-3', 'kB', T0 + 90_000, page1); m = v.mem
  ok(v.counted && v.n === 1, 'another keeper of the garden is remembered on its own')
  // RELOAD: through the stored string, a new page
  m = parseMemory(JSON.stringify(m)); const page2 = new Set<string>()
  v = noteVisit(m, 's1-3', 'kA', T0 + 2 * H, page2); m = v.mem
  ok(v.counted && v.n === 2 && v.prevLast === T0, 'after a reload: visit 2, remembering when the last was')
  ok(m.s['s1-3'].kB.n === 1 && m.s['s1-3'].kA.n === 2, 'each keeper keeps its own count')
  v = noteVisit(m, 's1-3', 'kA', T0 + 2 * H + VISIT_GAP_MS, page2); m = v.mem
  ok(v.counted && v.n === 3, 'same page, back after the gap = a new visit')
  v = noteVisit(m, 's1-9', 'kA', T0 + 3 * H, page2)
  ok(v.counted && v.n === 1 && v.mem.s['s1-3'].kA.n === 3, 'another settlement keeps its own memory, the first untouched')
  ok(parseMemory('nope').v === 1 && Object.keys(parseMemory(null).s).length === 0, 'junk or nothing stored = an empty memory')
  ok(Object.keys(parseMemory(JSON.stringify({ v: 1, s: { a: { k: { n: 'x', last: 1 } } } })).s).length === 0, 'a bad entry is dropped')
}

// ── the name: player-given, filtered, else 'Keeper' ──
ok(spokenName('Wren of the Glade') === 'Wren of the Glade', 'a plain name is spoken')
ok(spokenName("  Ma'ri   Ann ") === "Ma'ri Ann", 'trimmed + spaces folded')
ok(spokenName('Zoë') === 'Zoë', 'letters outside a-z are fine')
ok([null, undefined, '', ' ', 'W'].every(n => spokenName(n) === KEEPER_FALLBACK), 'missing / blank / one letter = Keeper')
ok(['xX_sl4y3r_Xx', 'Wren123', '<b>hi</b>', '@admin', 'http://x.y'].every(n => spokenName(n) === KEEPER_FALLBACK), 'digits, markup, symbols = Keeper')
ok(['Fuck', 'Dick Wren', 'f u c k', 'Wrenfaggot', 'big NIGGER', 'Hitler'].every(n => spokenName(n) === KEEPER_FALLBACK), 'refused words = Keeper')
ok(['Dickens', 'Scunthorpe', 'Cockburn', 'Shitake'.replace('Shit', 'Fennick')].every(n => spokenName(n) !== KEEPER_FALLBACK), 'a name merely holding a short word is kept')
ok(spokenName('A'.repeat(30)).length === 20, 'capped at 20')
ok(fillKeeper('Hi {KEEPER}, {KEEPER}.', '$&Wren') === 'Hi $&Wren, $&Wren.', 'fillKeeper: every slot, a $ in a name stays literal')

// ── which greeting ──
ok(rememberSlot(1, null, T0) === null, 'a first visit: no greeting')
ok(rememberSlot(2, T0 - H, T0) === 'again' && rememberSlot(OFTEN_VISITS - 1, T0 - H, T0) === 'again', '2nd..4th: again')
ok(rememberSlot(OFTEN_VISITS, T0 - H, T0) === 'often', `${OFTEN_VISITS}+: often`)
ok(rememberSlot(OFTEN_VISITS + 3, T0 - LONG_AWAY_MS, T0) === 'longAway' && rememberSlot(2, T0 - LONG_AWAY_MS + 1, T0) === 'again', 'long away wins, just under it does not')
const l2 = rememberLine('s1-3:cress', 2, T0 - H, T0, 'Wren')
ok(!!l2 && l2.includes('Wren') && !l2.includes('{KEEPER}') && (REMEMBER.again as readonly string[]).map(x => fillKeeper(x, 'Wren')).includes(l2), 'the line is from the again pool, name filled')
ok(rememberLine('s1-3:cress', 1, null, T0, 'Wren') === null, 'first visit: null')
ok(rememberLine('s1-3:cress', 3, T0 - H, T0, 'Wren') === rememberLine('s1-3:cress', 3, T0 - H, T0, 'Wren'), 'fixed for a Moglin + visit')

// ── the signed set (12-03c): every slot names the keeper; the verbatim check is signed-lines-m158.test.ts ──
ok(SIGNED === true, 'SIGNED=true: lark batch 12-03c, signed by Alex')
ok(Object.values(REMEMBER).every(p => p.length === 6), 'six lines per pool')
ok(Object.values(REMEMBER).every(p => p.length > 0 && p.every(l => l.includes('{KEEPER}') && !l.includes('—'))), 'every line says {KEEPER}, no em dash')

// ── the key: a GARDEN key (every keeper of the plot, so two keepers are each remembered), never a keeper key ──
ok(GARDEN_KEY_SPECS.some(s => s.base === FOLK_MEMORY_KEY) && !KEEPER_KEY_SPECS.some(s => s.base === FOLK_MEMORY_KEY), 'open.folkMemory.v1 is a garden key')

// ── the hook: the first hello this visit opens with the greeting; Back / repeat / card say the dream alone ──
{ const s: Settlement = { id: 's1-3', name: 's1-3', x: 0, z: 0, biome: 'meadow' }
  const folk = folkOf(s, 1), f = folk[0], noop = () => {}
  const acts: FolkTalkActs = { go: noop, give: noop, recruit: noop, bye: noop }
  const ctx = (greet?: (f: { id: string }) => string | null) => ({ folk, home: folk, trust: freshTrust(), have: () => 0, room: 3, greet })
  _resetHeard()
  const g = (x: { id: string }) => rememberLine(x.id, 2, T0 - H, T0, 'Wren')
  const first = folkTalk(ctx(g), helloFor(f.id), acts)
  ok(first.line.startsWith(g(f)!) && first.line.endsWith(f.dream), `return visit, first hello: greeting + dream ("${first.line}")`)
  ok(folkTalk(ctx(g), helloFor(f.id), acts).line === f.dream, 'the second hello this visit: the dream alone')
  ok(folkTalk(ctx(g), { fid: f.id, screen: 'hello' }, acts).line === f.dream, 'Back to the hello: the dream alone')
  _resetHeard()
  ok(folkTalk(ctx(() => null), helloFor(f.id), acts).line === f.dream, 'first visit (no greeting): the dream, as before')
  ok(folkTalk(ctx(), helloFor(f.id), acts).line === f.dream, 'no memory wired: unchanged')
  const glade = { ...f, id: 'moonwell:hazel', home: 'moonwell' }
  _resetHeard()
  ok(!folkTalk({ ...ctx(g), folk: [glade], home: [glade] }, helloFor(glade.id), acts).line.includes('Wren'), 'the Glade keeps its own signed hello')
}

console.log(`folk-memory: ${pass} pass, ${fail} fail`)
if (fail) process.exit(1)
