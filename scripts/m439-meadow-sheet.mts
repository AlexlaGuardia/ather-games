// ── M439 s1: the MEADOWS FILLER BUILDINGS look sheet (sprites / Jin, 12-05) ───────────────────────────────────────────────
// Standalone, nothing in the world: the 12 plans of meadow-buildings.ts as (a) a top-down plan (exits marked by kind, loot +
// Hollow sockets, one clear sightline, the 52 m lot circle) beside (b) a 3D graybox shot rendered by headless Blender.
//   1) npx tsx scripts/m439-meadow-sheet.mts dump    [--out docs/looks/m439-2026-12-05]   -> <out>/parts.json
//   2) tools/coord.sh memgate 1200 900 'm439 graybox' && /opt/blender/blender -b -P tools/art/m439/graybox_render.py -- <out>/parts.json <out>
//   3) npx tsx scripts/m439-meadow-sheet.mts compose [--out ...]                   -> <out>/plan-<id>.png + <out>/sheet.jpg
// Labels on the sheet are working labels (barn, mill ...), not player text.
import { mkdirSync, writeFileSync, existsSync } from 'node:fs'
import sharp from 'sharp'
import { MEADOW_PLANS, buildParts, planExits, sightlines, sideNormal, openingCentre, roomOf, MB_LOT_R, type MPlan, type MPart, type ExitKind } from '../src/app/shimmer/open/ather/meadow-buildings'

const mode = process.argv[2] ?? 'dump'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const out = flag('--out', 'docs/looks/m439-2026-12-05')
mkdirSync(out, { recursive: true })

// ground pieces for the 3D shot: the lot square minus every below-ground room and the water (so a cellar / a stream reads)
function groundRects(p: MPlan): [number, number, number, number][] {
  let rs: [number, number, number, number][] = [[-MB_LOT_R, -MB_LOT_R, MB_LOT_R, MB_LOT_R]]
  for (const r of [...p.rooms.filter(r => r.y < 0), ...(p.props ?? []).filter(q => q.kind === 'water')]) rs = rs.flatMap(a => {
    const [a0, b0, a1, b1] = a
    if (r.x0 >= a1 || r.x1 <= a0 || r.z0 >= b1 || r.z1 <= b0) return [a]
    const o: [number, number, number, number][] = []
    if (r.x0 > a0) o.push([a0, b0, r.x0, b1]); if (r.x1 < a1) o.push([r.x1, b0, a1, b1])
    const m0 = Math.max(a0, r.x0), m1 = Math.min(a1, r.x1)
    if (r.z0 > b0) o.push([m0, b0, m1, r.z0]); if (r.z1 < b1) o.push([m0, r.z1, m1, b1])
    return o
  })
  return rs
}

if (mode === 'dump') {
  const plans = MEADOW_PLANS.map(p => ({ id: p.id, label: p.label, parts: buildParts(p).map(b => [b.kind, b.x0, b.y0, b.z0, b.x1, b.y1, b.z1]), ground: groundRects(p) }))
  writeFileSync(`${out}/parts.json`, JSON.stringify({ plans }))
  console.log(`${out}/parts.json: ${plans.length} plans, ${plans.reduce((a, p) => a + p.parts.length, 0)} parts`)
  process.exit(0)
}

