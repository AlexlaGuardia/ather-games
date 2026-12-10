// Run: npx tsx src/app/shimmer/open/shared/lines-12-06a.test.ts   (M528: lark 12-06a, SIGNED by Alex 2026-12-10, athernyx 5e08f0d, all MAIN)
// Every MAIN cell is read from the canon file and matched against the string the game shows; the old placeholders are gone.
// §1 Options mouse rows · §2 Repeater HUD (PlayStation) · §3 band labels off the player map · §4 the teacher's hand-over count rule
// · §5 the /magi game-over false-call line (the engine's :206 words, shipped M345 s7) · §6 the nameless chord-mate fallback.
import { existsSync, readFileSync } from 'node:fs'
import * as L from './station-open-lines'
import { handOverLine, countedItem, joinAnd, itemDef } from './inventory'
import { SHARD_SALT } from '../ather/infusions'
import { pingLabel } from './party-ping'
import { BAND_LABEL, parseBands } from '../ather/bands'
let pass = 0, fail = 0
const ok = (c: unknown, m: string) => { if (c) pass++; else { fail++; console.log('FAIL', m) } }
const F = '/root/athernyx/CANON/game/shimmer-lines-batch-2026-12-06a.md'
if (!existsSync(F)) { console.log('(lark 12-06a not on this box: skipped)'); process.exit(0) }
const B = readFileSync(F, 'utf8')
ok(/^\*\*SIGNED by Alex 2026-12-10[^\n]*all MAIN/.test(B), '12-06a: signed, all MAIN')
const rowOf = (key: string, nth = 0) => {
  const ls = B.split('\n').filter(x => x.startsWith(`| \`${key}\``))
  if (!ls[nth]) throw new Error(`no row ${key} #${nth}`)
  return ls[nth].split('|').slice(1, -1).map(c => c.trim())
}
const ticks = (c: string) => [...c.matchAll(/`([^`]+)`/g)].map(m => m[1])
const src = (p: string) => readFileSync(new URL(p, import.meta.url), 'utf8')

// ── §1 Options › Controls › Look: the mouse rows (MAIN = col 3), each on its own setting id
const opts = src('../options.tsx')
for (const [key, kind] of [['mouseSens', 'SensRow'], ['mouseSensX', 'SensRow'], ['mouseSensY', 'SensRow'], ['adsMouseSens', 'SensRow'], ['rawMouse', 'Toggle']] as const) {
  const main = ticks(rowOf(key)[3])[0]
  ok(opts.includes(`<${kind} id="${key}" label="${main}"`), `§1 ${key} label "${main}"`)
}
const subMain = ticks(rowOf('rawMouse', 1)[3])[0]
ok(opts.includes(`<Toggle id="rawMouse" label="Raw mouse input" sub="${subMain}"`), `§1 rawMouse sub "${subMain}"`)
ok(!/id="mouseSens(X|Y)?" label="(mouse|horizontal|vertical)"|id="adsMouseSens" label="aim \(ADS\)"|pointer acceleration/.test(opts), '§1 the mouse placeholders are gone')

// ── §2 the Repeater HUD line, PlayStation form (the Xbox / generic row keeps the signed 12-05e line)
const ps = ticks(rowOf('REPEATER_HUD_PAD', 0)[3])[0]
ok(L.REPEATER_HUD_PAD_PS === ps && L.repeaterHudPad('playstation') === ps, `§2 PlayStation "${ps}"`)
ok(L.repeaterHudPad('xbox') === ticks(rowOf('REPEATER_HUD_PAD', 1)[2])[0], '§2 Xbox keeps the signed line')
ok(/repeaterHudPad\(padKindNow\(\)\)/.test(src('../continent/station-course-view.tsx')), '§2 the course HUD picks the line by the pad family')

// ── §3 band labels: the player map draws the six region names from regions.json; the band words are owner-only and never 'The Spine'
const regions = parseBands(JSON.parse(readFileSync(new URL('../../../../../public/open/ather2/regions.json', import.meta.url), 'utf8')))
ok(regions && regions.ids.length === 6, '§3 regions.json carries the six regions')
const bandWords = new Set(Object.values(BAND_LABEL))
ok(regions && regions.ids.every(k => !bandWords.has(regions.names[k])), '§3 no band label is a region name on the player map')
ok(Object.values(BAND_LABEL).join('|') === 'South|Middle|Northwest|Northeast|East', `§3 owner overlay labels = the plain directions (${Object.values(BAND_LABEL).join('|')})`)
ok(!/The Spine/.test(src('../ather/bands.ts').replace(/\/\/.*|\/\*[\s\S]*?\*\//g, '')), "§3 'The Spine' (a mortal place) is nowhere in the bands code")

// ── §4 the teacher's hand-over: 'one' for a single, figure + plural for many, mass names unchanged, joined with and / commas
const ex = B.split('\n').filter(l => /^- `[A-Z][a-z]+ hands you /.test(l)).map(l => ticks(l)[0])
ok(ex.length === 5, `§4 five MAIN examples (${ex.length})`)
const cases: [string, { id: string; n: number }[]][] = [['Hazel', [{ id: 'goldwood_log', n: 1 }]], ['Sax', [{ id: 'blankstone', n: 1 }]], ['Yarrow', [{ id: 'mast', n: 1 }]],
  ['Fennel', [{ id: 'shimmerscale', n: 1 }, { id: SHARD_SALT, n: 1 }]], ['Hazel', [{ id: 'goldwood_log', n: 4 }]]]
