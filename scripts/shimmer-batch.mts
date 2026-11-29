// M294: batch-fill shimmers.json from Alex's hand-set pattern (11-29). Idempotent: only ADDS missing keys (done:false, auto:true); never touches existing ones
// (except the one arcvex ACE-black fix, applied once while that entry still has the old body). manamal:* left alone.
// Run: npx tsx scripts/shimmer-batch.mts
import { readFileSync, writeFileSync, renameSync } from 'node:fs'
import { GALLERY } from '../src/app/shimmer/dev/editors/spirit-gallery'
import { sizeSlot } from '../src/app/shimmer/dev/editors/gallery-size'
import { AWAKENED_FORMS, formLook } from '../src/app/shimmer/open/ather/spirit-models'
import { AWAKENED_NAMES, SECOND_FORM_NAMES, AWAKENED_BRANCHES, type AwakenedBranch, type Species } from '../src/app/shimmer/spirits/spirit'

const FILE = 'src/app/shimmer/open/shared/shimmers.json'
const BASE = { mode: 'replace', body: '#fcfdfd', amt: 0.85, shift: 0.5, glow: '#fdcf3d', glowI: 3 }
const FORM = { mode: 'shift', body: '#ffffff', amt: 0.12, shift: 0.21, glow: '#fdcf52', glowI: 3.05 }
const AW = { mode: 'replace', amt: 1, shift: 0.5, glow: '#fcce4d', glowI: 1.5 }
const SHADE: Record<AwakenedBranch, [string, string]> = { champion: ['#0dfa00', '#0dfa00'], virtuoso: ['#02aaf7', '#016593'], ace: ['#050505', '#050505'], enigma: ['#920286', '#470286'] }

// awakened look -> (species, line, branch) via AWAKENED_NAMES (line lowercase) + SECOND_FORM_NAMES (line -> species)
const lineSp: Record<string, Species> = {}
for (const [sp, m] of Object.entries(SECOND_FORM_NAMES)) for (const n of Object.values(m)) lineSp[n.toLowerCase()] = sp as Species
const lookInfo: Record<string, { sp: Species; line: string; branch: AwakenedBranch }> = {}
for (const [line, names] of Object.entries(AWAKENED_NAMES)) for (const b of AWAKENED_BRANCHES) { const n = names![b]; if (n && lineSp[line]) lookInfo[n.toLowerCase()] = { sp: lineSp[line], line, branch: b } }

// slots in gallery (code) order; awakened lines per species ranked by first appearance
const rows: { slot: string; kind: 'base' | 'form' | 'awakened'; look?: string }[] = []
for (const r of GALLERY) {
  if (r.aw) { if (AWAKENED_FORMS[r.aw.look]) rows.push({ slot: sizeSlot({ kind: 'awakened', name: r.aw.look }), kind: 'awakened', look: r.aw.look }) }
  else if (r.el) { const l = formLook(r.sp, r.el); if (l) rows.push({ slot: sizeSlot({ kind: 'form', name: l.name }), kind: 'form' }) }
  else rows.push({ slot: sizeSlot({ kind: 'base', sp: r.sp }), kind: 'base' })
}
const lineRank: Record<string, string[]> = {}
const unresolved: string[] = []
for (const r of rows) if (r.kind === 'awakened') {
  const i = lookInfo[r.look!]; if (!i) { unresolved.push(r.slot); continue }
  const a = (lineRank[i.sp] ??= []); if (!a.includes(i.line)) a.push(i.line)
}
const total = rows.length + 0

// READ -> MERGE -> WRITE in one quick step (prod's save route writes this file live)
const cur = JSON.parse(readFileSync(FILE, 'utf-8')) as Record<string, any>
const added = { base: 0, form: 0, awakened: 0 }
for (const r of rows) {
  if (cur[r.slot]) continue
  let e: any
  if (r.kind === 'base') e = BASE
  else if (r.kind === 'form') e = FORM
  else { const i = lookInfo[r.look!]; if (!i) continue; e = { ...AW, body: SHADE[i.branch][lineRank[i.sp].indexOf(i.line) === 0 ? 0 : 1] } }
  cur[r.slot] = { mode: e.mode, body: e.body, amt: e.amt, shift: e.shift, glow: e.glow, glowI: e.glowI, done: false, auto: true }
  added[r.kind]++
}
let arcvex = false
if (cur['awakened:arcvex']?.body === '#ac0202') { cur['awakened:arcvex'].body = '#050505'; arcvex = true }
const tmp = FILE + '.tmp' + process.pid
writeFileSync(tmp, JSON.stringify(cur, null, 1) + '\n'); renameSync(tmp, FILE)

const have = rows.filter(r => cur[r.slot]).length
console.log('added', JSON.stringify(added), '| arcvex changed:', arcvex, '| slots with entry', have, '/', total, '+ manamal untouched')
console.log('unresolved awakened looks:', unresolved.length ? unresolved.join(', ') : 'none')
// self-check against the saved Vulnara/Vulnarc eight
const exp: Record<string, string> = { vulnarok: '#0dfa00', vulnalys: '#02aaf7', vulnavex: '#050505', vulnamyr: '#920286', vulnarkor: '#0dfa00', vulnarcelle: '#016593', arcvex: '#050505', vulnarceth: '#470286' }
for (const [k, b] of Object.entries(exp)) { const i = lookInfo[k]; const d = i && SHADE[i.branch][lineRank[i.sp].indexOf(i.line) === 0 ? 0 : 1]; if (d !== b) console.log('MAPPING MISMATCH', k, d, b) }
