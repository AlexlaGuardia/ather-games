// M544 s2: every word in lines.ts is the SIGNED MAIN of lark 12-11b / 12-11d, verbatim.
// Run: npx tsx src/app/voranyx/lib/lines.test.ts
import { readFileSync } from 'node:fs'
import { LINES, junctionFxKey, countdownLine, shedsLine, levelLine, skinRegrowLine, titleCase } from './lines'
import { PAIRS, PAIR_KEY } from './wheel'
import { CAUSE_KEY } from './lives'

let pass = 0, fail = 0
const ok = (name: string, c: boolean) => { if (c) pass++; else { fail++; console.log('FAIL', name) } }

const DIR = '/root/athernyx/CANON/game/'
const files = ['shimmer-lines-batch-2026-12-11b.md', 'shimmer-lines-batch-2026-12-11d.md', 'shimmer-lines-batch-2026-12-11e.md', 'shimmer-lines-batch-2026-12-11f.md',
  'shimmer-lines-batch-2026-12-11h.md', 'shimmer-lines-batch-2026-12-11i.md', 'shimmer-lines-batch-2026-12-11k.md',
  'shimmer-lines-batch-2026-12-11m.md']
// key -> MAIN cell, from the `| key | Trigger | Placeholder | MAIN | ALT |` tables; the later batch wins
const main = new Map<string, string>()
for (const f of files) {
  const md = readFileSync(DIR + f, 'utf8')
  ok(`${f} is SIGNED ALL MAIN`, /^\*\*SIGNED by Alex 2026-12-11[^\n]*ALL MAIN/m.test(md)) // 12-11h puts its title line first
  for (const row of md.split('\n')) {
    const cells = row.split('|').map((c) => c.trim())
    const key = /^`(voranyx\.[a-z0-9.]+)`(?: \(NEW KEY\))?$/.exec(cells[1] ?? '') // 12-11e marks a new key `(NEW KEY)`
    if (!key || cells.length < 6) continue
    // MAIN is column 4 of `| key | Trigger | Placeholder | MAIN | ALT |`, column 3 of 12-11f C `| key | Node | MAIN | ALT |`
    const m = /^`([^`]+)`/.exec(cells[cells.length === 7 ? 4 : 3]) // the MAIN cell's first code span (drops "(keep)" / "(signed, keep)")
    if (m) main.set(key[1], m[1])
  }
  // 12-11h zoom row: one row, two keys: `| `voranyx.zoom.in` / `.out` | .. | `zoom in` / `zoom out` | .. |`
  const z = /^\| `(voranyx\.zoom)\.in` \/ `\.out` \|[^|]*\|[^|]*\| `([^`]+)` \/ `([^`]+)` \|/m.exec(md)
  if (z) { main.set(`${z[1]}.in`, z[2]); main.set(`${z[1]}.out`, z[3]) }
}
ok(`all eight batches parsed (13 + 29 + 13 + 26 + 4 + 8 + 6 rows seen: ${main.size})`, main.size >= 95)
// M544 s3c: every 12-11e row is wired (the s3b placeholders are gone, lines-pending.ts deleted)
const e = readFileSync(DIR + files[2], 'utf8').split('\n').map((r) => /^\| `(voranyx\.[a-z0-9.]+)`/.exec(r)?.[1]).filter(Boolean) as string[]
ok(`12-11e: 13 rows, every one wired (${e.length})`, e.length === 13 && e.every((k) => k in LINES))

// M544 s4b: every 12-11f row is wired (the s4 WHEEL_UI placeholders are gone)
const f11 = readFileSync(DIR + files[3], 'utf8').split('\n').map((r) => /^\| `(voranyx\.[a-z0-9.]+)`/.exec(r)?.[1]).filter(Boolean) as string[]
ok(`12-11f: 26 rows, every one wired (${f11.length})`, f11.length === 26 && f11.every((k) => k in LINES))
ok('12-11f C read from the MAIN column, not ALT', main.get('voranyx.fx.coil') === 'tightens your turn, never past a hatchling\'s')
// M544 s4f: every 12-11h + 12-11i key is wired (HOME_LARK placeholders gone; the wheel level line, legend row, zoom names)
const H_I = ['voranyx.wheel.level', 'voranyx.legend.legacy', 'voranyx.zoom.in', 'voranyx.zoom.out', 'voranyx.home.caverns', 'voranyx.home.memorial',
  'voranyx.home.nest', 'voranyx.home.settings', 'voranyx.home.el.mana', 'voranyx.home.el.storm', 'voranyx.home.el.earth', 'voranyx.home.el.water']
ok('12-11h/i: 12 keys read from canon, every one wired', H_I.every((k) => main.has(k) && k in LINES))
ok('12-11h level line MAIN (not the ALT `L1 / 3 → L2`)', main.get('voranyx.wheel.level') === 'level 1 of 3')
ok('level line format: partial + full, no arrow', levelLine(1, 3) === 'level 1 of 3' && levelLine(3, 3) === 'level 3 of 3' && levelLine(0, 1) === 'level 0 of 1' && !levelLine(2, 3).includes('→'))
ok('titleCase capitalises a chip word for a title', titleCase(LINES['voranyx.home.memorial']) === 'Memorial' && titleCase(LINES['voranyx.home.nest']) === 'Nest')
for (const [k, v] of Object.entries(LINES)) ok(`${k} = signed MAIN "${main.get(k)}"`, main.get(k) === v)
// retired: the arena edge is a sleeping giant now (Alex amendment 12-11, 12-11d E)
ok('`the void` is retired and not wired', !('voranyx.card.cause.void' in LINES) && !Object.values(LINES).includes('the void' as never))
ok('every pair chip key is a signed line, wheel order', PAIRS.every((p) => (LINES as Record<string, string>)[PAIR_KEY[p]] === p))
ok('every cause key is a signed line', Object.values(CAUSE_KEY).every((k) => k in LINES))
ok('sheds line format', shedsLine(0) === 'sheds 0 / 5' && shedsLine(5) === 'sheds 5 / 5')
ok('countdown line format', countdownLine(42) === 'return 42 s' && countdownLine(7) === 'return 7 s' && countdownLine(60) === 'return 60 s')
// M557: every 12-11k row is wired (6 rows) + the regrow chip format
const k11 = readFileSync(DIR + files[6], 'utf8').split('\n').map((r) => /^\| `(voranyx\.[a-z0-9.]+)`/.exec(r)?.[1]).filter(Boolean) as string[]
ok(`12-11k: 6 rows, every one wired (${k11.length})`, k11.length === 6 && k11.every((k) => k in LINES))
ok('12-11k read from MAIN, not ALT', main.get('voranyx.hud.skin.ready') === 'spare skin' && main.get('voranyx.hud.skin.torn') === 'skin torn')
ok('skin regrow line format', skinRegrowLine(24) === 'skin 24 s' && skinRegrowLine(30) === 'skin 30 s' && skinRegrowLine(1) === 'skin 1 s')
// M559 s3: lark 12-11m (2 rows) wired, picked by radiant state
const m11 = readFileSync(DIR + 'shimmer-lines-batch-2026-12-11m.md', 'utf8').split('\n').map((r) => /^\| `(voranyx\.[a-z0-9.]+)`/.exec(r)?.[1]).filter(Boolean) as string[]
ok(`12-11m: 2 rows, every one wired (${m11.length})`, m11.length === 2 && m11.every((k) => k in LINES))
ok('12-11m read from MAIN (not the Signed column, not ALT)', main.get('voranyx.fx.junction.inner.radiant') === 'a second color on crest and fins, at once'
  && main.get('voranyx.fx.junction.outer.radiant') === 'the second color grows bolder, at once')
ok('before radiant a junction keeps the signed `at your next shed` lines', LINES[junctionFxKey(false, false)].endsWith('at your next shed') && LINES[junctionFxKey(true, false)] === 'the second color grows bolder, at your next shed')
ok('past radiant a junction reads `at once`, inner and outer apart', junctionFxKey(false, true) === 'voranyx.fx.junction.inner.radiant' && junctionFxKey(true, true) === 'voranyx.fx.junction.outer.radiant')
ok('no em dash in any wired word', Object.values(LINES).every((v) => !v.includes('—')))

console.log(`\nVORANYX signed lines: ${pass} passed, ${fail} failed`)
process.exit(fail ? 1 : 0)
