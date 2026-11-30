// SIGNED LINES, WORD FOR WORD: athernyx CANON/game/shimmer-lines-batch-2026-11-30b.md (Alex 11-30, all MAIN).
// Diffs every changed MAIN (Z4, Z7, item 2 blurb, P3, P4, P9, P10) against the canon file, checks the build speaks them,
// and that the ALTs do not ship. Needs /root/athernyx; elsewhere it says SKIP.   npx tsx src/app/shimmer/open/ather/lines-batch-30b.test.ts
import { existsSync, readFileSync } from 'node:fs'
import * as L from './lines-30b'
import { GRILLED } from './cooking'

const BATCH = '/root/athernyx/CANON/game/shimmer-lines-batch-2026-11-30b.md'
if (!existsSync(BATCH)) { console.log('SKIP: athernyx canon not on this machine'); process.exit(0) }
let fails = 0, n = 0
const ok = (c: boolean, m: string) => { n++; if (!c) { fails++; console.log(`✗ ${m}`) } }
const eq = (game: string | undefined, canon: string | undefined, what: string) => ok(!!canon && game === canon, `${what}: game "${game}" vs canon "${canon}"`)
const FEED = 'Feed it to a garden spirit, in her panel.'   // cooking.ts FEED (not exported)
const doc = readFileSync(BATCH, 'utf8')

/** table row `| id | ... |` -> [MAIN, ALT] cells with the bold + backticks stripped */
const row = (id: string) => {
  const l = doc.split('\n').find(x => x.startsWith(`| ${id} |`)); if (!l) return ['<missing>', '<missing>']
  const c = l.split('|').slice(1, -1).map(x => x.trim())
  const strip = (s: string) => s.replace(/^\*\*|\*\*$/g, '').replace(/`/g, '')
  return [strip(c[c.length - 2]), strip(c[c.length - 1])]
}
const item2 = (k: string) => new RegExp(`- \\*\\*${k}:\\*\\* \`([^\`]+)\``).exec(doc)?.[1]

eq(L.ZB_ROOFS_TAB, row('Z4')[0], 'Z4 tab')
eq(L.ZB_ANCHOR_HINT.trim(), row('Z7')[0], 'Z7 hint tail')
eq(L.GRILLED_NIGHTBEAD_BLURB, item2('Blurb MAIN')?.replace(/ \(\+ FEED\)$/, ''), 'item 2 blurb')
eq(L.TOOL_CHIP_TITLE, row('P3')[0], 'P3 tooltip')
eq(L.ERASE_IDLE_HINT, row('P4')[0], 'P4 erase hint')
eq(L.roomDownBanked('${name}'), row('P9')[0], 'P9 overflow toast')
eq(L.roomRefused('${name}'), row('P10')[0], 'P10 room refused')
ok(!/;/.test(L.roomDownBanked('X')), 'P9 has no semicolon')
// the ALTs never ship
for (const [what, v, id] of [['Z4', L.ZB_ROOFS_TAB, 'Z4'], ['P3', L.TOOL_CHIP_TITLE, 'P3'], ['P4', L.ERASE_IDLE_HINT, 'P4'], ['P10', L.roomRefused('${name}'), 'P10']] as const) ok(row(id)[1] !== v, `${what} ALT not shipped`)
ok(item2('Blurb ALT') !== L.GRILLED_NIGHTBEAD_BLURB, 'item 2 ALT not shipped')

// the dish: its own blurb + FEED, +3 bond kept (bond 4 + MOONBERRY_BOND), name kept
const d = GRILLED.grilled_rinn_dewdrop
// M112 dist-nightbead (Nightbead = Mana, Magii #20554): the dish steeps a Mana slot, so it ships G1's prepared variant (MOVED assert:
// it was MAIN + FEED while the dish was Water only). MAIN stays pinned above; the variant is pinned to G1's backticked line here.
const g1 = /Mana slot, the blurb becomes: `([^`]+)`/.exec(doc)?.[1]
eq(L.GRILLED_NIGHTBEAD_MANA_BLURB, g1, 'G1 Mana variant')
eq(d.blurb, `${L.GRILLED_NIGHTBEAD_MANA_BLURB} ${FEED}`, 'dish blurb = G1 Mana variant + FEED')
ok(d.steep.includes('mana'), 'the dish carries Mana (so the variant is true)')
eq(d.name, 'Grilled Rinn with Nightbead', 'dish name kept')
ok(d.bond === GRILLED.grilled_rinn_sunfruit.bond, 'dish bond unchanged (fruit +bond)')
ok(GRILLED.grilled_rinn_sunfruit.blurb.startsWith('Grilled Rinn with Aqual Sauce and Sunfruit.'), 'siblings keep the template')

// the build speaks them
const rd = (f: string) => readFileSync(new URL(f, import.meta.url), 'utf8')
const ws = rd('./workshop.tsx'), zb = rd('../../dev/editors/ZoneBuilder.tsx')
ok(/title=\{TOOL_CHIP_TITLE\}/.test(ws) && /: ERASE_IDLE_HINT/.test(ws) && /hudSay\(roomRefused\(name\)/.test(ws) && /roomDownBanked\(name\)/.test(ws), 'workshop speaks P3/P4/P9/P10')
ok(!/Click to put it down|lights up red · click takes it away · drag along walls for a run'|what did not fit is in the bank\.`/.test(ws), 'workshop: the old strings are gone')
ok(/roofs: ZB_ROOFS_TAB/.test(zb) && /ZB_ANCHOR_HINT/.test(zb) && !/Roofs \+ upper/.test(zb), 'ZoneBuilder speaks Z4/Z7')

console.log(fails ? `lines-batch-30b: ${n - fails}/${n}, ${fails} FAIL` : `lines-batch-30b: ${n}/${n}`)
process.exit(fails ? 1 : 0)
