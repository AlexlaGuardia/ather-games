// Re-attach orphaned public/sfx/sonniss/<id>-s-<n>.ogg takes to sounds.json rows (idempotent).
// Mirrors the Kenney import: needed -> proposed, files appended, licence/note joined with the existing ones, source set only if the row has none.
// yay/nay rows keep their status. Ids with no row are listed, never invented.
import fs from 'node:fs'
const JSON_PATH = 'src/app/shimmer/open/shared/sounds.json', DIR = 'public/sfx/sonniss', URLP = '/sfx/sonniss/'
const NOTE = 'Sonniss GDC takes', LIC = 'Sonniss GDC 2017-2019 (royalty-free, commercial OK)'
const rows: any[] = JSON.parse(fs.readFileSync(JSON_PATH, 'utf8'))
const byId = new Map(rows.map(r => [r.id, r]))
const takes = new Map<string, { n: number; f: string }[]>(), orphan = new Set<string>()
for (const f of fs.readdirSync(DIR).filter(f => f.endsWith('.ogg'))) {
  const m = /^(.+)-s-(\d+)\.ogg$/.exec(f)
  if (!m) { orphan.add(f); continue }
  if (!byId.has(m[1])) { orphan.add(m[1]); continue }
  if (!takes.has(m[1])) takes.set(m[1], [])
  takes.get(m[1])!.push({ n: +m[2], f: URLP + f })
}
let attached = 0, touched = 0
for (const [id, list] of takes) {
  const r = byId.get(id); const have = new Set<string>(r.files ?? [])
  const add = list.sort((a, b) => a.n - b.n).map(t => t.f).filter(f => !have.has(f))
  if (!add.length) continue
  r.files = [...(r.files ?? []), ...add]
  if (r.status === 'needed') r.status = 'proposed'
  if (!r.source) r.source = 'sonniss'
  if (!r.bus && !['ui', 'ambience', 'music'].includes(r.area)) r.bus = 'sfx'   // ui/ambience/music rows take their default bus
  r.note = r.note ? (r.note.includes(NOTE) ? r.note : `${r.note} | ${NOTE}`) : NOTE
  r.licence = r.licence ? (r.licence.includes(LIC) ? r.licence : `${r.licence}; ${LIC}`) : LIC
  attached += add.length; touched++
}
fs.writeFileSync(JSON_PATH, JSON.stringify(rows, null, 1) + '\n')
console.log(`attached ${attached} files to ${touched} rows; orphan ids (${orphan.size}): ${[...orphan].join(', ') || 'none'}`)