// ── the top-down plan, as SVG -> PNG ──
const S = 600, PX = (S - 40) / (2 * MB_LOT_R)
const X = (x: number) => S / 2 + x * PX, Z = (z: number) => S / 2 + 30 + z * PX
const EXIT_COL: Record<ExitKind, string> = { door: '#2a6fd6', arch: '#169650', window: '#d4a000', gap: '#d0402a', drop: '#9b30d0', stair: '#444', ramp: '#7a5a3a', ladder: '#8a5a2a', trapdoor: '#b05a20', hatch: '#2a9ab0' }
const EXIT_TAG: Record<ExitKind, string> = { door: 'D', arch: 'A', window: 'W', gap: 'G', drop: 'X', stair: 'S', ramp: 'R', ladder: 'L', trapdoor: 'T', hatch: 'H' }
const lvlFill = (y: number, deck?: boolean) => deck ? '#a8cf84' : y < -0.1 ? '#8ea2bf' : y > 0.1 ? '#e8b070' : '#e6e0cc'
const wallCol = (b: MPart) => b.kind === 'rail' ? '#6f9a48' : b.y0 < -1 ? '#2f4a75' : b.y0 > 1 ? '#b0602a' : '#262626'
function planSvg(p: MPlan, n: number): string {
  const parts = buildParts(p), ex = planExits(p), sl = sightlines(p, parts)[0]
  const e: string[] = []
  e.push(`<rect width="${S}" height="${S + 30}" fill="#fbf8f0"/>`)
  e.push(`<circle cx="${X(0)}" cy="${Z(0)}" r="${MB_LOT_R * PX}" fill="#eef3e4" stroke="#8a9a70" stroke-width="2" stroke-dasharray="8 6"/>`)
  if (p.yard) e.push(`<rect x="${X(p.yard.x0)}" y="${Z(p.yard.z0)}" width="${(p.yard.x1 - p.yard.x0) * PX}" height="${(p.yard.z1 - p.yard.z0) * PX}" fill="none" stroke="#b9b39a" stroke-width="1.5" stroke-dasharray="4 4"/>`)
  for (const q of parts.filter(b => b.kind === 'water')) e.push(`<rect x="${X(q.x0)}" y="${Z(q.z0)}" width="${(q.x1 - q.x0) * PX}" height="${(q.z1 - q.z0) * PX}" fill="#9cc4e4"/>`)
  for (const r of [...p.rooms].sort((a, b) => a.y - b.y)) e.push(`<rect x="${X(r.x0)}" y="${Z(r.z0)}" width="${(r.x1 - r.x0) * PX}" height="${(r.z1 - r.z0) * PX}" fill="${lvlFill(r.y, r.deck)}" fill-opacity="${r.y > 0.1 ? 0.55 : 0.9}" stroke="${r.y > 0.1 ? '#b0602a' : '#999'}" stroke-width="1" ${r.y > 0.1 ? 'stroke-dasharray="5 3"' : ''}/>`)
  for (const l of p.links) {
    const w = (l.x1 - l.x0) * PX, h = (l.z1 - l.z0) * PX, col = l.broken ? '#c03030' : EXIT_COL[l.kind]
    e.push(`<rect x="${X(l.x0)}" y="${Z(l.z0)}" width="${w}" height="${h}" fill="${col}" fill-opacity="0.25" stroke="${col}" stroke-width="1.5" ${l.broken ? 'stroke-dasharray="3 3"' : ''}/>`)
    if (l.dir) { const [nx, nz] = sideNormal(l.dir), cx = X((l.x0 + l.x1) / 2), cz = Z((l.z0 + l.z1) / 2), L = Math.max(w, h) * 0.38
      e.push(`<line x1="${cx - nx * L}" y1="${cz - nz * L}" x2="${cx + nx * L}" y2="${cz + nz * L}" stroke="${col}" stroke-width="2.5" marker-end="url(#ar)"/>`) }
    const tag = l.broken ? 'broken' : l.kind === 'ramp' ? 'rubble' : EXIT_TAG[l.kind]
    e.push(`<text x="${X(l.x1) + 2}" y="${Z(l.z0) + 11}" font-size="11" font-family="sans-serif" fill="${col}" font-weight="bold">${tag}</text>`)
  }
  const wallOrder = (b: MPart) => b.y0 < -1 ? 0 : b.y0 > 1 ? 1 : 2      // cellar, then upper, then the ground on top (its openings show)
  for (const q of parts.filter(b => b.kind === 'wall' || b.kind === 'rail').sort((a, b) => wallOrder(a) - wallOrder(b))) e.push(`<rect x="${X(q.x0)}" y="${Z(q.z0)}" width="${Math.max(1.5, (q.x1 - q.x0) * PX)}" height="${Math.max(1.5, (q.z1 - q.z0) * PX)}" fill="${wallCol(q)}"/>`)
  for (const q of parts.filter(b => b.kind === 'column' || b.kind === 'prop')) e.push(`<rect x="${X(q.x0)}" y="${Z(q.z0)}" width="${Math.max(3, (q.x1 - q.x0) * PX)}" height="${Math.max(3, (q.z1 - q.z0) * PX)}" fill="#555"/>`)
  if (sl) e.push(`<line x1="${X(sl.from[0])}" y1="${Z(sl.from[1])}" x2="${X(sl.to[0])}" y2="${Z(sl.to[1])}" stroke="#e02020" stroke-width="1.5" stroke-dasharray="6 4" opacity="0.8"/>`)
  for (const s of p.sockets) {
    if (s.kind === 'loot') e.push(`<rect x="${X(s.x) - 6}" y="${Z(s.z) - 6}" width="12" height="12" fill="#f2c200" stroke="#5a4500" stroke-width="2"/>`)
    else e.push(`<circle cx="${X(s.x)}" cy="${Z(s.z)}" r="7" fill="#5a2a8a" stroke="#fff" stroke-width="2"/>`)
  }
  // exits: a tagged dot just outside the opening (links: on the footprint)
  const opX = p.openings.filter(o => o.to === 'out').map(o => { const [x, z] = openingCentre(p, o), [nx, nz] = sideNormal(o.side), d = roomOf(p, o.room)!.y > 1 ? 3.4 : 1.8; return { x: x + nx * d, z: z + nz * d } })
  let oi = 0
  for (const x of ex) {
    const at = x.kind === 'drop' || ['door', 'arch', 'window', 'gap'].includes(x.kind) ? opX[oi++] ?? x : { x: x.x + 1.6, z: x.z }
    e.push(`<circle cx="${X(at.x)}" cy="${Z(at.z)}" r="10" fill="${EXIT_COL[x.kind]}" stroke="#fff" stroke-width="2"/><text x="${X(at.x)}" y="${Z(at.z) + 4}" font-size="12" font-family="sans-serif" fill="#fff" text-anchor="middle" font-weight="bold">${EXIT_TAG[x.kind]}</text>`)
  }
  const kinds = [...new Set(ex.map(x => x.kind))].join(' · ')
  const levels = [...new Set(p.rooms.map(r => r.y))].sort((a, b) => a - b).map(y => (y > 0 ? '+' : '') + y + 'm').join(' ')
  e.push(`<rect width="${S}" height="30" fill="#2b2b2b"/><text x="10" y="21" font-size="17" font-family="sans-serif" fill="#fff" font-weight="bold">${n}. ${p.label}</text>`)
  e.push(`<text x="${S - 10}" y="21" font-size="12" font-family="sans-serif" fill="#ddd" text-anchor="end">${ex.length} exits: ${kinds} | levels ${levels}</text>`)
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${S}" height="${S + 30}"><defs><marker id="ar" markerWidth="8" markerHeight="8" refX="4" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="#333"/></marker></defs>${e.join('')}</svg>`
}