cases.forEach(([who, gave], i) => ok(handOverLine(who, gave) === ex[i], `§4 "${handOverLine(who, gave)}" = "${ex[i]}"`))
ok(countedItem({ id: 'shimmerscale', n: 2 }) === '2 Shimmerscale' && countedItem({ id: SHARD_SALT, n: 3 }) === '3 Shard Salt', '§4 mass names stay as they are')
ok(countedItem({ id: 'goldwood_log', n: 3 }) === '3 Goldwood Logs' && itemDef('goldwood_log').plural === 'Goldwood Logs', '§4 Goldwood Log -> Goldwood Logs')
ok(joinAnd(['a', 'b', 'c']) === 'a, b and c' && joinAnd(['a', 'b']) === 'a and b' && joinAnd(['a']) === 'a', '§4 joining: and / commas with and before the last')
ok(/gaveLine = \(who: string, gave: readonly Stack\[\]\) => handOverLine\(who, gave\)/.test(src('../ather/glade-teach-pads-view.tsx')), '§4 the teach pad says it through handOverLine')

// ── §5 /magi game-over: the false-call line in the engine's :206 words (M345 s7), subject-agreeing
const gb = readFileSync(new URL('../../../magii/game-board.tsx', import.meta.url), 'utf8')
ok(gb.includes("`${falseCallerIdx === seat ? 'You call' : `${falseCaller.name} calls`} Magi too soon. −50!`"), '§5 the game-over false call = "You call / <name> calls Magi too soon. −50!"')
ok(B.includes('`You call Magi too soon. −50!`') && B.includes('`Dorik calls Magi too soon. −50!`'), '§5 the canon still reads those words')
ok(!/called on an incomplete hand/.test(gb), '§5 the old game-over words are gone')

// ── §6 the nameless chord mate is 'a keeper' (3 strings); the chord word itself is unchanged
const fb = ticks(rowOf('party-ping.ts:75', 1)[3])[0]
ok(fb === 'A keeper' && pingLabel({ mine: false, name: '', x: 0, z: 0 } as never, null) === fb, `§6 ping plate fallback "${fb}"`)
const pm = src('./party-ping-map.tsx')
ok(pm.includes("`${p.name || 'a keeper'}'s ping`") && ticks(rowOf('party-ping-map.tsx:42', 1)[3])[1] === "a keeper's ping", "§6 pin title fallback \"a keeper's ping\"")
ok(pm.includes("tip={m.name || 'a keeper'}") && ticks(rowOf('party-ping-map.tsx:50')[3])[0] === 'a keeper', '§6 mate dot tip fallback "a keeper"')
ok(!/['`]a mate|'A mate'/.test(pm + src('./party-ping.ts').replace(/\/\/.*|\/\*[\s\S]*?\*\//g, '')), "§6 no 'a mate' left on screen")

console.log(`lines-12-06a: ${pass} pass, ${fail} fail`)
if (fail) process.exit(1)
