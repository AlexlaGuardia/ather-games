// SIGNED LINES, WORD FOR WORD: athernyx CANON/game/shimmer-lines-batch-2026-11-30a.md (Alex 11-30, all MAIN; athernyx 6a0424f).
// Reads the batch and diffs every MAIN line (items 1, 2, 3, 5, the T1-T8 sweep, her bag-full fix) against the build, then checks
// the views speak them and no TODO @lark is left. 4a/4b are pinned in cooking.test.ts. The ALTs must not ship.
// Needs /root/athernyx; elsewhere it says SKIP.   npx tsx src/app/shimmer/open/ather/lines-batch-30a.test.ts
import { existsSync, readFileSync } from 'node:fs'
import * as L from './lines-30a'
import { OPEN_ITEMS } from '../shared/inventory'
import { INFUSION, SHARD_SALT } from './infusions'
import { SEED_BLURB } from './seed-items'
import { ITEMS } from '../../sprites/items'

const BATCH = '/root/athernyx/CANON/game/shimmer-lines-batch-2026-11-30a.md'
if (!existsSync(BATCH)) { console.log('SKIP: athernyx canon not on this machine'); process.exit(0) }
let fails = 0, n = 0
const ok = (c: boolean, m: string) => { n++; if (!c) { fails++; console.log(`✗ ${m}`) } }
const doc = readFileSync(BATCH, 'utf8')
ok(/\*\*SIGNED by Alex 2026-11-30 \(all MAIN drafts/.test(doc), 'batch 11-30a is SIGNED (all MAIN)')

/** the `- **MAIN:** \`...\`` line under heading `## h` */
const main = (h: string) => new RegExp(`## ${h}[\\s\\S]*?\\*\\*MAIN:\\*\\* \`([^\`]+)\``).exec(doc)?.[1] ?? '<missing>'
const alt = (h: string) => new RegExp(`## ${h}[\\s\\S]*?\\*\\*ALT:\\*\\* \`([^\`]+)\``).exec(doc)?.[1] ?? '<missing>'
/** the sweep table: T# -> the LAST bold segment of the MAIN cell, backticks stripped */
const sweep = new Map<string, string>()
for (const l of doc.slice(doc.indexOf('## 6.'), doc.indexOf('## Gaps')).split('\n')) {
  const c = l.split('|').slice(1, -1).map(x => x.trim())
  if (c.length !== 5 || !/^T\d/.test(c[0])) continue
  const bold = [...c[3].matchAll(/\*\*([^*]+)\*\*/g)].map(m => m[1].replace(/`/g, ''))
  sweep.set(c[0], bold.at(-1) ?? '')
}
ok(['T1', 'T2', 'T3', 'T3b', 'T4', 'T5', 'T6', 'T7', 'T8'].every(k => sweep.has(k)), `sweep table rows (${[...sweep.keys()].join(' ')})`)
const eq = (game: string, canon: string | undefined, what: string) => ok(game === canon, `${what}: game "${game}" vs canon "${canon}"`)

// ── items 1-3: the bag lines ──
eq(L.FULI_POWDER_BLURB, main('1\\.'), '1 Fuli Powder')
eq(OPEN_ITEMS[INFUSION.mana.id]?.blurb, L.FULI_POWDER_BLURB, '1 open-world fuli_powder bag card')
eq(ITEMS.find(i => i.id === 'mana_infusion')?.description ?? '', L.FULI_POWDER_BLURB, '1 legacy mana_infusion (sprites/items.ts, G2)')
ok(!ITEMS.some(i => /Feeds a spirit|Deep purple, lit/.test(i.description ?? '')), '1 the purple / feeds-a-spirit placeholder is gone')
eq(L.SHARD_SALT_BLURB, main('2\\.'), '2 Shard Salt')
eq(OPEN_ITEMS[SHARD_SALT]?.blurb, L.SHARD_SALT_BLURB, '2 the bag card')
// item 3 superseded 12-02 by lark's MAIN line (athernyx 813f381, unsigned): pinned to shimmer-lines-batch-2026-12-02c.md, not 11-30a §3
const B02C = '/root/athernyx/CANON/game/shimmer-lines-batch-2026-12-02c.md'
eq(L.SHELFSMOKE_GLAZE_BLURB, /\*\*MAIN:\*\* `([^`]+)`/.exec(existsSync(B02C) ? readFileSync(B02C, 'utf8') : '')?.[1], '3 Shelfsmoke Glaze (12-02c MAIN)')
eq(ITEMS.find(i => i.id === 'potent_earth_infusion')?.description ?? '', L.SHELFSMOKE_GLAZE_BLURB, '3 potent_earth_infusion bag item')
ok(!/Golden Glaze/.test(L.SHELFSMOKE_GLAZE_BLURB), '3 never "Golden Glaze, stronger"')

// ── 5: Options > Quality ──
// M310 12-01: High no longer adds grass, so the 11-30a sub-line went false. Item 5's sub-line now diffs against lark's
// batch 12-01a item 1 MAIN (SIGNED Alex 12-01, athernyx 9263724). 11-30a stays as history.
const BATCH_1201 = '/root/athernyx/CANON/game/shimmer-lines-batch-2026-12-01a.md'
const doc1201 = existsSync(BATCH_1201) ? readFileSync(BATCH_1201, 'utf8') : ''
const sub = /## 1\. M310[\s\S]*?\*\*MAIN:\*\* `([^`]+)`/.exec(doc1201)?.[1]
const subEmpty = /Empty slot reads: `([^`]+)`/.exec(doc1201)?.[1]
eq(L.qualitySubLine('${tier}'), sub, '5 Quality sub-line (12-01a)')
eq(L.qualitySubLine(null), subEmpty, '5 reads right with the slot empty (12-01a)')
ok(!/grass/i.test(L.qualitySubLine('High')), '5 the sub-line never claims grass (M310: High = no grass)')
const opts = readFileSync(new URL('../options.tsx', import.meta.url), 'utf8')
ok(/qualitySubLine\(s\.quality === 'auto' \? QUALITY_LABEL\[tier\] : null\)/.test(opts) && /auto: 'Auto', low: 'Low', high: 'High'/.test(opts) && />Quality</.test(opts), '5 options.tsx renders it, labels Quality/Auto/Low/High kept')
ok(!/High draws more trees/.test(opts), '5 the old sub-line is gone')

// ── T1-T8 ──
eq(L.SIGIL_BLANK_BLURB, sweep.get('T1'), 'T1 sigil'); eq(OPEN_ITEMS.sigil_blank?.blurb, L.SIGIL_BLANK_BLURB, 'T1 bag card')
eq(L.TEND_REFUSED, sweep.get('T2'), 'T2 tend refused')
eq(L.bloomedToast('${name}'), sweep.get('T3'), 'T3 bloom toast')
ok(L.bloomedToast('Ember') === 'A new Ember has bloomed.', 'T3 a vowel name reads right')
eq(L.TENDED, sweep.get('T3b'), 'T3b tended')
eq(L.tendAgainIn('${t}'), sweep.get('T4'), 'T4 last growing line')
eq(L.forageBagFull('${fruit}'), sweep.get('T5'), 'T5 forage bag full')
eq(L.ANEMONYX_GIFT, sweep.get('T7'), 'T7 her moment')
eq(L.SEED_BLURB_LINE, sweep.get('T8'), 'T8 seed blurb'); eq(SEED_BLURB, L.SEED_BLURB_LINE, 'T8 SEED_BLURB')
ok(!/spirit planter|the Bloom/.test(SEED_BLURB) && /Spirit Bed/.test(SEED_BLURB), 'T8 Spirit Bed, the Anemonyx (Magii #20514)')
eq(L.ANEMONYX_BAG_FULL, /→ \*\*`([^`]+)`\*\*/.exec(doc.slice(doc.indexOf('Adjacent, unmarked')))?.[1], 'her bag-full fix')
// the ALTs never ship
for (const [h, v] of [['1\\.', L.FULI_POWDER_BLURB], ['2\\.', L.SHARD_SALT_BLURB], ['3\\.', L.SHELFSMOKE_GLAZE_BLURB]] as const) ok(alt(h) !== '<missing>' && v !== alt(h), `${h} ALT not shipped`)

// ── the views speak them; no TODO @lark left anywhere in the build ──
const rd = (f: string) => readFileSync(new URL(f, import.meta.url), 'utf8')
const panels = rd('./spirit-panels.tsx'), forage = rd('./forage-view.tsx'), anem = rd('./anemonyx-view.tsx')
ok(/hudSay\(TEND_REFUSED/.test(panels) && /bloomedToast\(nameOf\(s\[0\]\)\) : TENDED/.test(panels), 'spirit-panels: tend speaks T2/T3/T3b')
ok((panels.match(/bloomedToast\(nameOf/g) ?? []).length === 3 && !/`A \$\{nameOf/.test(panels), 'spirit-panels: the open-panel bloom + doHasten share the bloom toast')
ok(/tendAgainIn\(realIn\(nextTend\)\)/.test(panels) && !/Next tend in about/.test(panels), 'spirit-panels: T4 last line')
ok(/Blooms \{growing\.v === 2/.test(panels) && /Day \{Math\.min/.test(panels) && /lab\}>Growing</.test(panels), 'spirit-panels: T4 first three kept as built')
ok(/forageBagFull\(FORAGE_NAME\[s\.kind\]\)/.test(forage) && /`E · pick \$\{FORAGE_NAME\[s\.kind\]\}`/.test(forage), 'forage-view: T5 + T6 kept')
ok(/hudSay\(ANEMONYX_GIFT/.test(anem) && /hudSay\(ANEMONYX_BAG_FULL/.test(anem), 'anemonyx-view: T7 + bag-full')
const lit = [panels, forage, anem, rd('./seed-items.ts'), rd('../shared/inventory.ts'), opts].filter(s => /TODO @lark/.test(s)).length
ok(lit === 0, `no TODO @lark left in the wired files (${lit})`)

console.log(fails ? `lines-batch-30a: ${n - fails}/${n}, ${fails} FAIL` : `lines-batch-30a: ${n}/${n}`)
process.exit(fails ? 1 : 0)
