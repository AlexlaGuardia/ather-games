// BETA M286 s2: baked AO. Run: npx tsx src/app/shimmer/open/shared/bake-ao.test.ts
import { readFileSync } from 'fs'
import * as THREE from 'three'
import { bakeAO, aoAmount, parseAO, AO_STRENGTH, AO_WARM } from './bake-ao'
import { fillerGeometry, FILLER_AO } from '../ather/scenery-filler'
import { nodeTreeBuild, NODE_TREE_MODELS } from '../ather/node-trees'
import { nodeGemBuild } from '../ather/node-gems'
import { mergeStatic } from './static-merge'
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }

// a 1 m tall box, colour mid green, 2 segments high so it has vertices at y 0, 0.5, 1
const boxG = () => { const g = new THREE.BoxGeometry(1, 1, 1, 1, 4, 1).translate(0, 0.5, 0), n = g.getAttribute('position').count, c = new Float32Array(n * 3)
  for (let i = 0; i < n; i++) c.set([0.3, 0.6, 0.3], i * 3); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g }
const at = (g: THREE.BufferGeometry, pick: (y: number, ny: number) => boolean) => { const p = g.getAttribute('position'), n = g.getAttribute('normal'), c = g.getAttribute('color'), out: number[][] = []
  for (let i = 0; i < p.count; i++) if (pick(p.getY(i), n.getY(i))) out.push([c.getX(i), c.getY(i), c.getZ(i)]); return out }

// the falloff: full at the ground, none past the radius, monotone
ok(aoAmount(0, 0, { radius: 0.5 }) === 1 && aoAmount(-0.2, 0, { radius: 0.5 }) === 1 && aoAmount(0.5, 0, { radius: 0.5 }) === 0 && aoAmount(2, 0, { radius: 0.5 }) === 0, 'falloff: 1 at/under the ground line, 0 at the radius and above')
ok(aoAmount(0.1, 0, { radius: 0.5 }) > aoAmount(0.3, 0, { radius: 0.5 }) && aoAmount(0.3, 0, { radius: 0.5 }) > 0, 'falloff is monotone between')
ok(aoAmount(5, -1, { radius: 0.5 }) === 0.3 && aoAmount(5, -1, { radius: 0.5, under: 0 }) === 0 && aoAmount(5, 1, { radius: 0.5 }) === 0, 'a face looking down darkens by `under` (default 0.3), up-facing does not')
ok(aoAmount(1, 0, { radius: 0.5, groundY: 1 }) === 1, 'groundY moves the line')

// the bake: foot darkened, top untouched, WARM (blue drops most), never grey
{ const g = bakeAO(boxG(), { radius: 0.5, strength: 0.6 })
  const foot = at(g, (y, ny) => y < 1e-6 && Math.abs(ny) < 0.5), top = at(g, (y, ny) => y > 0.999 && ny > 0.5)
  ok(foot.length > 0 && foot.every(([r, gg, b]) => gg < 0.6 - 0.1 && r < 0.3 && b < 0.3), `foot darkened (side vertex at y 0: ${foot[0]?.map(x => x.toFixed(3))})`)
  ok(top.every(([r, gg, b]) => r === Math.fround(0.3) && gg === Math.fround(0.6) && b === Math.fround(0.3)), 'top face untouched')
  const [r, gg, b] = foot[0], sat = (Math.max(r, gg, b) - Math.min(r, gg, b)) / Math.max(r, gg, b)
  ok(sat >= 0.5 - 1e-9 && r / b > 1, `warm darker, not grey: saturation ${sat.toFixed(3)} (was 0.5), r/b ${(r / b).toFixed(3)} (was 1)`)
  ok(r / 0.3 > b / 0.3 && AO_WARM[0] > AO_WARM[1] && AO_WARM[1] > AO_WARM[2], 'the multiplier keeps red over blue')
  const before = Array.from(g.getAttribute('color').array); bakeAO(g, { radius: 0.5, strength: 0.6 })
  ok(Array.from(g.getAttribute('color').array).join() === before.join(), 'runs once per geometry (a second bake is a no-op)') }
