// BETA M304 s1: the asset ledger stays honest. Shape (areas, statuses, unique ids) + every DERIVED claim re-checked against disk:
// spirit grimoire icons, awakened lines, Mana'mals (canon world/manamals.md vs public/open/manamals), tree node models.
// ★ Flip-tolerant: Alex flips statuses from the page, so a derived asset that EXISTS may hold any status, but one that is MISSING
//   may never read 'done'. Run: npx tsx src/app/shimmer/open/shared/assets-ledger.test.ts
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { ASSET_AREAS, LEDGER, isArea, isStatus, ledgerCounts, ledgerText, setStatus, type AssetEntry } from './assets-ledger'
import { GALLERY } from '../../dev/editors/spirit-gallery'
import { TREE_KINDS } from '../ather/forestry'
import { NODE_REF } from '../ather/node-trees'
import { MANAMAL_MODELS } from './manamal-models'
import { GEM_KINDS, GEM_NAME, nodeGemBuild } from '../ather/node-gems'

let pass = 0
const fails: string[] = []
const ok = (c: boolean, label: string) => { if (c) pass++; else fails.push(label) }
const ROOT = process.cwd()
const byId = new Map(LEDGER.map(e => [e.id, e]))

// ── SHAPE ──────────────────────────────────────────────────────────────────────────────────────
ok(LEDGER.length >= 50, `BLIND: only ${LEDGER.length} entries`)
ok(byId.size === LEDGER.length, 'ids are unique')
for (const e of LEDGER) {
  ok(typeof e.id === 'string' && /^[a-z0-9-]+$/.test(e.id), `id slug: ${e.id}`)
  ok(isArea(e.area), `${e.id}: valid area (${e.area})`)
  ok(isStatus(e.status), `${e.id}: valid status (${e.status})`)
  ok(typeof e.name === 'string' && e.name.trim().length > 0, `${e.id}: has a name`)
  ok(typeof e.first30 === 'boolean', `${e.id}: first30 is a bool`)
  ok(e.row === null || (/^M\d+$/.test(e.row) && existsSync(join(ROOT, 'board/rows', `${e.row}.md`))), `${e.id}: row ${e.row} is null or a real board row`)
  ok(typeof e.note === 'string', `${e.id}: note is a string`)
  ok(Object.keys(e).sort().join() === 'area,first30,id,name,note,row,status', `${e.id}: exactly the ledger keys`)
}
for (const a of ASSET_AREAS) ok(LEDGER.some(e => e.area === a), `area ${a} has at least one entry`)
ok(!LEDGER.some(e => (e.area as string) === 'audio'), 'audio is NOT duplicated in the ledger (sounds.json is read live)')
ok(readFileSync(join(ROOT, 'src/app/shimmer/open/shared/assets-ledger.json'), 'utf-8') === ledgerText(LEDGER), 'the file is in ledgerText form (a flip + flip-back is byte-identical)')

// ── PURE HELPERS ───────────────────────────────────────────────────────────────────────────────
const sample: AssetEntry[] = [
  { id: 'a', area: 'world', name: 'A', status: 'needed', first30: true, row: null, note: '' },
  { id: 'b', area: 'world', name: 'B', status: 'done', first30: false, row: null, note: '' },
  { id: 'c', area: 'vfx', name: 'C', status: 'review', first30: false, row: null, note: '' },
]
const cs = ledgerCounts(sample), world = cs.find(c => c.area === 'world')!, total = cs[cs.length - 1]
ok(cs.length === ASSET_AREAS.length + 1 && total.area === 'TOTAL', 'counts: one row per area + TOTAL last')
ok(world.needed === 1 && world.done === 1 && world.total === 2, 'counts: world 1 needed 1 done')
ok(total.total === 3 && total.review === 1, 'counts: TOTAL sums')
const flipped = setStatus(sample, 'a', 'done', 'n')
ok(!!flipped && flipped[0].status === 'done' && flipped[0].note === 'n' && sample[0].status === 'needed', 'setStatus: new array, old untouched')
ok(setStatus(sample, 'zz', 'done') === null, 'setStatus: unknown id = null')
ok(setStatus(sample, 'b', 'done')![1].note === '', 'setStatus without a note keeps the note')
ok(ledgerText(setStatus(setStatus(LEDGER, LEDGER[0].id, 'art-locked')!, LEDGER[0].id, LEDGER[0].status)!) === ledgerText(LEDGER), 'flip + flip-back is byte-identical')

// ── DERIVED: spirit icons (how the gallery resolves them, not file-name matching) ──────────────
const missingIcons = GALLERY.filter(r => !existsSync(join(ROOT, 'public', r.icon.split('?')[0])))
ok(GALLERY.length >= 150, `BLIND: gallery has ${GALLERY.length} rows`)
const iconIds = new Set(LEDGER.filter(e => e.id.startsWith('spirit-icon-')).map(e => e.id))
const wantIcons = new Set(missingIcons.map(r => `spirit-icon-${r.name.toLowerCase()}`))
ok([...iconIds].sort().join() === [...wantIcons].sort().join(), `derived icon list matches disk (ledger ${[...iconIds].join(',') || 'none'}; disk misses ${[...wantIcons].join(',') || 'none'})`)
ok(byId.has('spirit-icons') && (missingIcons.length === 0 || byId.get('spirit-icons')!.status !== 'done'), 'spirit-icons summary is not done while an icon is missing')

