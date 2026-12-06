// M461 fix: the World Builder's bore guide = the bore the GAME lays on the draft's ground (fit + face), never mutating the region.
//   npx tsx src/app/shimmer/open/continent/bore-guide.test.ts
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { makeRegion, type RegionMeta, type Region } from '../region'
import { cleanEdits } from '../ather/wilds-edits'
import { applyNyxLayer } from '../../world/nyx-builder'
import { fitBoreMouths, mouthGround, FIT_TOL, SEAT_TOP } from './passage-fit'
import { boreGuide, GUIDE_REACH, GUIDE_STEP, boreProfile } from './bore-guide'

let pass = 0, fail = 0
const ok = (c: boolean, m: string) => { if (process.env.V) console.log(c ? '  ok' : '  FAIL', m); if (c) pass++; else { fail++; console.log('  FAIL', m) } }
const metaText = readFileSync('public/open/continent.json', 'utf8')
const raw = gunzipSync(readFileSync('public/open/continent.bin.gz'))
const region = (published: boolean): Region => {
  const R = makeRegion(JSON.parse(metaText) as RegionMeta, new Int16Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength)))
  if (published) applyNyxLayer(R.meta as never, R.h, cleanEdits(JSON.parse(readFileSync('src/app/shimmer/world/nyx-edits.json', 'utf8'))))
  return R
}

const R = region(true), T = R.meta.network!.tunnels!
const before = JSON.stringify(T)
const heightAt = (x: number, z: number) => R.heightAt(x, z)
const G = boreGuide(T, heightAt)
ok(JSON.stringify(T) === before, 'the region\'s tunnels are not mutated (the guide fits a clone)')
ok(G.mouths.length === 2 * T.length && T.length >= 1, `a guide per mouth (${G.mouths.length})`)

// the guide's mouths sit where the game's own fit puts them (fitBoreMouths on the same ground)
const Rg = region(true); fitBoreMouths(Rg)
const tg = Rg.meta.network!.tunnels![0]
for (const m of G.mouths) {
  const p = m.end === 0 ? tg.pts[0] : tg.pts[tg.pts.length - 1]
  ok(Math.hypot(m.x - p[0], m.z - p[1]) < 0.01 && Math.abs(m.y - p[2]) < 0.01, `mouth ${m.end}: the game's fitted mouth (${m.y.toFixed(2)} vs ${p[2].toFixed(2)})`)
  ok(Math.abs(m.y - mouthGround(R, T[0], m.end)) <= FIT_TOL + 1e-6, `mouth ${m.end}: on the draft's road (${m.y.toFixed(2)} vs ${mouthGround(R, T[0], m.end).toFixed(2)})`)
  ok(m.face !== null && m.face >= 0, `mouth ${m.end}: the portal face found (${m.face} m in)`)
  if (m.face !== null) ok(heightAt(m.faceX, m.faceZ) - m.faceY >= SEAT_TOP, `mouth ${m.end}: the hill stands SEAT_TOP over the floor at the face`)
}
const prof = boreProfile(T[0].width / 2 + 1.2), segs = Math.floor(GUIDE_REACH / GUIDE_STEP + 1e-6)
ok(G.tris.length === 2 * T.length * segs * prof.length * 18, `the lining's first ${GUIDE_REACH} m at each mouth (${G.tris.length / 9} triangles)`)
ok(G.tris.every(Number.isFinite) && G.edges.every(Number.isFinite), 'every vertex finite')

// LIVE: Alex raises the ground the road meets the east mouth on by 6 m: the guide's mouth follows (the game will too)
const raise = (x: number, z: number) => {
  const e = G.mouths[1]; const d = Math.hypot(x - e.x, z - e.z)
  return heightAt(x, z) + (d < 30 ? 6 : 0)
}
const G2 = boreGuide(T, raise)
ok(Math.abs(G2.mouths[1].y - (G.mouths[1].y + 6)) < 1.0, `sculpted 6 m up: the east mouth's guide rises with it (${G.mouths[1].y.toFixed(1)} -> ${G2.mouths[1].y.toFixed(1)})`)
ok(Math.abs(G2.mouths[0].y - G.mouths[0].y) < 0.01, 'the west mouth, not sculpted, stays')
// off the loaded tiles (the builder's heightAt is NaN there): no NaN geometry, no face
const G3 = boreGuide(T, () => NaN)
ok(G3.tris.every(Number.isFinite) && G3.mouths.every(m => m.face === null), 'NaN ground: the export\'s bore, no face, no NaN')

console.log(`bore-guide: ${pass} ok, ${fail} fail`)
if (fail) process.exit(1)