ok(Array.from(bakeAO(boxG(), { radius: 0.5, strength: 0 }).getAttribute('color').array).every((v, i) => v === Math.fround([0.3, 0.6, 0.3][i % 3])), 'strength 0 (?ao=0) leaves every colour as built')
{ const g = new THREE.BoxGeometry(1, 1, 1); ok(bakeAO(g, { radius: 1, strength: 1 }) === g && !g.getAttribute('color'), 'no colour attribute: untouched') }
{ const g = bakeAO(boxG(), { radius: 0.5, strength: 1, skip: () => true }); ok(at(g, () => true).every(([r, gg, b]) => r === Math.fround(0.3) && gg === Math.fround(0.6) && b === Math.fround(0.3)), 'skip leaves those vertices') }

// the URL switch
ok(parseAO('?ao=0') === 0 && parseAO('?x=1&ao=0.8') === 0.8 && parseAO('?ao=4') === 1 && parseAO('?ao=') === undefined && parseAO('?aox=1') === undefined && parseAO('') === undefined && parseAO('?ao=nope') === undefined, '?ao= parse: 0 off, clamped 0..1, unset/garbage = default')
ok(AO_STRENGTH > 0 && AO_STRENGTH <= 1, `default strength ${AO_STRENGTH}`)

// wired: the builders carry the bake (geometry/tri counts unchanged: colour only)
const mean = (g: THREE.BufferGeometry, pick: (y: number, ny: number) => boolean) => { const p = g.getAttribute('position'), nr = g.getAttribute('normal'), c = g.getAttribute('color'); let s = 0, n = 0
  for (let i = 0; i < p.count; i++) if (pick(p.getY(i), nr.getY(i))) { s += c.getX(i) + c.getY(i) + c.getZ(i); n++ } return n ? s / n : NaN }
for (const id of Object.keys(FILLER_AO)) { const g = fillerGeometry(id); ok(g.userData.ao === AO_STRENGTH, `filler ${id}: baked at ${g.userData.ao}`) }
ok(fillerGeometry('grass-tall').userData.ao === undefined && fillerGeometry('flowers-white').userData.ao === undefined, 'filler plants keep their colour (not baked)')
const raw = <T,>(f: () => T): T => { const w = (globalThis as { window?: unknown }).window; (globalThis as { window?: unknown }).window = { location: { search: '?ao=0' } }; try { return f() } finally { (globalThis as { window?: unknown }).window = w } }
for (const k of NODE_TREE_MODELS) { const g = nodeTreeBuild(k), r0 = raw(() => nodeTreeBuild(k)), foot = (x: THREE.BufferGeometry) => mean(x, y => y < 0.3), mid = (x: THREE.BufferGeometry) => mean(x, (y, ny) => y > 1.6 && y < 2.4 && ny >= 0)
  ok(g.userData.ao === AO_STRENGTH && r0.userData.ao === undefined && foot(g) < foot(r0) * 0.9 && Math.abs(mid(g) - mid(r0)) < 0.02 * mid(r0), `node tree ${k}: trunk foot ${(100 * (1 - foot(g) / foot(r0))).toFixed(0)}% darker than ?ao=0, trunk at 2 m (up/side faces) unchanged`) }
for (const k of ['water', 'earth', 'violet', 'storm'] as const) { const g = nodeGemBuild(k), gl = g.getAttribute('aGlow'); ok(g.userData.ao === AO_STRENGTH && gl.count > 0, `gem ${k}: rock base baked (crystal skipped by aGlow)`) }
{ const parts = [{ g: () => new THREE.BoxGeometry(1, 2, 1).translate(0, 1, 0), c: '#806040' }, { g: () => new THREE.SphereGeometry(0.2).translate(0, 0, 0), c: '#ffe6a6', k: { basic: true } }]
  const m = mergeStatic(parts, { ao: { radius: 0.5, strength: 0.5 } }), plain = mergeStatic(parts)
  ok(m.find(x => x.key === 'lambert')!.geo.userData.ao === 0.5 && m.find(x => x.key === 'basic')!.geo.userData.ao === undefined && plain[0].geo.userData.ao === undefined, 'static-merge: ao bakes the lit kind only (a basic lamp keeps its glow), opt-in') }
ok(/mergeStatic\(parts\(\), \{ ao: /.test(readFileSync(new URL('../ather/network-scene.tsx', import.meta.url), 'utf8')), 'network-scene settlements/stalls/bigtop merge with ao')

console.log(fails ? `\n${fails} FAILED` : '\nall pass'); process.exit(fails ? 1 : 0)
