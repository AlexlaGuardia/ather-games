// M446 s47 (M257): the arrival warm-up proxies free everything they own. m9-gpu-left (edesk prod 1212) found their Octahedron, 1x1
// map, borrowed 64x32 ground envs and the walker's bone textures COLLECTED while still on the GPU after a Wilds round trip.
//   npx tsx src/app/shimmer/open/ather/warm-proxies.test.ts
import * as THREE from 'three'
import { readFileSync } from 'node:fs'
import { makeWarmObjs, disposeWarmObjs } from './warm-proxies'
import { groundEnv, wetEnv, borrowedGround, releaseGroundEnvs } from './hollow-goop'
import { hazeMaterial } from './void-look'
import { walkerGeometry } from './walker-body'
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) fails++ }

const objs = makeWarmObjs()
const owned = new Set<THREE.EventDispatcher<any>>(), shared = new Set<unknown>([hazeMaterial(), walkerGeometry()])
for (const o of objs) {
  const g = (o as THREE.Mesh).geometry; if (g && !shared.has(g)) owned.add(g)
  const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial; if (shared.has(m)) continue
  owned.add(m)
  for (const t of [m.map, m.alphaMap, m.envMap, m.userData.ground as THREE.Texture | null]) if (t) owned.add(t)
  if (o instanceof THREE.SkinnedMesh) { o.skeleton.computeBoneTexture(); owned.add(o.skeleton.boneTexture!) }   // what the renderer makes at the first draw
}
const freed = new Set<unknown>(); for (const x of owned) x.addEventListener('dispose' as never, () => freed.add(x))
const cachedEnvs = [groundEnv(borrowedGround('#9cc46a', 0)), wetEnv(borrowedGround('#9cc46a', 0))]
let cacheFreed = 0; for (const t of cachedEnvs) t.addEventListener('dispose', () => cacheFreed++)
const envs = objs.map(o => ((o as THREE.Mesh).material as THREE.MeshStandardMaterial).envMap).filter(Boolean)
ok(envs.length === 2, `two proxies carry an env (${envs.length})`)
ok(envs.every(e => !cachedEnvs.includes(e as THREE.DataTexture)), 'their envs are their own, not the shared cache combat-layer frees on a timer')
ok(owned.size >= 20, `counted what the proxies own (${owned.size})`)
disposeWarmObjs(objs)
const left = [...owned].filter(x => !freed.has(x)).map(x => `${(x as { type?: string }).type ?? x.constructor.name}`)
ok(left.length === 0, `every geometry / material / texture / bone texture they own is freed (left: ${left.join(', ') || 'none'})`)
ok(cacheFreed === 0, 'the shared ground envs are left for releaseGroundEnvs')
releaseGroundEnvs()
// the leak's cause: a useMemo runs in a render React may throw away, whose effect cleanup never runs. Made in the effect instead.
const src = readFileSync(new URL('./warm-proxies.tsx', import.meta.url), 'utf8')
ok(/useEffect\(\(\) => \{ const o = makeWarmObjs\(\); setObjs\(o\); return \(\) => disposeWarmObjs\(o\) \}, \[\]\)/.test(src) && !/useMemo\(/.test(src), 'WarmProxies makes and frees them in ONE effect (no useMemo)')
console.log(fails ? `\n${fails} FAIL` : '\nall ok'); process.exit(fails ? 1 : 0)
