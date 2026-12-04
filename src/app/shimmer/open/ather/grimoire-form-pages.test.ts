// Run: npx tsx src/app/shimmer/open/ather/grimoire-form-pages.test.ts
// M203 s3: every form page a keeper can fill (40 second forms + 160 awakened) has a portrait in the art manifest, keyed the
// way the panel builds the key; the branch letters match the stage-3 ledger's branch_defs.
import { existsSync, readFileSync } from 'fs'
import { SPIRIT_ART } from '../../voxel3d/spirit-art'
import { AWAKENED_BRANCHES, AWAKENED_NAMES, SECOND_FORM_NAMES, type Species } from '../../spirits/spirit'
import { ART_BRANCH, formPageArtKey, FORM_PAGE_UI } from './grimoire-form-pages'
import { SPECIES } from './spirit-seeds'
let pass = 0, fail = 0
const ok = (c: unknown, m: string) => { if (c) pass++; else { fail++; console.log('FAIL', m) } }
const ELS = ['mana', 'storm', 'earth', 'water'] as const

const missing: string[] = []
for (const sp of SPECIES) for (const el of ELS) {
  if (!SPIRIT_ART[formPageArtKey(sp as Species, el)]) missing.push(`${sp}:${el}`)
  for (const aw of AWAKENED_BRANCHES) if (!SPIRIT_ART[formPageArtKey(sp as Species, el, aw)]) missing.push(`${sp}:${el}:${aw}`)
}
ok(missing.length === 0, `every second + awakened form page has a portrait (missing ${missing.slice(0, 6).join(' ')})`)
ok(formPageArtKey('fox', 'earth') === 'fox:earth' && formPageArtKey('fox', 'earth', 'champion') === 'fox:earth:alpha', 'the key: species:element[:branch letter]')
ok(new Set(Object.values(ART_BRANCH)).size === 4, 'four branches, four letters')
// the ledger's own branch_defs name which letter is which branch (read, not copied)
const LEDGER = '/root/athernyx/assets/stage3/grimoire-ledger-stage3.json'
if (existsSync(LEDGER)) {
  const defs = JSON.parse(readFileSync(LEDGER, 'utf8'))._meta.branch_defs as Record<string, string>
  ok(AWAKENED_BRANCHES.every(b => defs[ART_BRANCH[b]]?.toLowerCase().startsWith(b)), `the letters match the stage-3 ledger (${JSON.stringify(defs).slice(0, 80)})`)
} else console.log('(ledger not on this box: letter check skipped)')
// the awakened art matches the awakened NAME the page shows: Vulnore's champion (alpha) is Orethar
ok(AWAKENED_NAMES[SECOND_FORM_NAMES.fox.earth.toLowerCase()]?.champion === 'Orethar' && SPIRIT_ART['fox:earth:alpha']?.includes('fox-earth-alpha'), 'Orethar = fox:earth:alpha')
ok(FORM_PAGE_UI.awakenedOf('Earth', 'Vulnore') === 'Awakened Earth form of the Vulnore.', 'the awakened type line')
ok(![FORM_PAGE_UI.description, FORM_PAGE_UI.entry, FORM_PAGE_UI.awakenedOf('a', 'b')].some(t => /[—;]/.test(t)), 'no em dash, no semicolon (house rule)')
console.log(`grimoire-form-pages: ${pass} pass, ${fail} fail`)
if (fail) process.exit(1)
