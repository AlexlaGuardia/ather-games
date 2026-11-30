// BETA M286 s3: the ?toon=1 material try-out. Run: npx tsx src/app/shimmer/open/shared/toon-world.test.ts
import { readFileSync } from 'fs'
import * as THREE from 'three'
import { toonAsked, toonSwappable, makeToon, newToonState, swapScene, syncAll, toonKinds } from './toon-world'
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const ramp = new THREE.DataTexture(new Uint8Array([90, 90, 90, 255, 170, 170, 170, 255, 255, 255, 255, 255]), 3, 1)

// 1. the ask: only toon=1
ok(toonAsked('?toon=1') && toonAsked('?hour=9&toon=1'), 'toon=1 asks')
ok(!toonAsked('') && !toonAsked('?toon=0') && !toonAsked('?toon=true') && !toonAsked('?ao=1'), 'nothing else asks (default OFF)')

// 2. which materials swap
ok(toonSwappable(new THREE.MeshLambertMaterial()) && toonSwappable(new THREE.MeshStandardMaterial()) && toonSwappable(new THREE.MeshPhongMaterial()), 'Lambert / Standard / Phong swap')
ok(!toonSwappable(new THREE.MeshToonMaterial()) && !toonSwappable(new THREE.MeshBasicMaterial()) && !toonSwappable(new THREE.ShaderMaterial()), 'Toon (spirits, folk) / Basic / Shader never swap')
const water = new THREE.MeshLambertMaterial(); water.userData.water = 'med'
const keep = new THREE.MeshLambertMaterial(); keep.userData.toonKeep = true
ok(!toonSwappable(water) && !toonSwappable(keep), 'water (own shading) and toonKeep never swap')

// 3. the twin keeps what the look needs
const glow = new THREE.MeshStandardMaterial({ color: '#336699', vertexColors: true, emissive: '#ffaa33', emissiveIntensity: 0.7, transparent: true, opacity: 0.6, side: THREE.DoubleSide, alphaTest: 0.2, depthWrite: false, flatShading: true })
glow.userData.ground = true
const tex = new THREE.Texture(); glow.map = tex
const t = makeToon(glow, ramp)
ok(t.isMeshToonMaterial && t.gradientMap === ramp, 'twin is toon on the shared ramp')
ok(t.color.equals(glow.color) && t.vertexColors === true && t.map === tex, 'colour, vertex colours (baked AO), map kept')
ok(t.emissive.equals(glow.emissive) && t.emissiveIntensity === 0.7, 'emissive glow kept')
ok(t.transparent && t.opacity === 0.6 && t.side === THREE.DoubleSide && t.alphaTest === 0.2 && t.depthWrite === false, 'transparency / side / alpha test / depth kept')
ok((t as unknown as { flatShading: boolean }).flatShading === true, 'flat shading kept')
ok(t.userData.ground === true && t.userData.toonOf === glow.uuid, 'userData kept (the sun shadow reads ground)')

// 4. a shader patch rides along with its own cache key
const patched = new THREE.MeshLambertMaterial(); let ran = 0
patched.onBeforeCompile = () => { ran++ }; patched.customProgramCacheKey = () => 'node-tree-dep'
const tp = makeToon(patched, ramp)
tp.onBeforeCompile({} as THREE.WebGLProgramParametersWithUniforms, {} as THREE.WebGLRenderer)
ok(ran === 1 && tp.customProgramCacheKey() === 'toon:node-tree-dep', 'onBeforeCompile copied, cache key prefixed toon:')
const plain = makeToon(new THREE.MeshLambertMaterial(), ramp)
ok(plain.onBeforeCompile === THREE.Material.prototype.onBeforeCompile && plain.customProgramCacheKey === THREE.Material.prototype.customProgramCacheKey, 'an unpatched source leaves the default program path')

// 5. the scene walk: shared materials share one twin, arrays handled, others untouched
const lam = new THREE.MeshLambertMaterial({ color: 'green' }), toonSpirit = new THREE.MeshToonMaterial(), basic = new THREE.MeshBasicMaterial()
const g = new THREE.BoxGeometry()
const a = new THREE.Mesh(g, lam), b = new THREE.Mesh(g, lam), sp = new THREE.Mesh(g, toonSpirit), bs = new THREE.Mesh(g, basic)
const arr = new THREE.Mesh(g, [lam, basic]), w = new THREE.Mesh(g, water)
const inst = new THREE.InstancedMesh(g, new THREE.MeshLambertMaterial(), 4)
const root = new THREE.Group(); root.add(a, b, sp, bs, arr, w, inst)
const st = newToonState(ramp)
const n1 = swapScene(root, st)
ok(n1 === 4 && st.twins.size === 2, `first pass swaps 4 slots, 2 twins (got ${n1}, ${st.twins.size})`)
ok(a.material === b.material && (a.material as THREE.Material).type === 'MeshToonMaterial', 'two meshes on one material share one twin (no new programs per mesh)')
ok(sp.material === toonSpirit && bs.material === basic && w.material === water, 'spirit toon / basic / water untouched')
const am = arr.material as THREE.Material[]
ok(am[0].type === 'MeshToonMaterial' && am[1] === basic, 'material arrays: lit slot swapped, basic kept')
ok((inst.material as THREE.Material).type === 'MeshToonMaterial', 'instanced meshes swap (instance colours ride along)')
ok(swapScene(root, st) === 0, 'second pass: nothing left to swap')
ok(JSON.stringify(toonKinds(st)) === JSON.stringify({ MeshLambertMaterial: 2 }), `kinds counted (${JSON.stringify(toonKinds(st))})`)

// 6. animation on the source reaches the twin; a direct write on the twin is not overwritten
const twin = a.material as unknown as THREE.MeshToonMaterial
lam.emissiveIntensity = 2; lam.color.set('red'); lam.opacity = 0.3
syncAll(st)
ok(twin.emissiveIntensity === 2 && twin.color.equals(new THREE.Color('red')) && twin.opacity === 0.3, 'a pulse / tint / fade on the source reaches the twin')
twin.emissiveIntensity = 5; syncAll(st)
ok(twin.emissiveIntensity === 5, 'a write on the twin itself sticks (only source changes are copied)')

// 7. disposing the source disposes the twin
let gone = 0; twin.addEventListener('dispose', () => { gone++ })
lam.dispose()
ok(gone === 1 && !st.twins.has(lam), 'source dispose takes its twin with it')

// 8. wiring: day-night mounts it, the view gates on the owner and the flag
const dn = readFileSync(new URL('./day-night.tsx', import.meta.url), 'utf8'), vw = readFileSync(new URL('./toon-world-view.ts', import.meta.url), 'utf8')
ok(/^\s*useToonWorld\(\)/m.test(dn), 'VoxelDayNight calls useToonWorld()')
ok(vw.includes("fetch('/api/owner'") && /if \(!asked\) return/.test(vw), 'view: no flag = no-op; flag = owner check first')

console.log(fails ? `\n${fails} FAIL` : '\nall pass')
process.exit(fails ? 1 : 0)
