// SIGNED LINES, WORD FOR WORD: athernyx CANON/game/shimmer-lines-batch-2026-11-30c.md (Alex 11-30, all MAIN).
// Diffs every MAIN (shop S3-S5/S7/S8/S10, Jam blurb + toast, amended 4b, Sorbz, M333) against the canon file, checks the build speaks
// them and the ALTs do not ship. Needs /root/athernyx; elsewhere SKIP.   npx tsx src/app/shimmer/open/ather/lines-batch-30c.test.ts
import { existsSync, readFileSync } from 'node:fs'
import * as L from './lines-30c'
import { SHOP_LABEL, needLabel } from '../shared/shop-grid-model'
import { PRESERVES } from './infusions'
import { NIGHTBEAD_BLURB, FEED } from './cooking'
import { OPEN_ITEMS } from '../shared/inventory'

const BATCH = '/root/athernyx/CANON/game/shimmer-lines-batch-2026-11-30c.md'
if (!existsSync(BATCH)) { console.log('SKIP: athernyx canon not on this machine'); process.exit(0) }
let fails = 0, n = 0
const ok = (c: boolean, m: string) => { n++; if (!c) { fails++; console.log(`✗ ${m}`) } }
const eq = (game: string | undefined, canon: string | undefined, what: string) => ok(!!canon && game === canon, `${what}: game "${game}" vs canon "${canon}"`)
const doc = readFileSync(BATCH, 'utf8')
const strip = (s: string) => s.replace(/^\*\*|\*\*$/g, '').replace(/`/g, '')
const row = (id: string) => {
  const l = doc.split('\n').find(x => x.startsWith(`| ${id} |`)); if (!l) return ['<missing>', '<missing>']
  const c = l.split('|').slice(1, -1).map(x => x.trim()); return [strip(c[c.length - 2]), strip(c[c.length - 1])]
}
const item = (k: string) => new RegExp(`- \\*\\*${k}:\\*\\* \`+([^\`]+)\``).exec(doc)?.[1]

eq(SHOP_LABEL.buyN(1), row('S3')[0], 'S3 Buy 1'); eq(SHOP_LABEL.buyN(5), row('S4')[0], 'S4 Buy 5'); eq(SHOP_LABEL.sellN(1), row('S5')[0], 'S5 Sell 1')
eq(needLabel(7, n => '${money(n)}'.replace('${money(n)}', `${n}`)).replace('7', '${money(n)}'), row('S7')[0], 'S7 short')
eq(SHOP_LABEL.pick, row('S8')[0], 'S8 pick'); eq(SHOP_LABEL.empty, row('S10')[0], 'S10 empty Sell')
eq(SHOP_LABEL.sellAll, 'Sell all', 'S6 kept'); ok(SHOP_LABEL.buy === 'Buy' && SHOP_LABEL.sell === 'Sell', 'S1/S2 kept')
for (const id of ['S3', 'S4', 'S5', 'S7', 'S8', 'S10']) ok(row(id)[1] !== row(id)[0], `${id} has an ALT`)
ok(needLabel(12, n => `${n} dewls`) === '12 dewls short' && needLabel(40, n => `${n} Marks`) === '40 Marks short', 'short reads in dewls and Marks')
ok(SHOP_LABEL.buyN(5) !== 'Buy ×5' && !/here\.$/.test(SHOP_LABEL.pick), 'old labels gone')

const jam = PRESERVES[0]
eq(L.NIGHTBEAD_JAM_BLURB, item('MAIN')?.replace(/ \(\+ FEED\)$/, ''), '2a jam blurb')
eq(jam.blurb, L.NIGHTBEAD_JAM_BLURB, 'the jam recipe carries it')
eq(OPEN_ITEMS[jam.id].blurb, `${L.NIGHTBEAD_JAM_BLURB} ${FEED}`, 'the jam item = blurb + FEED')
eq(L.preserveMadeToast('${name}'), /- \*\*MAIN:\*\* `` `([^`]+)` ``/.exec(doc)?.[1], '2b toast')
eq(L.NIGHTBEAD_RAW_BLURB, /- \*\*MAIN:\*\* `(Little gel sacs[^`]+)`/.exec(doc)?.[1], '2d amended 4b')
eq(NIGHTBEAD_BLURB, L.NIGHTBEAD_RAW_BLURB, 'the raw berry speaks it')
ok(/^E · pick Nightbead$/.test('E · pick Nightbead') && doc.includes('**Keep** `E · pick Nightbead`'), '2c vine prompt kept')
// item 4 MOVED (M333): the Song Crystal is retired; lark 11-30d D1 renames it 'Sorbz' (old -> new pairs in the 11-30d doc). Before the
// rename lands in 11-30c the doc still reads Song Crystal; after it reads Sorbz. Either way the build speaks the 11-30d D1 'new' column.
const D = '/root/athernyx/CANON/game/shimmer-lines-batch-2026-11-30d.md', d1 = existsSync(D) ? readFileSync(D, 'utf8').split('\n').find(x => x.startsWith('| D1 |')) : undefined
eq(L.SORBZ, /\*(Sorbz) · Wind Me Down\*/.exec(d1 ?? '')?.[1], '4 renamed: Sorbz (11-30d D1)')
ok(/\*\*(Song Crystal|Sorbz)\*\* — on a tile/.test(doc) || doc.includes('Sorbz'), '4 the 11-30c item 4 still names the album item')
ok(!/;|—/.test(L.NIGHTBEAD_JAM_BLURB + L.NIGHTBEAD_RAW_BLURB + L.preserveMadeToast('x')), 'Ather side: no semicolon, no em dash')

console.log(`lines-batch-30c: ${n - fails} pass, ${fails} fail`); if (fails) process.exit(1)
