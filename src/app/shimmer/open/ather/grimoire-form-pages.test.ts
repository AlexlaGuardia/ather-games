// Run: npx tsx src/app/shimmer/open/ather/grimoire-form-pages.test.ts
// M203 s3: every form page a keeper can fill (40 second forms + 160 awakened) has a portrait in the art manifest, keyed the
// way the panel builds the key; the branch letters match the stage-3 ledger's branch_defs.
import { existsSync, readFileSync } from 'fs'
import { SPIRIT_ART } from '../../voxel3d/spirit-art'
import { AWAKENED_BRANCHES, AWAKENED_NAMES, SECOND_FORM_NAMES, type Species } from '../../spirits/spirit'
import { ART_BRANCH, AWAKENED_SEEN, formPageArtKey, FORM_PAGE_UI, FORM_SEEN, formSeenLine } from './grimoire-form-pages'
import { awakenedName } from './spirit-awaken'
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
ok(![FORM_PAGE_UI.description, FORM_PAGE_UI.awakenedOf('a', 'b'), ...Object.values(FORM_SEEN), ...Object.values(AWAKENED_SEEN)].some(t => /[—;]/.test(t)), 'no em dash, no semicolon (house rule)')
// M203 s5: Seen only, so no entry slot exists (lark 12-04c B-G1)
ok(!('entry' in FORM_PAGE_UI), 'no Bonded entry slot on a form page')
// every second form has its Seen line, keyed by its name
const names = SPECIES.flatMap(sp => ELS.map(el => SECOND_FORM_NAMES[sp as Species][el].toLowerCase()))
ok(names.length === 40 && names.every(n => FORM_SEEN[n]) && Object.keys(FORM_SEEN).length === 40, `40 second forms, 40 Seen lines (missing ${names.filter(n => !FORM_SEEN[n]).join(' ')})`)
ok(formSeenLine('Vulnore') === FORM_SEEN.vulnore && formSeenLine('Nobody') === FORM_PAGE_UI.description, 'a second form shows its line; an unwritten one shows the pending line')
// M203 12-04d: an awakened page shows ITS awakened line (#001-040), never the second form's; past #040 = pending
ok(formSeenLine('Vulnara', 'Vulnarok') === AWAKENED_SEEN.vulnarok && formSeenLine('Vulnara', 'Vulnarok') !== FORM_SEEN.vulnara, 'Vulnarok (#001) shows its own awakened line')
ok(formSeenLine('Luminix', 'Lumixok') === FORM_PAGE_UI.description && formSeenLine('Vulnara', null) === FORM_PAGE_UI.description, 'an awakened form past #040 (Lumixok #045) and an unnamed one show the pending line')
// every one of the 40 keys is an awakened name a page can actually carry (spirit-awaken awakenedName, all species x element x branch)
const awNames = new Set(SPECIES.flatMap(sp => ELS.flatMap(el => AWAKENED_BRANCHES.map(b => awakenedName(sp as Species, { element: el }, b)?.toLowerCase()))).filter(Boolean))
ok(Object.keys(AWAKENED_SEEN).length === 40 && Object.keys(AWAKENED_SEEN).every(k => awNames.has(k)), `40 awakened Seen lines, every key a real awakened name (stray ${Object.keys(AWAKENED_SEEN).filter(k => !awNames.has(k)).join(' ')})`)
// the lines are the lark batch word for word (12-04c Part B, UNSIGNED, built on MAIN)
const BATCH = '/root/athernyx/CANON/game/shimmer-lines-batch-2026-12-04c.md'
if (existsSync(BATCH)) {
  const md = readFileSync(BATCH, 'utf8')
  const rows = [...md.matchAll(/^form\.(\w+)\.seen\s+(.+)$/gm)]
  ok(rows.length === 40 && rows.every(r => FORM_SEEN[r[1]] === r[2].trim()), `the 40 Seen lines match the lark batch word for word (${rows.filter(r => FORM_SEEN[r[1]] !== r[2].trim()).map(r => r[1]).join(' ')})`)
  ok(md.includes(`| \`${FORM_PAGE_UI.description}\` |`) && md.includes('`form.description.pending`'), 'the pending line is the batch MAIN')
} else console.log('(lark batch not on this box: word check skipped)')
// the 40 awakened lines are lark 12-04d Part B word for word (UNSIGNED, built on MAIN), #001-040 in ledger order
const BATCH_D = '/root/athernyx/CANON/game/shimmer-lines-batch-2026-12-04d.md'
if (existsSync(BATCH_D)) {
  const rows = [...readFileSync(BATCH_D, 'utf8').matchAll(/^form\.(\w+)\.seen\s+(.+)$/gm)]
  ok(rows.length === 40 && rows.every(r => AWAKENED_SEEN[r[1]] === r[2].trim()), `the 40 awakened Seen lines match lark 12-04d word for word (${rows.filter(r => AWAKENED_SEEN[r[1]] !== r[2].trim()).map(r => r[1]).join(' ')})`)
  ok(rows.length === 40 && Object.keys(AWAKENED_SEEN).join() === rows.map(r => r[1]).join(), 'same 40 keys, same order (#001-040)')
} else console.log('(lark 12-04d batch not on this box: word check skipped)')
console.log(`grimoire-form-pages: ${pass} pass, ${fail} fail`)
if (fail) process.exit(1)
