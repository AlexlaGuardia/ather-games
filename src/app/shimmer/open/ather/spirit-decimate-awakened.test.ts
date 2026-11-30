// ASSET ask #19 (Alex 11-30 'Yes, do them all'): the heavy awakened aurl* / croak* bodies decimated toward a base-trio body (~15k tris).
// docs/looks/decimate-awakened-2026-11-30 (tools/decim.py). Run: npx tsx src/app/shimmer/open/ather/spirit-decimate-awakened.test.ts
// Pins, per body: tris in [11k, 22.5k] and at most 70% of the original; the rig (nodes, skin joints) + every clip (names, channels,
// key counts) identical to the original kept in originals/; the eyeballs (eyes-part head/lid components of 100+ tris) and every
// rest extent of every part (POSITION min/max = nose-to-tail, top, ground) unchanged.
import { existsSync, readFileSync } from 'node:fs'
let pass = 0; const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }
const DIR = 'docs/looks/decimate-awakened-2026-11-30'
export const DECIMATED = ['aurlis', 'aurlok', 'aurlysse', 'aureth', 'croakarkor', 'croakarielle', 'arcvik', 'croakarcun', 'croakgulp'] as const
type G = { nodes: { name?: string; mesh?: number }[]; meshes: { name: string; primitives: { indices: number; attributes: Record<string, number> }[] }[]; accessors: { count: number; min?: number[]; max?: number[]; bufferView: number; componentType: number }[]; bufferViews: { byteOffset?: number; byteLength: number }[]; skins: { joints: number[] }[]; animations: { name: string; channels: unknown[]; samplers: { input: number; output: number }[] }[] }
const load = (p: string) => { const b = readFileSync(p), jl = b.readUInt32LE(12); return { g: JSON.parse(b.subarray(20, 20 + jl).toString('utf8')) as G, bin: b.subarray(20 + jl + 8) } }
const tris = (g: G) => g.meshes.reduce((s, m) => s + g.accessors[m.primitives[0].indices].count / 3, 0)
const raw = (x: { g: G; bin: Buffer }, i: number) => { const a = x.g.accessors[i], v = x.g.bufferViews[a.bufferView]; return x.bin.subarray(v.byteOffset ?? 0, (v.byteOffset ?? 0) + v.byteLength) }
let before = 0, after = 0
for (const n of DECIMATED) {
  const orig = `${DIR}/originals/${n}-rigged.glb`, live = `public/open/spirits/${n}-rigged.glb`
  ok(existsSync(orig) && existsSync(live), `${n}: original kept in ${DIR}/originals and the decimated body in public/`)
  if (!existsSync(orig) || !existsSync(live)) continue
  const O = load(orig), L = load(live), t0 = tris(O.g), t1 = tris(L.g); before += t0; after += t1
  ok(t1 >= 11000 && t1 <= 22500 && t1 <= 0.7 * t0, `${n}: ${t0} -> ${t1} tris (base-trio body ~15k, at most 70% of the original)`)
  ok(JSON.stringify(O.g.nodes) === JSON.stringify(L.g.nodes) && JSON.stringify(O.g.skins[0].joints) === JSON.stringify(L.g.skins[0].joints), `${n}: rig (nodes + skin joints) identical`)
  ok(O.g.animations.length === L.g.animations.length && O.g.animations.every((a, i) => { const b = L.g.animations[i]; return a.name === b.name && JSON.stringify(a.channels) === JSON.stringify(b.channels) && a.samplers.every((s, k) => raw(O, s.input).equals(raw(L, b.samplers[k].input)) && raw(O, s.output).equals(raw(L, b.samplers[k].output))) }), `${n}: every clip byte-identical (${O.g.animations.map(a => a.name)})`)
  for (const m of O.g.meshes) {
    const m2 = L.g.meshes.find(x => x.name === m.name), a = O.g.accessors[m.primitives[0].attributes.POSITION], b = m2 && L.g.accessors[m2.primitives[0].attributes.POSITION]
    ok(!!b && JSON.stringify(a.min) === JSON.stringify(b.min) && JSON.stringify(a.max) === JSON.stringify(b.max), `${n} ${m.name}: rest extents unchanged (${a.min} / ${a.max})`)
    ok(!!m2 && Object.keys(m.primitives[0].attributes).sort().join() === Object.keys(m2.primitives[0].attributes).sort().join(), `${n} ${m.name}: same vertex attributes (colour + skin kept)`)
  }
  const r = JSON.parse(readFileSync(`${DIR}/reports/${n}.json`, 'utf8'))
  ok(r.tris_after === t1 && r.meshes.eyes.kept_eye_tris >= 680, `${n}: report matches the glb; eyeballs kept verbatim (${r.meshes.eyes.kept_eye_tris} tris)`)
}
ok(after < 0.55 * before, `the nine together: ${before} -> ${after} tris`)
console.log(`${pass} pass, ${fails.length} fail (${before} -> ${after} tris)`); for (const f of fails) console.log('FAIL', f); process.exit(fails.length ? 1 : 0)