// ── DERIVED: awakened lines (one entry per second form) ────────────────────────────────────────
const spFiles = new Set(readdirSync(join(ROOT, 'public/open/spirits')))
const aw = GALLERY.filter(r => r.aw), forms = GALLERY.filter(r => r.el && !r.aw)
ok(forms.length === 40, `BLIND: ${forms.length} second forms, canon is 40`)
for (const f of forms) {
  const line = aw.filter(r => r.sp === f.sp && r.el === f.el)
  const built = line.length > 0 && line.every(r => spFiles.has(`${r.aw!.look}.glb`) || spFiles.has(`${r.aw!.look}-rigged.glb`))
  const e = byId.get(`spirit-awakened-${f.name.toLowerCase()}`)
  ok(!!e && e.area === 'spirits', `awakened line ${f.name} has an entry`)
  if (e && !built) ok(e.status !== 'done', `awakened line ${f.name} is unmodelled but reads done`)
  // M304 s2: the other direction, so the ledger cannot lag the glbs again (11-29 seed -> 11-30: five lines shipped, all still 'needed')
  if (e && built) ok(e.status !== 'needed', `awakened line ${f.name} is modelled on disk but reads needed`)
}

// ── DERIVED: Mana'mals, canon vs disk ──────────────────────────────────────────────────────────
const canon = readFileSync('/root/athernyx/CANON/world/manamals.md', 'utf-8').split('\n')
const startAt = canon.findIndex(l => l.startsWith('## Common')), legAt = canon.findIndex(l => l.startsWith('## Legendary'))
ok(startAt > 0 && legAt > startAt, 'BLIND: canon manamals.md headings moved')
const names = new Set<string>()
for (let i = startAt; i < legAt; i++) { const m = canon[i].match(/^\| \*\*(.+?)\*\* \|/); if (m) names.add(m[1]) }
for (let i = legAt + 1; i < canon.length && !canon[i].startsWith('## '); i++) { const m = canon[i].match(/^### (\S+) — /); if (m) names.add(m[1]) }
ok(names.size >= 25, `BLIND: only ${names.size} canon Mana'mal names parsed`)
const mmFiles = new Set(readdirSync(join(ROOT, 'public/open/manamals')))
const slug = (n: string) => n.toLowerCase().replace(/^the /, '').replace(/\s+/g, '-')
for (const n of names) {
  const s = slug(n), built = mmFiles.has(`${s}-rigged.glb`) || mmFiles.has(`${s}.glb`), e = byId.get(`manamal-${s}`)
  ok(!!e && e.area === 'manamals', `canon Mana'mal ${n} has an entry`)
  if (e && !built) ok(e.status !== 'done', `${n} has no model but reads done`)
}
for (const id of Object.keys(MANAMAL_MODELS)) ok(byId.has(`manamal-${id}`), `modelled Mana'mal ${id} has an entry`)

// ── DERIVED: tree node models ──────────────────────────────────────────────────────────────────
for (const k of TREE_KINDS) {
  const e = byId.get(`tree-${k}`)
  ok(!!e && e.area === 'world', `tree ${k} has an entry`)
  if (e && !(k in NODE_REF)) ok(e.status !== 'done', `tree ${k} has no node model but reads done`)
  if (e && k in NODE_REF) ok(e.status !== 'needed' && e.status !== 'placeholder', `tree ${k} has a node model but reads ${e.status}`)
}

// ── DERIVED: gem node models (M304 s2: node-gems.ts builds one mesh per gem kind) ───────────────────
ok(GEM_KINDS.length === 4, `BLIND: ${GEM_KINDS.length} gem kinds`)
for (const g of GEM_KINDS) {
  const e = byId.get(`gem-node-${GEM_NAME[g].toLowerCase()}`), built = nodeGemBuild(g).getAttribute('position').count > 0
  ok(!!e && e.area === 'world', `gem node ${GEM_NAME[g]} has an entry`)
  if (e && built) ok(e.status !== 'needed' && e.status !== 'placeholder', `gem node ${GEM_NAME[g]} is modelled but reads ${e.status}`)
  if (e && !built) ok(e.status !== 'done', `gem node ${GEM_NAME[g]} has no model but reads done`)
}
ok(byId.get('tree-starwillow')?.status !== 'needed' && byId.get('tree-dawnwood')?.status !== 'needed', 'Starwillow + Dawnwood models are live, not gaps')

// ── WIRING ─────────────────────────────────────────────────────────────────────────────────────
const src = (p: string) => readFileSync(join(ROOT, p), 'utf-8')
ok(/^data\s+src\/app\/shimmer\/save-asset-status\/route\.ts\s+src\/app\/shimmer\/open\/shared\/assets-ledger\.json\s*$/m.test(src('tools/dev-written.txt')), 'the JSON is listed in tools/dev-written.txt')
ok(src('src/app/shimmer/dev/templates/dev-pages.ts').includes("path: '/shimmer/dev/assets'"), 'the page is on the dev index')
ok(src('src/app/shimmer/save-asset-status/route.ts').includes("cookies.get('ather_owner')"), 'the route checks the owner cookie itself')

console.log(`${pass} pass, ${fails.length} fail`)
for (const f of fails) console.log('FAIL', f)
process.exit(fails.length ? 1 : 0)
