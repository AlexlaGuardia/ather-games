// BETA M293 s3: close-up shots of a settlement door + door lamp + well and a Burrfolk camp stall (the props merged per material
// in s3), for a before/after look. Owner not needed. Fresh keeper, hour 13, Wilds at Greg's waymark, the nearest generated
// settlement (not the Glade), then the camp. Prints the gauge-free draw-call count (__ather.calls) at each spot. 0 page errors.
//   npx tsx scripts/m293s3-props-shot.mts [--url https://ather.games] [--gl d3d12|swiftshader] [--vw 1280] [--tag before|after] [--out dir]
import puppeteer from 'puppeteer-core'
import { mkdirSync, readFileSync } from 'fs'
import * as THREE from 'three'
import { wildsAt } from './lib/wilds-tp.mts'
import { dismissStartCard } from './lib/start-card.mts'
import { BURR_CAMP, campStalls } from '../src/app/shimmer/open/ather/gleaner.ts'
import { WILDS_DIR } from './lib/wilds-data.mts'   // M446: the live (v2) Wilds data root
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), gl = flag('--gl', 'swiftshader'), tag = flag('--tag', 'shot')
const VW = Number(flag('--vw', '1280')), out = flag('--out', '/tmp/m293s3-props'); mkdirSync(out, { recursive: true })
// = settlement-props.ts h01 (copied so this script can shoot the build BEFORE the one that adds that file)
const h01 = (s: string, k: number) => { let h = 2166136261 ^ k; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return ((h >>> 0) % 10000) / 10000 }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let pass = 0; const fails: string[] = []; const errs: string[] = []
const ok = (c: boolean, m: string) => { if (c) { pass++; console.log('  ok  ', m) } else { fails.push(m); console.log('  FAIL', m) } }
const until = async (f: () => Promise<boolean>, ms: number) => { const t = Date.now() + ms; while (Date.now() < t) { if (await f().catch(() => false)) return true; await sleep(1000) } return false }
const glArgs = gl === 'd3d12' ? ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
const glEnv = gl === 'd3d12' ? { ...process.env, GALLIUM_DRIVER: 'd3d12', LD_LIBRARY_PATH: ['/usr/lib/wsl/lib', process.env.LD_LIBRARY_PATH].filter(Boolean).join(':') } : process.env
const tiles = (JSON.parse(readFileSync(WILDS_DIR + 'tiles.json', 'utf8')) as { tiles: { name: string; tx: number; ty: number }[] }).tiles
const br = await puppeteer.launch({ env: glEnv as Record<string, string>, protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', ...glArgs] })
try {
  const p = await (await br.createBrowserContext()).newPage()
  p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.setViewport({ width: VW, height: Math.round(VW * 9 / 16) })
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument(() => localStorage.setItem('ather:shimmer:birthRune', 'star'))
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=13&waymark=greg`, { waitUntil: 'load', timeout: 240000 })
  ok(await until(() => p.evaluate(() => (window as any).__ather?.zone?.() === 'wilds'), 240000), 'in the Wilds')
  await sleep(6000); await dismissStartCard(p, 30000).catch(() => false)
  const shoot = async (name: string, x: number, z: number, yaw: number, pitch: number) => {
    await wildsAt(p, x, z, { yaw, tol: 6 })   // the game's travel streams the tile (a bare far tp fell home to the Glade)
    await p.evaluate((Y, P) => (window as any).__ather.look(Y, P), yaw, pitch)
    await sleep(2500); await p.evaluate(() => (window as any).__ather.pin?.(true)); await sleep(3500)
    const calls = await p.evaluate(() => (window as any).__ather?.calls?.() ?? -1)
    await p.mouse.move(5, 5); await p.screenshot({ path: `${out}/${tag}-${name}-${VW}.png` })
    console.log(`  SHOT ${name} at ${x.toFixed(1)},${z.toFixed(1)} calls/frame ${calls}`)
    return calls
  }
  const me = await p.evaluate(() => { const st = (window as any).__ather.state(); return { x: st.px as number, z: st.pz as number } })
  // ── the Burrfolk camp: travel there, then stand 2.6 m in front of the first stall's plank
  const tx = Math.floor((BURR_CAMP.x + 500) / 1000), tz = Math.floor((BURR_CAMP.z + 500) / 1000), tile = tiles.find(t => t.tx === tx && t.ty === tz)
  if (tile && Math.hypot(me.x - BURR_CAMP.x, me.z - BURR_CAMP.z) > 150) {
    await p.evaluate((T, x, z) => (window as any).__ather.travel({ kind: 'waymark', w: { id: 'm293s3-shot', tile: T, x, y: 0, z, biome: 2, made: 0 } }), tile.name, BURR_CAMP.x - tx * 1000, BURR_CAMP.z - tz * 1000)
    await sleep(10000)
  }
  ok(await until(async () => (await p.evaluate(() => (window as any).__folk?.camp?.()?.drawn ?? null)) !== null, 40000), 'the camp is drawn')
  const st = campStalls()[0], sx = Math.sin(st.yaw), sz = Math.cos(st.yaw)
  await shoot('stall', st.x + sx * 2.6 + sz * 0.6, st.z + sz * 2.6 - sx * 0.6, Math.atan2(sx, sz) + 0.2, -0.3)
  await shoot('camp', BURR_CAMP.x + 9, BURR_CAMP.z + 9, Math.atan2(1, 1), -0.15)
  // ── the nearest generated settlement: door 0's lamp, from 3.2 m out in front of its door
  const sets = await p.evaluate(() => (window as any).__atherNet?.().settlements ?? []) as { id: string; x: number; z: number }[]
  const s = sets.filter(t => t.id !== 'moonwell').sort((a, b) => Math.hypot(a.x - me.x, a.z - me.z) - Math.hypot(b.x - me.x, b.z - me.z))[0]
  ok(!!s, `a settlement near the waymark (${s?.id} at ${s?.x},${s?.z}; keeper ${me.x.toFixed(0)},${me.z.toFixed(0)})`)
  if (s) {
    const stx = Math.floor((s.x + 500) / 1000), stz = Math.floor((s.z + 500) / 1000), stile = tiles.find(t => t.tx === stx && t.ty === stz)
    if (stile && Math.hypot(me.x - s.x, me.z - s.z) > 150) {   // far: arrive by a waymark on its tile so the ground streams in
      await p.evaluate((T, x, z) => (window as any).__ather.travel({ kind: 'waymark', w: { id: 'm293s3-set', tile: T, x, y: 0, z, biome: 2, made: 0 } }), stile.name, s.x + 12 - stx * 1000, s.z + 12 - stz * 1000)
      await sleep(12000)
    }
    const turn = h01(s.id, 2) * Math.PI * 2, doors = 3 + Math.floor(h01(s.id, 1) * 3), a = -0.9
    const local = new THREE.Vector3(1.7, 1.9, 0.6).applyEuler(new THREE.Euler(0, a, 0)).add(new THREE.Vector3(Math.sin(a) * 10.4, 0.05, -6 + Math.cos(a) * 7.2))
    const lamp = local.applyEuler(new THREE.Euler(0, turn, 0)).add(new THREE.Vector3(s.x, 0, s.z))
    const fx = Math.sin(a + turn), fz = Math.cos(a + turn)
    await shoot('door-lamp', lamp.x + fx * 3.2 - fz * 0.8, lamp.z + fz * 3.2 + fx * 0.8, Math.atan2(fx, fz) - 0.25, -0.05)
    const well = new THREE.Vector3(0, 0, 5).applyEuler(new THREE.Euler(0, turn, 0)).add(new THREE.Vector3(s.x, 0, s.z))
    const wx = Math.sin(turn), wz = Math.cos(turn)
    await shoot('well-knoll', well.x + wx * 9, well.z + wz * 9, Math.atan2(wx, wz), -0.12)
    console.log(`  settlement ${s.id}: ${doors} doors, turn ${turn.toFixed(3)}`)
  }
} catch (e) { ok(false, `crashed: ${String(e).slice(0, 300)}`) }
ok(errs.length === 0, `0 page errors (${errs.length}) ${errs.slice(0, 3).join(' | ')}`)
await br.close()
console.log(`m293s3-props-shot: ${pass} pass, ${fails.length} fail`)
process.exit(fails.length ? 1 : 0)