const tiles: { input: Buffer; left: number; top: number }[] = []
const TW = S, TH = S + 30, HEAD = 120
let missing = 0
for (const [k, p] of MEADOW_PLANS.entries()) {
  const png = await sharp(Buffer.from(planSvg(p, k + 1))).png().toBuffer()
  await sharp(png).toFile(`${out}/plan-${p.id}.png`)
  const col = k % 2, row = Math.floor(k / 2)
  tiles.push({ input: png, left: col * 2 * TW, top: HEAD + row * TH })
  const g = `${out}/3d-${p.id}.png`
  if (existsSync(g)) tiles.push({ input: await sharp(g).resize(TW, TH, { fit: 'contain', background: '#cfd6c4' }).toBuffer(), left: col * 2 * TW + TW, top: HEAD + row * TH })
  else missing++
}
const legend = Object.entries(EXIT_TAG).map(([k, t], i) => `<circle cx="${30 + i * 118}" cy="62" r="10" fill="${EXIT_COL[k as ExitKind]}"/><text x="${30 + i * 118}" y="66" font-size="12" fill="#fff" text-anchor="middle" font-family="sans-serif" font-weight="bold">${t}</text><text x="${44 + i * 118}" y="67" font-size="14" font-family="sans-serif" fill="#222">${k}</text>`).join('')
const head = `<svg xmlns="http://www.w3.org/2000/svg" width="${4 * TW}" height="${HEAD}"><rect width="100%" height="100%" fill="#fbf8f0"/>
<text x="16" y="30" font-size="22" font-family="sans-serif" font-weight="bold" fill="#222">M439 s1 · Meadows filler buildings · 12 graybox plans (working labels) · plan | 3D (roofs lifted, cellars cut away)</text>
${legend}
<rect x="20" y="88" width="14" height="14" fill="#f2c200" stroke="#5a4500" stroke-width="2"/><text x="40" y="100" font-size="14" font-family="sans-serif">loot socket (empty)</text>
<circle cx="200" cy="95" r="7" fill="#5a2a8a"/><text x="212" y="100" font-size="14" font-family="sans-serif">Hollow socket (empty)</text>
<line x1="390" y1="95" x2="430" y2="95" stroke="#e02020" stroke-width="2" stroke-dasharray="6 4"/><text x="436" y="100" font-size="14" font-family="sans-serif">a straight sightline through</text>
<text x="660" y="100" font-size="14" font-family="sans-serif">fill: ground · upper (dashed, orange walls) · cellar (blue) · deck/roof (green rails) · dashed circle = 52 m lot · X = a one-way drop</text></svg>`
await sharp({ create: { width: 4 * TW, height: HEAD + 6 * TH, channels: 3, background: '#cfd6c4' } })
  .composite([{ input: Buffer.from(head), left: 0, top: 0 }, ...tiles]).jpeg({ quality: 84 }).toFile(`${out}/sheet.jpg`)
console.log(`${out}/sheet.jpg${missing ? ` (${missing} 3D shots missing: run the Blender step)` : ''}`)
