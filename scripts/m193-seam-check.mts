// BETA M193 (Alex 11-26/27: a dashed pale line across the meadow on the home plot, 'had to position the camera just right'):
// THE GROUND IS WATERTIGHT. Reads every drawn ground mesh (userData.gladeGround: own island, meadow, mates' islands) from the
// live three.js scene (__THREE_DEVTOOLS__ observe hook), in world space as the GPU gets it (f32), and checks that every edge with
// ground on both sides is shared BIT-EXACTLY by two triangles (an unshared or float-near-miss seam rasterises sub-pixel cracks
// at grazing angles) and that no two ground triangles overlap. --cluster = a 4-keeper cluster shaped like Alex's (test keepers
// dummy-m193-*, never a real account; writes data/accounts.db for them only and takes them back out): before M193 the three
// mates' islands, drawn through a turned <group>, left 18 near-miss edges on their meadow seams.
//   npx tsx scripts/m193-seam-check.mts [url=https://ather.games] [query=&ground=layers] [--cluster | --pair] [--dump] [--idpass=x,z,yaw,pitch,lift;...]
// M193c (12-02): --sweep[=step] renders the ground alone from the jump arc's eyes over a grid of the garden (see below).
// M193b (11-30): + an exact scanline sweep for N-S / E-W cracks and vertical steps (scanGaps), --pair = Alex's own cluster shape
// (host ne + one mate nw), GARDEN_KEYS=<json> lays a keeper's real owned set + works in, --idpass draws the scene off the renderer
// from a raised eye in flat per-mesh colours so a thin line lying on the ground names its mesh (thin-line analysis: by hand).
import puppeteer from 'puppeteer-core'
import { readFileSync } from 'node:fs'
import { wipeKeeperSaves } from './lib/keeper-save.mts'
const PAIR = process.argv.includes('--pair'), CLUSTER = PAIR || process.argv.includes('--cluster')   // --pair = Alex's own shape (11-30): host ne + ONE mate nw
// M193c (12-02): the accounts db + session secret only for a cluster run, so a lone-garden sweep runs on the EliteDesk too
if (CLUSTER && !process.env.ATHER_SESSION_SECRET) { const m = readFileSync('.env', 'utf8').match(/^ATHER_SESSION_SECRET=(.*)$/m); if (m) process.env.ATHER_SESSION_SECRET = m[1].trim() }
const { mintSession } = CLUSTER ? await import('../src/lib/accounts/session') : { mintSession: null as never }
const ADB = CLUSTER ? await import('../src/lib/accounts/db') : null, C = CLUSTER ? await import('../src/lib/accounts/clusters') : null
const NAMES = ['dummy_m193a', 'dummy_m193b', 'dummy_m193c', 'dummy_m193d']
const K = !ADB ? NAMES.map(n => ({ id: n, name: n })) : NAMES.map(n => { const a = ADB.upsertGoogleAccount(`dummy-m193-${n}`, null, null); if (!a.username) { const c = ADB.claimUsername(a.user_id, n); if (!c.ok) throw new Error(`claim ${n}`) } return { id: a.user_id, name: n } })
if (ADB) for (const a of K) for (const b of K) if (a.id < b.id) { const r = ADB.addFriend(a.id, b.name); if (r.ok || /already/i.test((r as { error?: string }).error ?? '')) ADB.acceptFriend(b.id, a.id) }
if (ADB) wipeKeeperSaves(ADB.accountsDb(), ...K.map(k => k.id))
const reset = () => { if (!C) return; for (const k of K) { if (C.getCluster(k.id)) C.takeBackCorner(k.id) } for (const k of K) for (const o of C.offersFor(k.id)) C.answerOffer(k.id, o.cluster_id, o.quarter, false, 0, 0) }
reset()
if (CLUSTER && C) { const [KH, ...KA] = K, SEAT = ['nw', 'sw', 'se'] as const, KM = PAIR ? KA.slice(0, 1) : KA
  const f = C.foldCluster(KH.id, 'ne', true, 0, 0); if (!f.ok) throw new Error(`fold: ${f.error}`)
  KM.forEach((k, i) => { const q = SEAT[i], o = C.offerQuarter(KH.id, k.name, q); if (!o.ok) throw new Error(`offer ${o.error}`)
    for (const m of C.getCluster(KH.id)!.members) C.consentOffer(m.user_id, q)
    const y = C.answerOffer(k.id, f.value.cluster_id, q, true, 0, 0); if (!y.ok) throw new Error(`answer ${y.error}`) }) }
for (const [f, e] of [['--only=', 'SWEEP_ONLY'], ['--lifts=', 'LIFTS'], ['--hour=', 'HOUR'], ['--fslifts=', 'FS_LIFTS'], ['--maxd=', 'FS_MAXD'], ['--fsvariants=', 'FS_VARIANTS'], ['--fsheads=', 'FS_HEADS'], ['--fspitches=', 'FS_PITCHES'], ['--hours=', 'FS_HOURS'], ['--shotsdir=', 'SHOTS_DIR']]) { const a = process.argv.find(x => x.startsWith(f)); if (a) process.env[e] = a.slice(f.length) }   // as args too (edesk-check passes no env)
const KEYS_B64 = process.argv.find(a => a.startsWith('--keys-b64='))   // M193 s3: GARDEN_KEYS as an arg (edesk-check passes no env)
const POS = process.argv.slice(2).filter(a => !a.startsWith('--'))
const url = POS[0] ?? 'https://ather.games', q = POS[1] ?? '&ground=layers'
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const TUT = { v: 1, live: false, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait', 'rinquest'], b2: 'accepted', baitDay: null, m70: 'none', m70node: null, m70side: 'none', folded: true }
// M193 s5: --gl=d3d12 = the EliteDesk's REAL GPU (UHD 630 via mesa d3d12 over /dev/dxg, as arcade-perf-sweep / m492). Without it the
// check runs SwiftShader EVERYWHERE, the EliteDesk too: s3's 'edesk UHD 630' fullsweep was SwiftShader (GLINFO now prints the renderer).
const HW = process.argv.includes('--gl=d3d12')
const br = await puppeteer.launch({ protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser',
  env: (HW ? { ...process.env, GALLIUM_DRIVER: 'd3d12', LD_LIBRARY_PATH: ['/usr/lib/wsl/lib', process.env.LD_LIBRARY_PATH].filter(Boolean).join(':') } : process.env) as Record<string, string>,
  args: ['--no-sandbox', '--disable-dev-shm-usage', ...(HW ? ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])] })
const errs: string[] = []
const p = await br.newPage()
p.on('pageerror', e => errs.push(String(e).slice(0, 160)))
await p.setViewport({ width: 960, height: 600 })
await p.evaluateOnNewDocument('window.__name = (f) => f')
if (CLUSTER) await p.setCookie({ name: 'ather_session', value: mintSession(K[0].id, K[0].name), domain: new URL(url).hostname, path: '/', httpOnly: true })
// GARDEN_KEYS=<json {key: value}>: extra garden keys laid in after the defaults (a keeper's real owned set + works, read-only copy)
await p.evaluateOnNewDocument((tut: unknown, id: string | null, extra: Record<string, string> | null) => {
  const w = window as any, hub = new EventTarget(), seen: any = { scenes: [] }
  seen.renderers = []; hub.addEventListener('observe', (e: Event) => { const d = (e as CustomEvent).detail; if (d?.isScene) seen.scenes.push(d); if (d?.render && d?.domElement) seen.renderers.push(d) })
  w.__THREE_DEVTOOLS__ = hub; w.__probe = seen
  localStorage.setItem('ather:epoch', '2'); for (const pre of ['', id ? `u:${id}:` : '']) localStorage.setItem(`${pre}ather:shimmer:birthRune`, 'star'); for (const pre of ['', id ? `u:${id}:` : '']) localStorage.setItem(`${pre}open.tutorial.v1`, JSON.stringify(tut))
  const owned: string[] = []; for (let i = 0; i < 15; i++) for (let j = 0; j < 15; j++) owned.push(`${i},${j}`)
  for (const pre of ['', id ? `u:${id}:` : '']) localStorage.setItem(`${pre}ather.garden.v1`, JSON.stringify({ owned, grey: 0, pages: 9, layout: 3 }))
  if (extra) for (const pre of ['', id ? `u:${id}:` : '']) for (const [k, v] of Object.entries(extra)) localStorage.setItem(`${pre}${k}`, v as string)
}, TUT, CLUSTER ? K[0].id : null, process.env.GARDEN_KEYS ? JSON.parse(readFileSync(process.env.GARDEN_KEYS, 'utf8')) : KEYS_B64 ? JSON.parse(Buffer.from(KEYS_B64.slice(11), 'base64').toString('utf8')) : null)
await p.goto(`${url}/shimmer/open/ather?spine=0&hour=${process.env.HOUR ?? 14}${q}`, { waitUntil: 'load', timeout: 300000 })
await p.waitForFunction(() => !!(window as any).__ather?.state && !!(window as any).__green, { timeout: 300000, polling: 1000 })
await sleep(4000)
const r = await p.evaluate(() => {
  const pr = (window as any).__probe; let s: any = null, best = -1
  for (const sc of pr.scenes) { let n = 0; sc.traverse(() => n++); if (n > best) { best = n; s = sc } }
  const tris: number[][] = [], meshes: string[] = []
  s.updateMatrixWorld(true)
  s.traverse((o: any) => {
    if (!o.isMesh || !o.userData?.gladeGround || !o.visible) return
    const pos = o.geometry.attributes.position, e = o.matrixWorld.elements, idx = o.geometry.index
    meshes.push(`${pos.count}v id${o.id}${e.every((v: number, i: number) => v === (i % 5 === 0 ? 1 : 0)) ? '' : ' M[' + Array.from(e).map((v: number) => +v.toFixed(3)).join(',') + ']'}${o.material?.uuid ? ' mat' + o.material.uuid.slice(0, 4) : ''}`)
    const n = idx ? idx.count : pos.count
    const V = (k: number) => { const i = idx ? idx.getX(k) : k, x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i)
      return [Math.fround(e[0] * x + e[4] * y + e[8] * z + e[12]), Math.fround(e[1] * x + e[5] * y + e[9] * z + e[13]), Math.fround(e[2] * x + e[6] * y + e[10] * z + e[14])] }
    for (let k = 0; k < n; k += 3) { const a = V(k), b = V(k + 1), c = V(k + 2)
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2]
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, L = Math.hypot(nx, ny, nz) || 1
      if (Math.abs(ny) / L < 0.3) continue   // a skirt
      tris.push([...a, ...b, ...c, o.id]) }
  })
  const key = (x: number, z: number, t: number) => `${Math.round(x / t)},${Math.round(z / t)}`
  const exact = new Map<string, number>(), loose = new Map<string, number>()
  const ek = (a: number[], b: number[], t: number) => { const ka = t ? key(a[0], a[2], t) : `${a[0]},${a[1]},${a[2]}`, kb = t ? key(b[0], b[2], t) : `${b[0]},${b[1]},${b[2]}`; return ka < kb ? ka + '|' + kb : kb + '|' + ka }
  for (const t of tris) { const P = [[t[0], t[1], t[2]], [t[3], t[4], t[5]], [t[6], t[7], t[8]]]
    for (const [i, j] of [[0, 1], [1, 2], [2, 0]]) { const k1 = ek(P[i], P[j], 0), k2 = ek(P[i], P[j], 0.01); exact.set(k1, (exact.get(k1) ?? 0) + 1); loose.set(k2, (loose.get(k2) ?? 0) + 1) } }
  // cover test: a grid of triangles by xz
  const G = 8, grid = new Map<string, number[]>()
  tris.forEach((t, k) => { const xs = [t[0], t[3], t[6]], zs = [t[2], t[5], t[8]]
    for (let gx = Math.floor(Math.min(...xs) / G); gx <= Math.floor(Math.max(...xs) / G); gx++) for (let gz = Math.floor(Math.min(...zs) / G); gz <= Math.floor(Math.max(...zs) / G); gz++) { const kk = `${gx},${gz}`; if (!grid.has(kk)) grid.set(kk, []); grid.get(kk)!.push(k) } })
  const covered = (x: number, z: number) => (grid.get(`${Math.floor(x / G)},${Math.floor(z / G)}`) ?? []).some(k => { const t = tris[k]
    const d = (x1: number, z1: number, x2: number, z2: number) => (x - x2) * (z1 - z2) - (x1 - x2) * (z - z2)
    const d1 = d(t[0], t[2], t[3], t[5]), d2 = d(t[3], t[5], t[6], t[8]), d3 = d(t[6], t[8], t[0], t[2])
    return !((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0)) })
  const cracks: any[] = []; let exactBoundary = 0, nearMiss = 0
  for (const t of tris) { const P = [[t[0], t[1], t[2]], [t[3], t[4], t[5]], [t[6], t[7], t[8]]]
    for (const [i, j] of [[0, 1], [1, 2], [2, 0]]) {
      if (exact.get(ek(P[i], P[j], 0)) !== 1) continue
      exactBoundary++
      const a = P[i], b = P[j], mx = (a[0] + b[0]) / 2, mz = (a[2] + b[2]) / 2, dx = b[0] - a[0], dz = b[2] - a[2], L = Math.hypot(dx, dz) || 1
      const both = covered(mx - dz / L * 0.3, mz + dx / L * 0.3) && covered(mx + dz / L * 0.3, mz - dx / L * 0.3)
      if (!both) continue
      const lm = loose.get(ek(a, b, 0.01)) ?? 0
      if (lm >= 2) nearMiss++
      if (cracks.length < 30) cracks.push({ a: a.map(v => +v.toFixed(4)), b: b.map(v => +v.toFixed(4)), mesh: t[9], looseMatch: lm })
      else cracks.length < 31 && cracks.push('...')
    } }
  let overlap = 0; const ov: any[] = []
  tris.forEach((t, k) => { const x = (t[0] + t[3] + t[6]) / 3, z = (t[2] + t[5] + t[8]) / 3, y = (t[1] + t[4] + t[7]) / 3
    const hit = (grid.get(`${Math.floor(x / G)},${Math.floor(z / G)}`) ?? []).filter(j => { if (j === k) return false; const u = tris[j]
      const d = (x1: number, z1: number, x2: number, z2: number) => (x - x2) * (z1 - z2) - (x1 - x2) * (z - z2)
      const d1 = d(u[0], u[2], u[3], u[5]), d2 = d(u[3], u[5], u[6], u[8]), d3 = d(u[6], u[8], u[0], u[2])
      return !((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0)) })
    if (hit.length) { overlap++; if (ov.length < 8) ov.push({ at: [+x.toFixed(1), +y.toFixed(2), +z.toFixed(1)], mesh: t[9], others: hit.map(j => [tris[j][9], +((tris[j][1] + tris[j][4] + tris[j][7]) / 3).toFixed(2)]) }) } })
  return { overlap, ov, meshes, tris: tris.length, exactBoundary, interiorUnshared: cracks.length, nearMiss, cracks, all: tris }
})
const TR = r.all as number[][]; delete (r as any).all
// --undercheck M193 s5: is the underlay ever ABOVE (or within a few mm of) the top surface? Every underlay vertex, edge midpoint and
// centroid (f32 world, read from the drawn meshes tagged groundUnderlay) against the top triangle under it: margin = top y - underlay y,
// which must be ~UNDERLAY_DROP everywhere (a stale underlay built before a later lift/sink of the ground would show here).
if (process.argv.includes('--undercheck')) {
  const U: number[][] = await p.evaluate(() => { const pr = (window as any).__probe; let s: any = null, best = -1
    for (const sc of pr.scenes) { let n = 0; sc.traverse(() => n++); if (n > best) { best = n; s = sc } }
    s.updateMatrixWorld(true); const out: number[][] = []
    s.traverse((o: any) => { if (!o.isMesh || !o.userData?.groundUnderlay) return; const pos = o.geometry.attributes.position, e = o.matrixWorld.elements
      for (let i = 0; i + 2 < pos.count; i += 3) { const t: number[] = []
        for (let j = 0; j < 3; j++) { const x = pos.getX(i + j), y = pos.getY(i + j), z = pos.getZ(i + j); t.push(Math.fround(e[0] * x + e[4] * y + e[8] * z + e[12]), Math.fround(e[1] * x + e[5] * y + e[9] * z + e[13]), Math.fround(e[2] * x + e[6] * y + e[10] * z + e[14])) }
        out.push(t) } })
    return out })
  const G = 4, grid = new Map<string, number[]>()
  TR.forEach((t, k) => { const xs = [t[0], t[3], t[6]], zs = [t[2], t[5], t[8]]
    for (let gx = Math.floor(Math.min(...xs) / G); gx <= Math.floor(Math.max(...xs) / G); gx++) for (let gz = Math.floor(Math.min(...zs) / G); gz <= Math.floor(Math.max(...zs) / G); gz++) { const kk = `${gx},${gz}`; if (!grid.has(kk)) grid.set(kk, []); grid.get(kk)!.push(k) } })
  const topY = (x: number, z: number) => { let lo = Infinity
    for (const k of grid.get(`${Math.floor(x / G)},${Math.floor(z / G)}`) ?? []) { const t = TR[k]
      const d = (t[5] - t[8]) * (t[0] - t[6]) + (t[6] - t[3]) * (t[2] - t[8]); if (!d) continue
      const l1 = ((t[5] - t[8]) * (x - t[6]) + (t[6] - t[3]) * (z - t[8])) / d, l2 = ((t[8] - t[2]) * (x - t[6]) + (t[0] - t[6]) * (z - t[8])) / d, l3 = 1 - l1 - l2
      if (l1 < -1e-6 || l2 < -1e-6 || l3 < -1e-6) continue
      lo = Math.min(lo, l1 * t[1] + l2 * t[4] + l3 * t[7]) }
    return lo }
  let n = 0, bad = 0, none = 0, minM = Infinity; const worst: number[][] = []
  for (const t of U) { const P = [[t[0], t[1], t[2]], [t[3], t[4], t[5]], [t[6], t[7], t[8]]]
    const S = [...P, ...[[0, 1], [1, 2], [2, 0]].map(([i, j]) => P[i].map((v, k) => (v + P[j][k]) / 2)), [0, 1, 2].map(k => (P[0][k] + P[1][k] + P[2][k]) / 3)]
    for (const q of S) { n++; const ty = topY(q[0], q[2]); if (!Number.isFinite(ty)) { none++; continue }
      const m = ty - q[1]; if (m < minM) minM = m
      if (m < 0.1) { bad++; if (worst.length < 12) worst.push([+q[0].toFixed(2), +q[1].toFixed(3), +q[2].toFixed(2), +m.toFixed(4)]) } } }
  console.log(`UNDERCHECK: ${U.length} underlay tris, ${n} points; margin (top y - underlay y) min ${minM.toFixed(4)} m; ${bad} points under 0.10 m; ${none} with no top tri over them`)
  if (worst.length) console.log('  worst [x,y,z,margin]', JSON.stringify(worst))
}
// --near=x,z,r: every ground triangle (skirts too) with a vertex within r m of x,z, f32 world, to read a hole the sweep located
const NR = process.argv.find(a => a.startsWith('--near='))
if (NR) { const [nx, nz, rr] = NR.slice(7).split(',').map(Number)
  console.log('NEAR', JSON.stringify(await p.evaluate((nx: number, nz: number, rr: number) => {
    const pr = (window as any).__probe; let s: any = null, best = -1
    for (const sc of pr.scenes) { let n = 0; sc.traverse(() => n++); if (n > best) { best = n; s = sc } }
    const out: any[] = []; s.traverse((o: any) => { if (!o.isMesh || !o.userData?.gladeGround || !o.visible) return
      const pos = o.geometry.attributes.position, idx = o.geometry.index, n = idx ? idx.count : pos.count
      for (let k = 0; k < n; k += 3) { const v = [0, 1, 2].map(j => { const i = idx ? idx.getX(k + j) : k + j; return [pos.getX(i), pos.getY(i), pos.getZ(i)] })
        if (v.some(q => Math.hypot(q[0] - nx, q[2] - nz) <= rr)) out.push([o.id, ...v.flat().map(x => Math.fround(x))]) } })
    return out }, nx, nz, rr))) }
if (process.argv.includes('--dump')) console.log('DUMP', JSON.stringify(await p.evaluate(() => {
  const pr = (window as any).__probe; let s: any = null, best = -1
  for (const sc of pr.scenes) { let n = 0; sc.traverse(() => n++); if (n > best) { best = n; s = sc } }
  const T = (window as any).THREE_ ?? null, out: any[] = []
  s.traverse((o: any) => { if (!o.isMesh || !o.visible) return; let vis = true; for (let q = o; q; q = q.parent) if (!q.visible) vis = false; if (!vis) return
    const g = o.geometry; g.computeBoundingBox(); const b = g.boundingBox.clone().applyMatrix4(o.matrixWorld)
    const m = Array.isArray(o.material) ? o.material[0] : o.material, c = m?.color
    out.push({ id: o.id, n: o.name || g.type, inst: o.isInstancedMesh ? o.count : 0, col: c ? c.getHexString() : '-', op: m?.transparent ? +m.opacity.toFixed(2) : 1, mt: m?.type, ro: o.renderOrder,
      bb: [b.min.x, b.min.y, b.min.z, b.max.x, b.max.y, b.max.z].map((v: number) => +v.toFixed(1)) }) })
  return out
})))
console.log(JSON.stringify(r, null, 0).slice(0, 3000))
if (process.env.M193_MUTATE) { const id = TR[0][9]; for (const t of TR) if (t[9] === id) { t[0] += 1e-3; t[3] += 1e-3; t[6] += 1e-3 } }   // mutation: one ground mesh 1 mm east = a N-S crack on its west side
const scan = scanGaps(TR)
console.log(`N-S (gap along x, constant-x crack): ${scan.ns.length} gaps · E-W: ${scan.ew.length} · vertical steps > 1 mm: ${scan.steps.length}`)
for (const g of [...scan.ns.slice(0, 8), ...scan.ew.slice(0, 4), ...scan.steps.slice(0, 6)]) console.log('  ', JSON.stringify(g))
// --shots=x,z,yaw,pitch,lift;...  raised-eye screenshots (keeper pinned `lift` m over the ground = a jump's apex) to SHOTS_DIR
const SH = process.argv.find(a => a.startsWith('--shots='))
if (SH) { const dir = process.env.SHOTS_DIR ?? '/tmp'; let k = 0
  await p.setViewport({ width: 1280, height: 800 })
  for (const spec of SH.slice(8).split(';')) { const [x, z, yaw, pitch, lift] = spec.split(',').map(Number)
    await p.evaluate((x, z, yaw, pitch, lift) => { const A = (window as any).__ather, g = A.ground(x, z); A.pin(false); A.tp(x, z, yaw, g + lift); A.pin(true); A.look(yaw, pitch) }, x, z, yaw, pitch, lift)
    await sleep(2500)
    const f = `${dir}/shot-${k++}_${x}_${z}_${yaw}_${pitch}_${lift}.png`; await p.screenshot({ path: f }); console.log('shot', f) } }
// --idpass=x,z,yaw,pitch,lift;...  M193b: the scene drawn from that eye TWICE straight off the renderer (no HUD, no overlay): as is,
// and with every mesh in a flat unique colour (no fog, no tone map) + a legend, so a thin line on the ground names its mesh.
const IDP = process.argv.find(a => a.startsWith('--idpass='))
if (IDP) { const dir = process.env.SHOTS_DIR ?? '/tmp'; let k = 0
  for (const spec of IDP.slice(9).split(';')) { const [x, z, yaw, pitch, lift] = spec.split(',').map(Number)
    const res = await p.evaluate(async (x, z, yaw, pitch, lift) => {
      const pr = (window as any).__probe, r = pr.renderers[pr.renderers.length - 1]; let s: any = null, best = -1
      for (const sc of pr.scenes) { let n = 0; sc.traverse(() => n++); if (n > best) { best = n; s = sc } }
      const A = (window as any).__ather, g = A.ground(x, z); A.pin(false); A.tp(x, z, yaw, g + lift); A.pin(true); A.look(yaw, pitch)
      let cam: any = null; const orig = r.render; r.render = function (sc: any, c: any) { cam = c; return orig.call(this, sc, c) }
      for (let i = 0; i < 40 && !cam; i++) await new Promise(f => setTimeout(f, 50)); r.render = orig
      await new Promise(f => setTimeout(f, 2000))
      const c = cam.clone(); c.position.set(x, g + lift + 1.6, z); c.rotation.set(pitch, yaw, 0, 'YXZ'); c.updateMatrixWorld(true)
      r.render(s, c); const plain = r.domElement.toDataURL('image/png')
      let Basic: any = null; s.traverse((o: any) => { if (!Basic && o.isMesh && o.material?.type === 'MeshBasicMaterial') Basic = o.material.constructor })
      const swaps: [any, any][] = [], legend: Record<string, string> = {}, hid: any[] = []; let i = 0
      s.traverse((o: any) => {
        if ((o.isPoints || o.isLine || o.isSprite) && o.visible) { o.visible = false; hid.push(o); return }
        if (!o.isMesh) return
        i++; const col = ((i * 2654435761) >>> 8) & 0xffffff | 0x101010
        const m = new Basic({ color: col, fog: false, toneMapped: false, side: Array.isArray(o.material) ? 2 : o.material.side })
        legend[col.toString(16).padStart(6, '0')] = `${o.id} ${o.name || o.geometry.type}${o.userData?.gladeGround ? ' GROUND' : ''}${o.isInstancedMesh ? ' x' + o.count : ''} ${Array.isArray(o.material) ? 'multi' : o.material.type}`
        swaps.push([o, o.material]); o.material = m })
      const bg = s.background, fog = s.fog, cs = r.outputColorSpace, tm = r.toneMapping; s.background = null; s.fog = null; r.toneMapping = 0
      const cc = r.getClearColor(new (new Basic()).color.constructor()), ca = r.getClearAlpha(); r.setClearColor(0xff00ff, 1)
      r.render(s, c); const id = r.domElement.toDataURL('image/png')
      for (const [o, m] of swaps) { o.material.dispose(); o.material = m } for (const o of hid) o.visible = true
      s.background = bg; s.fog = fog; r.outputColorSpace = cs; r.toneMapping = tm; r.setClearColor(cc, ca)
      return { plain, id, legend }
    }, x, z, yaw, pitch, lift)
    const { writeFileSync } = await import('node:fs'), b = `${dir}/id-${k++}_${x}_${z}_${yaw}_${pitch}_${lift}`
    writeFileSync(`${b}-plain.png`, Buffer.from(res.plain.split(',')[1], 'base64')); writeFileSync(`${b}-id.png`, Buffer.from(res.id.split(',')[1], 'base64'))
    writeFileSync(`${b}-legend.json`, JSON.stringify(res.legend)); console.log('idpass', b) } }
// --sweep[=step] M193c (Alex 12-02: 'one more crack, seen only at JUMP HEIGHT'): walk a grid over every non-meadow ground piece
// (own island + mates) plus a ring of meadow round it, and from each spot draw the ground from the jump arc's eyes (LIFTS m over
// the ground, default mid-arc 0.6, apex 1.24, 1.6, double-jump 2.2; 4 headings; level and looking down) straight off the renderer
// with ONLY the ground meshes, clear = magenta. A crack = a magenta pixel with ground 1..3 px on BOTH sides (up/down or left/right),
// i.e. background showing through a seam inside the ground's footprint. Frames with any are written to SHOTS_DIR as sweep-*.png.
const SW = process.argv.find(a => a.startsWith('--sweep'))
let sweep: { eyes: number; px: number; hits: { at: number[]; px: number; f: string }[] } | null = null
if (SW) { const step = +(SW.split('=')[1] ?? 8), LIFTS = (process.env.LIFTS ?? '0.6,1.24,1.6,2.2').split(',').map(Number), dir = process.env.SHOTS_DIR ?? '/tmp'
  await p.setViewport({ width: 1280, height: 800 }); await sleep(1500)
  const pts = await p.evaluate((step: number, mut: number, only: string) => {
    const pr = (window as any).__probe; let s: any = null, best = -1
    for (const sc of pr.scenes) { let n = 0; sc.traverse(() => n++); if (n > best) { best = n; s = sc } }
    const boxes: number[][] = []; let big = -1, bi = -1
    s.traverse((o: any) => { if (!o.isMesh || !o.userData?.gladeGround || !o.visible) return; o.geometry.computeBoundingBox(); const b = o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld)
      const a = (b.max.x - b.min.x) * (b.max.z - b.min.z); boxes.push([b.min.x, b.min.z, b.max.x, b.max.z]); if (a > big) { big = a; bi = boxes.length - 1 } })
    // SWEEP_MUTATE=<m>: the mutation leg, the first non-meadow ground piece moved that far east in the live scene (a N-S crack on its west side)
    if (mut) { let k = -1; s.traverse((o: any) => { if (o.isMesh && o.userData?.gladeGround && o.visible) { k++; if (k === (bi === 0 ? 1 : 0)) { o.position.x += mut; o.updateMatrixWorld(true) } } }) }
    const isl = boxes.filter((_, i) => i !== bi), x0 = Math.min(...isl.map(b => b[0])) - 12, z0 = Math.min(...isl.map(b => b[1])) - 12, x1 = Math.max(...isl.map(b => b[2])) + 12, z1 = Math.max(...isl.map(b => b[3])) + 12
    const out: number[][] = []; for (let x = x0; x <= x1; x += step) for (let z = z0; z <= z1; z += step) out.push([+x.toFixed(2), +z.toFixed(2)])
    if (only) { const [ox, oz, r] = only.split(',').map(Number); out.splice(0, out.length, ...out.filter(([x, z]) => Math.hypot(x - ox, z - oz) <= r)) }
    return { out, isl: isl.map(b => b.map(v => +v.toFixed(1))) }
  }, step, +(process.env.SWEEP_MUTATE ?? 0), process.env.SWEEP_ONLY ?? '')
  console.log(`sweep: ${pts.out.length} spots over islands ${JSON.stringify(pts.isl)} x lifts ${LIFTS} x 4 headings x 2 pitches`)
  sweep = { eyes: 0, px: 0, hits: [] }
  for (const [x, z] of pts.out) {
    const res = await p.evaluate(async (x: number, z: number, LIFTS: number[]) => {
      const pr = (window as any).__probe, r = pr.renderers[pr.renderers.length - 1]; let s: any = null, best = -1
      for (const sc of pr.scenes) { let n = 0; sc.traverse(() => n++); if (n > best) { best = n; s = sc } }
      const A = (window as any).__ather, g = A.ground(x, z); A.pin(false); A.tp(x, z, 0, g + 1.2); A.pin(true)
      let cam: any = null; const orig = r.render; r.render = function (sc: any, c: any) { cam = c; return orig.call(this, sc, c) }
      for (let i = 0; i < 40 && !cam; i++) await new Promise(f => setTimeout(f, 50)); r.render = orig
      await new Promise(f => setTimeout(f, 300))
      const hid: any[] = []; s.traverse((o: any) => { if (o.visible && (o.isMesh || o.isPoints || o.isLine || o.isSprite) && !o.userData?.gladeGround) { o.visible = false; hid.push(o) } })
      let Basic: any = null, Col: any = null; s.traverse((o: any) => { if (!Basic && o.isMesh && o.material?.type === 'MeshBasicMaterial') Basic = o.material.constructor; if (!Col && o.material?.color) Col = o.material.color.constructor })
      const swaps: [any, any][] = []; s.traverse((o: any) => { if (o.isMesh && o.userData?.gladeGround) { swaps.push([o, o.material]); o.material = new Basic({ color: 0x00ff00, fog: false, toneMapped: false, side: Array.isArray(o.material) ? 2 : o.material.side }) } })
      const bg = s.background, fog = s.fog, tm = r.toneMapping, cs = r.outputColorSpace; s.background = null; s.fog = null; r.toneMapping = 0
      const cc = r.getClearColor(new Col()), ca = r.getClearAlpha()
      r.setClearColor(0xff00ff, 1)
      const gl = r.getContext(), W = gl.drawingBufferWidth, H = gl.drawingBufferHeight, buf = new Uint8Array(W * H * 4), out: any[] = []; let eyes = 0
      for (const lift of LIFTS) for (const yaw of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) for (const pitch of [-0.12, -0.45]) {
        const c = cam.clone(); c.position.set(x, g + lift + 1.6, z); c.rotation.set(pitch, yaw, 0, 'YXZ'); c.updateMatrixWorld(true)
        r.render(s, c); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, buf); eyes++
        const M = (i: number) => buf[i * 4] > 16   // flat green ground: any red = background showing in that pixel (also a partial, anti-aliased one)
        let n = 0; const P: number[] = []
        for (let y = 3; y < H - 3; y++) for (let xx = 3; xx < W - 3; xx++) { const i = y * W + xx; if (!M(i)) continue
          let up = 0, dn = 0, lf = 0, rt = 0
          for (let d = 1; d <= 3; d++) { if (!up && !M(i + d * W)) up = d; if (!dn && !M(i - d * W)) dn = d; if (!lf && !M(i - d)) lf = d; if (!rt && !M(i + d)) rt = d }
          // inside the ground, not a notch in the far silhouette: ground again 8 and 16 px further up the screen
          if (((up && dn && up + dn <= 4) || (lf && rt && lf + rt <= 4)) && y + 16 < H && !M(i + 8 * W) && !M(i + 16 * W)) { n++; if (P.length < 8) P.push(xx, H - 1 - y) } }
        // where it lies: the ray through the first hit pixel, marched to the ground (A.ground) = the world spot of the hole
        const wp: number[] = []; for (let h = 0; h < Math.min(P.length, 8); h += 2) { const V = c.position.constructor, d = new V((P[h] + 0.5) / W * 2 - 1, -((P[h + 1] + 0.5) / H * 2 - 1), 0.5).unproject(c).sub(c.position).normalize()
          for (let t = 0.5; t < 400; t += 0.05) { const px = c.position.x + d.x * t, py = c.position.y + d.y * t, pz = c.position.z + d.z * t; if (py <= A.ground(px, pz)) { wp.push(+px.toFixed(2), +py.toFixed(2), +pz.toFixed(2)); break } } }
        if (n) out.push({ lift, yaw: +yaw.toFixed(2), pitch, n, P, wp, png: n ? r.domElement.toDataURL('image/png') : null })
      }
      for (const o of hid) o.visible = true
      for (const [o, m] of swaps) { o.material.dispose(); o.material = m }
      s.background = bg; s.fog = fog; r.toneMapping = tm; r.outputColorSpace = cs; r.setClearColor(cc, ca)
      return { eyes, out }
    }, x, z, LIFTS)
    sweep.eyes += res.eyes
    for (const h of res.out) { sweep.px += h.n; const f = `${dir}/sweep-${x}_${z}_${h.lift}_${h.yaw}_${h.pitch}.png`
      if (h.png && sweep.hits.length < 40) (await import('node:fs')).writeFileSync(f, Buffer.from(h.png.split(',')[1], 'base64'))
      sweep.hits.push({ at: [x, z, h.lift, h.yaw, h.pitch], px: h.n, f }); console.log('  crack px', h.n, 'world', JSON.stringify(h.wp), 'at', x, z, 'lift', h.lift, 'yaw', h.yaw, 'pitch', h.pitch, 'first', JSON.stringify(h.P), f) } }
  console.log(`sweep: ${sweep.eyes} eyes, ${sweep.px} crack px in ${sweep.hits.length} frames`) }
// --fullsweep[=step] M193 s3 (Alex 12-06 eve: 'still there, green now' = the underlay shows through, so the TOP surface really
// opens): the earlier sweep was blind to that by construction: it HID every non-ground mesh and SWAPPED the ground's real material
// for a flat one, so a hole made by the real ground shader or by anything else in the scene could never show. This one draws the
// WHOLE scene as the game does (real materials, props, overlays, underlay) from eye height (+1.6 m) at 8 headings x 2 near-level
// pitches over a grid, with ?seamdebug=1 (clear colour, sky dome and underlay all magenta), and counts magenta pixels ENCLOSED by
// non-magenta ones (a line through the grass, not the sky over the horizon). FS_LIFTS=0,0.9 adds raised eyes (a jump).
const FSW = process.argv.find(a => a.startsWith('--fullsweep'))
let fsweep: { eyes: number; px: number; hits: { at: number[]; px: number; wp: number[] }[] } | null = null
if (FSW) { const step = +(FSW.split('=')[1] ?? 16), dir = process.env.SHOTS_DIR ?? '/tmp', _mk = (await import('node:fs')).mkdirSync(process.env.SHOTS_DIR ?? '/tmp', { recursive: true }), LIFTS = (process.env.FS_LIFTS ?? '0').split(',').map(Number)
  if (!q.includes('seamdebug=1')) throw new Error('--fullsweep needs &seamdebug=1 in the query (magenta = whatever lies under the top surface)')
  await p.setViewport({ width: 1280, height: 800 }); await sleep(1500)
  // M193 s6: --hours=9,17 = the same sweep again after a reload at each extra hour (sun-shadow box edge at other sun angles);
  // --fsheads=N headings (default 8), --fspitches=a,b,.. (default -0.04,-0.16; + = looking up); --fsrows = also look for a THIN
  // SCREEN-ROW LINE on the ground (a 1-px row brighter/darker than the rows above AND below over a long dashed run, or a row whose
  // mean over the whole width departs from its neighbours): Alex's 12-06 photo is a straight line across the view, which a crack
  // filled by the underlay (no magenta) never trips. --fsrowmutate paints a synthetic dashed 1-px line into every base frame's
  // pixels before the row test, to prove the detector sees one.
  const HOURS = [process.env.HOUR ?? '14', ...(process.env.FS_HOURS ?? '').split(',').filter(Boolean)]
  const HEADS = +(process.env.FS_HEADS ?? 8), PITCHES = (process.env.FS_PITCHES ?? '-0.04,-0.16').split(',').map(Number)
  const ROWS = process.argv.includes('--fsrows'), ROWMUT = process.argv.includes('--fsrowmutate')
  fsweep = { eyes: 0, px: 0, hits: [] }; let saved = 0; const rowTot = { eyes: 0, frames: 0, lines: 0, mutSeen: 0 }; const rowHits: string[] = []
  for (const [hi, hour] of HOURS.entries()) {
  if (hi) { await p.goto(`${url}/shimmer/open/ather?spine=0&hour=${hour}${q}`, { waitUntil: 'load', timeout: 300000 })
    await p.waitForFunction(() => !!(window as any).__ather?.state && !!(window as any).__green, { timeout: 300000, polling: 1000 }); await sleep(4000) }
  console.log(`== hour ${hour}`)
  const pts = await p.evaluate((step: number, only: string) => {
    const pr = (window as any).__probe; let s: any = null, best = -1
    for (const sc of pr.scenes) { let n = 0; sc.traverse(() => n++); if (n > best) { best = n; s = sc } }
    const boxes: number[][] = []; let big = -1, bi = -1
    s.traverse((o: any) => { if (!o.isMesh || !o.userData?.gladeGround || !o.visible) return; o.geometry.computeBoundingBox(); const b = o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld)
      const a = (b.max.x - b.min.x) * (b.max.z - b.min.z); boxes.push([b.min.x, b.min.z, b.max.x, b.max.z]); if (a > big) { big = a; bi = boxes.length - 1 } })
    const isl = boxes.length > 1 ? boxes.filter((_, i) => i !== bi) : boxes
    const x0 = Math.min(...isl.map(b => b[0])) + 8, z0 = Math.min(...isl.map(b => b[1])) + 8, x1 = Math.max(...isl.map(b => b[2])) - 8, z1 = Math.max(...isl.map(b => b[3])) - 8
    let out: number[][] = []; for (let x = x0; x <= x1; x += step) for (let z = z0; z <= z1; z += step) out.push([+x.toFixed(2), +z.toFixed(2)])
    if (only) { const [ox, oz, r] = only.split(',').map(Number); out = out.filter(([x, z]) => Math.hypot(x - ox, z - oz) <= r) }
    const A = (window as any).__ather; out = out.filter(([x, z]) => Number.isFinite(A.ground(x, z)))
    return out
  }, step, process.env.SWEEP_ONLY ?? '')
  console.log(`fullsweep: ${pts.length} spots x lifts ${LIFTS} x ${HEADS} headings x pitches ${PITCHES}, whole scene, real materials, maxd ${process.env.FS_MAXD ?? 120}`)
  // M193 s5 (--fsvariants=base,rt0,rt4,near05,under0): each eye rendered once per GPU variant, holes counted per variant.
  //   base = the game's own default framebuffer (antialias:true); rt0 / rt4 = an offscreen target with 0 / 4 MSAA samples and its
  //   own 24-bit depth (MSAA off vs on, same GPU, no rebuild); near05 = camera near 0.05 -> 0.5 (10x depth precision at range);
  //   under0 = the underlay hidden; top0 = ONLY the ground meshes drawn (real material) on the magenta clear: a hole there is a true
  //   coverage gap in the top surface; gu = ground + underlay only; front = the debug underlay FrontSide like the shipped one. Flags compose with '+' (rt0+top0). Each frame also logs, per variant, the RGBA at the first
  //   pixel the FIRST variant flagged, so a variant that hides a hole says what it shows there instead.
  const VARS = (process.env.FS_VARIANTS ?? 'base').split(',')
  const SC = process.argv.includes('--samplecast')
  console.log('GLINFO', JSON.stringify(await p.evaluate(() => { const pr = (window as any).__probe, r = pr.renderers[pr.renderers.length - 1], gl = r.getContext()
    const dbg = gl.getExtension('WEBGL_debug_renderer_info')
    return { renderer: dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER), attrs: gl.getContextAttributes(), SAMPLES: gl.getParameter(gl.SAMPLES), SAMPLE_BUFFERS: gl.getParameter(gl.SAMPLE_BUFFERS), DEPTH_BITS: gl.getParameter(gl.DEPTH_BITS), STENCIL_BITS: gl.getParameter(gl.STENCIL_BITS), MAX_SAMPLES: gl.getParameter(gl.MAX_SAMPLES), vis: document.visibilityState, logDepth: !!r.capabilities?.logarithmicDepthBuffer, reversedDepth: !!r.capabilities?.reversedDepthBuffer, dpr: r.getPixelRatio(), W: gl.drawingBufferWidth, H: gl.drawingBufferHeight } })))
  const byV: Record<string, { eyes: number; px: number; frames: number }> = Object.fromEntries(VARS.map(v => [v, { eyes: 0, px: 0, frames: 0 }]))
  for (const [x, z] of pts) {
    const res = await p.evaluate(async (x: number, z: number, LIFTS: number[], MAXD: number, VARS: string[], SC: boolean, SAVEALL: boolean, HEADS: number, PITCHES: number[], ROWS: boolean, ROWMUT: boolean) => {
      const pr = (window as any).__probe, r = pr.renderers[pr.renderers.length - 1]; let s: any = null, best = -1
      for (const sc of pr.scenes) { let n = 0; sc.traverse(() => n++); if (n > best) { best = n; s = sc } }
      const A = (window as any).__ather, g = A.ground(x, z); A.pin(false); A.tp(x, z, 0, g); A.pin(true)
      let cam: any = null; const orig = r.render; r.render = function (sc: any, c: any) { cam = c; return orig.call(this, sc, c) }
      for (let i = 0; i < 40 && !cam; i++) await new Promise(f => setTimeout(f, 50)); r.render = orig
      await new Promise(f => setTimeout(f, 400))
      const gl = r.getContext(), W = gl.drawingBufferWidth, H = gl.drawingBufferHeight, buf = new Uint8Array(W * H * 4), out: any[] = []; let eyes = 0
      const w = window as any
      if (!w.__m193rt && VARS.some(v => v.startsWith('rt'))) { let RT: any = null; s.traverse((o: any) => { if (!RT && o.isLight && o.shadow?.map) RT = o.shadow.map.constructor })
        w.__m193rt = RT ? { rt0: new RT(W, H, { samples: 0 }), rt4: new RT(W, H, { samples: 4 }) } : 'none' }
      const unders: any[] = [], others: any[] = []; s.traverse((o: any) => { if (o.isMesh && o.userData?.groundUnderlay) unders.push(o)
        else if ((o.isMesh || o.isPoints || o.isLine || o.isSprite) && !o.userData?.gladeGround && o.visible) others.push(o) })
      const M = (i: number) => buf[i * 4] - buf[i * 4 + 1] > 50 && buf[i * 4 + 2] - buf[i * 4 + 1] > 50   // magenta, a partial (MSAA-blended) one too
      const count = (c: any) => {
        let n = 0; const P: number[] = [], wp: number[] = []
        for (let y = 3; y < H - 20; y++) for (let xx = 3; xx < W - 3; xx++) { const i = y * W + xx; if (!M(i)) continue
          let up = 0, dn = 0
          for (let d = 1; d <= 3; d++) { if (!up && !M(i + d * W)) up = d; if (!dn && !M(i - d * W)) dn = d }
          if (!(up && dn && up + dn <= 4 && !M(i + 8 * W) && !M(i + 16 * W))) continue
          // only a hole IN the near ground counts: the ray through the pixel meets the ground within MAXD m (the far horizon's
          // silhouette against the magenta sky, between hills and clouds, is not a hole)
          if (n >= 200) continue   // enough to call it
          const V = c.position.constructor, d = new V((xx + 0.5) / W * 2 - 1, (y + 0.5) / H * 2 - 1, 0.5).unproject(c).sub(c.position).normalize()
          let hit: number[] | null = null
          for (let t = 0.5; t < MAXD; t += 0.1) { const px = c.position.x + d.x * t, py = c.position.y + d.y * t, pz = c.position.z + d.z * t; const gy = A.ground(px, pz); if (Number.isFinite(gy) && py <= gy) { hit = [+px.toFixed(2), +py.toFixed(2), +pz.toFixed(2), +t.toFixed(1)]; break } }
          if (!hit) continue
          n++; if (P.length < 8) { P.push(xx, H - 1 - y); wp.push(...hit) } }
        return { n, P, wp } }
      // M193 s6 row-line test (see --fsrows): L = luma; a pixel is on a thin row line when it is brighter (or darker) than BOTH the
      // row above and below by > T while those two agree within T/2 (a line, not a step/edge); same-sign hits chain into a run
      // (gaps <= 4 px: tufts break a dashed line); a run of >= 30 hits spanning >= 60 px counts, and so does a row whose mean
      // thin-line response over >= half the width is > 3 (a faint full-width band). Only below-horizon, non-magenta pixels.
      const rowsTest = (c: any, mut: boolean) => {
        const L = new Float32Array(W * H); for (let i = 0; i < W * H; i++) L[i] = M(i) ? -999 : 0.299 * buf[i * 4] + 0.587 * buf[i * 4 + 1] + 0.114 * buf[i * 4 + 2]
        let my = -1
        // the synthetic line goes on the first row (from the bottom) whose ray meets level ground >= 40 m out (eye 1.6 m): mid-distance, like Alex's
        if (mut) { const V0 = c.position.constructor; for (let y = 0; y < H && my < 0; y++) { const d = new V0(0, (y + 0.5) / H * 2 - 1, 0.5).unproject(c).sub(c.position).normalize(); if (d.y < 0 && 1.6 / -d.y >= 40) my = y }
          if (my >= 0) for (let xx = Math.round(W * 0.1); xx < W * 0.9; xx++) if (xx % 16 < 12 && L[my * W + xx] > -999) L[my * W + xx] = Math.max(0, L[my * W + xx] - 24) }
        const V = c.position.constructor, lines: any[] = [], T = 8
        for (let y = 2; y < H - 3; y++) {
          const d = new V(0, (y + 0.5) / H * 2 - 1, 0.5).unproject(c).sub(c.position); if (d.y > -0.004) continue   // at/above the horizon
          let hits = 0, sg = 0, gap = 0, x0 = 0, best: any = null, sum = 0, cnt = 0
          const close = (xe: number) => { if (hits >= 30 && xe - x0 >= 60 && (!best || hits > best.hits)) best = { x0, x1: xe, hits, sg } }
          for (let xx = 3; xx < W - 3; xx++) { const i = y * W + xx, l = L[i], a = L[i - W], b = L[i + W]
            if (l < 0 || a < 0 || b < 0) { close(xx - gap); hits = sg = 0; gap = 0; continue }
            sum += l - (a + b) / 2; cnt++
            const t = Math.abs(a - b) < T / 2 ? (l - a > T && l - b > T ? 1 : a - l > T && b - l > T ? -1 : 0) : 0
            if (t && (t === sg || !hits)) { if (!hits) { x0 = xx; sg = t } hits++; gap = 0 }
            else if (hits && ++gap > 4) { close(xx - gap); hits = sg = 0; gap = 0 } }
          close(W - 3 - gap)
          const band = cnt > W * 0.5 && Math.abs(sum / cnt) > 3 ? +(sum / cnt).toFixed(2) : 0
          if (best || band) { const cx = best ? Math.round((best.x0 + best.x1) / 2) : W >> 1, dd = new V((cx + 0.5) / W * 2 - 1, (y + 0.5) / H * 2 - 1, 0.5).unproject(c).sub(c.position).normalize()
            let hit: number[] | null = null
            for (let t = 0.5; t < MAXD; t += 0.1) { const px = c.position.x + dd.x * t, py = c.position.y + dd.y * t, pz = c.position.z + dd.z * t; const gy = A.ground(px, pz); if (Number.isFinite(gy) && py <= gy) { hit = [+px.toFixed(1), +py.toFixed(1), +pz.toFixed(1), +t.toFixed(1)]; break } }
            if ((hit && hit[3] >= 15) || y === my) lines.push({ y: H - 1 - y, run: best ? [best.x0, best.x1, best.hits, best.sg] : null, band, wp: hit }) } }
        return { lines, mutSeen: mut ? lines.some(l => l.y === H - 1 - my && l.run) : false, mutY: H - 1 - my } }
      for (const lift of LIFTS) for (let h = 0; h < HEADS; h++) for (const pitch of PITCHES) {
        const yaw = h * 2 * Math.PI / HEADS; eyes++
        let first: number[] | null = null
        for (const v of VARS) {
          const F = new Set(v.split('+')), rtk = [...F].find(f => f.startsWith('rt'))
          const c = cam.clone(); c.position.set(x, g + lift + 1.6, z); c.rotation.set(pitch, yaw, 0, 'YXZ')
          if (F.has('near05')) { c.near = 0.5; c.updateProjectionMatrix() }
          c.updateMatrixWorld(true)
          if (F.has('under0') || F.has('top0')) unders.forEach(o => { o.visible = false })
          if (F.has('top0')) others.forEach(o => { o.visible = false })
          if (F.has('gu')) others.forEach(o => { o.visible = false })   // ground + underlay only
          const grounds: any[] = []; s.traverse((o: any) => { if (o.isMesh && o.userData?.gladeGround) grounds.push(o) })
          const gm0 = grounds.map(o => o.material); if (F.has('gbasic')) { const B = unders[0]?.material?.constructor; if (B) { const m = new B({ color: 0x33aa33 }); grounds.forEach(o => { o.material = m }) } }   // the ground drawn with a plain basic material (no custom shader)
          const po0 = unders.map(o => [o.material.polygonOffset, o.material.polygonOffsetFactor, o.material.polygonOffsetUnits]); const PO = [...F].find(f => /^upo\d+$/.test(f))
          if (PO) unders.forEach(o => { o.material.polygonOffset = true; o.material.polygonOffsetFactor = +PO.slice(3); o.material.polygonOffsetUnits = +PO.slice(3) })   // the underlay pushed back by a slope-scaled depth offset
          const side0 = unders.map(o => o.material.side); if (F.has('front')) unders.forEach(o => { o.material.side = 0 })   // the debug underlay is DoubleSide; the shipped one wears the ground's FrontSide
          const rt = rtk && w.__m193rt !== 'none' ? w.__m193rt[rtk] : null
          if (rtk && !rt) { out.push({ v, skip: 'no render-target class (no shadow-casting light)' }); continue }
          if (rt) { r.setRenderTarget(rt); r.clear(); r.render(s, c); r.readRenderTargetPixels(rt, 0, 0, W, H, buf); r.setRenderTarget(null) }
          else { r.render(s, c); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, buf) }
          unders.forEach((o, i) => { o.visible = true; o.material.side = side0[i]; [o.material.polygonOffset, o.material.polygonOffsetFactor, o.material.polygonOffsetUnits] = po0[i] }); grounds.forEach((o, i) => { o.material = gm0[i] }); if (F.has('top0') || F.has('gu')) others.forEach(o => { o.visible = true })
          const k = count(c)
          const rw = ROWS && v === VARS[0] && !rt ? rowsTest(c, ROWMUT) : null
          if (v === VARS[0] && k.n) first = [k.P[0], k.P[1]]
          // --samplecast: CPU ray casts (f64, Moller-Trumbore) through the centre + the 4 standard 4x MSAA sample offsets of that pixel,
          // against every ground (top) and underlay triangle: which surface does each sample's ray meet first, and how far apart are they?
          if (v === VARS[0] && k.n && SC) { const V = c.position.constructor, [px, py] = first!, cast: any[] = []
            const meshes: any[] = []; s.traverse((o: any) => { if (o.isMesh && (o.userData?.gladeGround || o.userData?.groundUnderlay)) meshes.push(o) })
            for (const [ox, oy] of [[0, 0], [-2 / 16, -6 / 16], [6 / 16, -2 / 16], [-6 / 16, 2 / 16], [2 / 16, 6 / 16]]) {
              const d = new V((px + 0.5 + ox) / W * 2 - 1, -((py + 0.5 + oy) / H * 2 - 1), 0.5).unproject(c).sub(c.position).normalize(), O = c.position
              const best: any = { top: [Infinity, -1], under: [Infinity, -1] }
              for (const o of meshes) { const pos = o.geometry.attributes.position, idx = o.geometry.index, n = idx ? idx.count : pos.count, kind = o.userData?.groundUnderlay ? 'under' : 'top'
                for (let t = 0; t < n; t += 3) { const P = [0, 1, 2].map(j => { const i = idx ? idx.getX(t + j) : t + j; return [pos.getX(i), pos.getY(i), pos.getZ(i)] })
                  const e1 = [P[1][0] - P[0][0], P[1][1] - P[0][1], P[1][2] - P[0][2]], e2 = [P[2][0] - P[0][0], P[2][1] - P[0][1], P[2][2] - P[0][2]]
                  const h = [d.y * e2[2] - d.z * e2[1], d.z * e2[0] - d.x * e2[2], d.x * e2[1] - d.y * e2[0]], a = e1[0] * h[0] + e1[1] * h[1] + e1[2] * h[2]
                  if (Math.abs(a) < 1e-12) continue
                  const f = 1 / a, sv = [O.x - P[0][0], O.y - P[0][1], O.z - P[0][2]], u = f * (sv[0] * h[0] + sv[1] * h[1] + sv[2] * h[2]); if (u < 0 || u > 1) continue
                  const q = [sv[1] * e1[2] - sv[2] * e1[1], sv[2] * e1[0] - sv[0] * e1[2], sv[0] * e1[1] - sv[1] * e1[0]], w2 = f * (d.x * q[0] + d.y * q[1] + d.z * q[2]); if (w2 < 0 || u + w2 > 1) continue
                  const tt = f * (e2[0] * q[0] + e2[1] * q[1] + e2[2] * q[2]); if (tt > 0.05 && tt < best[kind][0]) best[kind] = [tt, t / 3, Math.min(u, w2, 1 - u - w2)] } }
              cast.push({ off: [ox, oy], top: best.top.map((x: number) => +(+x).toFixed(4)), under: best.under.map((x: number) => +(+x).toFixed(4)), dir: [d.x, d.y, d.z].map(x => +x.toFixed(5)) }) }
            out.push({ v: 'samplecast', cast, eye: [x, z, yaw, pitch], px: first }) }
          const at = first ? Array.from(buf.slice(((H - 1 - first[1]) * W + first[0]) * 4, ((H - 1 - first[1]) * W + first[0]) * 4 + 4)) : null
          const rl = rw ? rw.lines.filter((l: any) => !ROWMUT || l.y !== rw.mutY) : []
          out.push({ v, lift, yaw: +yaw.toFixed(2), pitch, n: k.n, P: k.P, wp: k.wp, at, rows: rw ? rl : null, mutSeen: rw?.mutSeen, png: (k.n || SAVEALL || rl.length) && !rt ? r.domElement.toDataURL('image/png') : null })
        } }
      return { eyes, out, unders: unders.length }
    }, x, z, LIFTS, +(process.env.FS_MAXD ?? 120), VARS, SC, process.argv.includes('--saveall'), HEADS, PITCHES, ROWS, ROWMUT)
    for (const v of VARS) byV[v].eyes += res.eyes
    if (VARS.includes('under0') && !res.unders) console.log('  (no underlay meshes tagged: under0 = base)')
    for (const h of res.out) { if (h.skip) { console.log('  skip', h.v, h.skip); continue }
      if (h.v === 'samplecast') { console.log('  SAMPLECAST eye', JSON.stringify(h.eye), 'px', JSON.stringify(h.px)); for (const k of h.cast) console.log('    off', JSON.stringify(k.off), 'top [t,tri,baryMin]', JSON.stringify(k.top), 'under', JSON.stringify(k.under)); continue }
      if (h.at) console.log('  rgba@first', h.v, JSON.stringify(h.at), 'eye', x, z, h.yaw, h.pitch)
      if (h.rows) { rowTot.eyes++; if (h.mutSeen) rowTot.mutSeen++
        if (h.rows.length) { rowTot.frames++; rowTot.lines += h.rows.length; const f = `${dir}/row-h${hour}-${x}_${z}_${h.lift}_${h.yaw}_${h.pitch}.png`
          if (h.png && saved++ < 40) (await import('node:fs')).writeFileSync(f, Buffer.from(h.png.split(',')[1], 'base64'))
          const ln = `  ROWLINE hour ${hour} eye ${x} ${z} lift ${h.lift} yaw ${h.yaw} pitch ${h.pitch}: ${h.rows.slice(0, 4).map((l: any) => `y${l.y} run${JSON.stringify(l.run)} band${l.band} world${JSON.stringify(l.wp)}`).join(' | ')}${h.png && saved <= 40 ? ' ' + f : ''}`
          rowHits.push(ln); if (rowHits.length <= 120) console.log(ln) } }
      if (!h.n) { if (h.png && saved++ < 30) { const f = `${dir}/all-${h.v}-${x}_${z}_${h.yaw}_${h.pitch}.png`; (await import('node:fs')).writeFileSync(f, Buffer.from(h.png.split(',')[1], 'base64')) } continue }
      byV[h.v].px += h.n; byV[h.v].frames++
      if (h.v === VARS[0]) { fsweep.px += h.n; fsweep.hits.push({ at: [x, z, h.lift, h.yaw, h.pitch], px: h.n, wp: h.wp }) }
      const f = `${dir}/full-${h.v}-${x}_${z}_${h.lift}_${h.yaw}_${h.pitch}.png`; if (h.png && saved++ < 30) (await import('node:fs')).writeFileSync(f, Buffer.from(h.png.split(',')[1], 'base64'))
      console.log('  hole', h.v, 'px', h.n, 'world', JSON.stringify(h.wp), 'eye', x, z, 'lift', h.lift, 'yaw', h.yaw, 'pitch', h.pitch, 'first', JSON.stringify(h.P), h.png && saved <= 30 ? f : '') } }
  fsweep.eyes += byV[VARS[0]].eyes
  console.log(`VARIANTS hour ${hour} (holes per variant, same eyes):`); for (const v of VARS) console.log(`  ${v.padEnd(7)} eyes ${byV[v].eyes}  hole px ${byV[v].px}  frames ${byV[v].frames}`)
  }   // hours
  if (ROWS) console.log(`ROWS: ${rowTot.eyes} eyes, ${rowTot.frames} frames with a row line, ${rowTot.lines} lines${ROWMUT ? `; synthetic line seen in ${rowTot.mutSeen}/${rowTot.eyes}` : ''}`)
  console.log(`fullsweep: ${fsweep.eyes} eyes, ${fsweep.px} hole px in ${fsweep.hits.length} frames`) }
const fails: string[] = [], ok = (c: unknown, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails.push(m) }
if (fsweep) ok(fsweep.px === 0 && fsweep.eyes > 0, `full-scene sweep: nothing under the top surface shows through it from ${fsweep.eyes} eyes (${fsweep.px} px in ${fsweep.hits.length} frames)`)
ok(r.meshes.length === (PAIR ? 3 : CLUSTER ? 5 : 2), `ground meshes: own island + meadow${PAIR ? ' + 1 mate' : CLUSTER ? ' + 3 mates' : ''} (${r.meshes.length})`)
ok(r.interiorUnshared === 0, `every ground edge with ground on both sides is shared bit-exactly (unshared ${r.interiorUnshared}, float near-misses ${r.nearMiss}; before M193: 18 on the mate seams)`)
ok(r.overlap === 0, `no two ground triangles overlap (${r.overlap})`)
ok(scan.ns.length === 0, `no N-S crack: every x-scanline across the ground is covered with no gap between triangles (${scan.ns.length} lines; worst ${scan.ns[0] ? JSON.stringify(scan.ns[0]) : '-'})`)
ok(scan.ew.length === 0, `no E-W crack (${scan.ew.length})`)
ok(scan.steps.length === 0, `no vertical step where two ground triangles meet (${scan.steps.length}; worst ${scan.steps[0] ? JSON.stringify(scan.steps[0]) : '-'})`)
if (sweep) ok(sweep.px === 0 && sweep.eyes > 0, `jump-height sweep: no background through the ground from ${sweep.eyes} eyes on the jump arc (${sweep.px} crack px in ${sweep.hits.length} frames${sweep.hits[0] ? '; first ' + JSON.stringify(sweep.hits[0].at) : ''})`)
ok(errs.length === 0, `0 page errors (${errs.slice(0, 2).join(' | ')})`)
if (ADB) wipeKeeperSaves(ADB.accountsDb(), ...K.map(k => k.id))
await br.close()
reset()
console.log(fails.length ? `FAIL ${fails.length}` : 'ALL PASS')
process.exit(fails.length ? 1 : 0)

/** M193b (Alex 11-30: two N-S blue lines, seen jumping): an EXACT scanline sweep, not a render. Along every scanline (z = const for
 *  N-S cracks, x = const for E-W) each top triangle covers an interval, computed from its f32 vertices with each edge's ends in
 *  ONE canonical order (a shared edge gives both neighbours the bit-same endpoint). Sorted and merged, any hole between two
 *  intervals with ground on both sides is a crack the sky shows through; where two intervals meet, the two triangles' heights
 *  at that point are compared (a step with no wall under it is a gap seen from above). Gaps grouped by the crack's position. */
function scanGaps(T: number[][], step = 0.25) {
  type Gap = { at: number; from: number; to: number; maxW: number; n: number }
  const out = (axis: 0 | 2) => {
    const o = axis === 0 ? 2 : 0   // scanline runs at const `o`, intervals along `axis`
    let lo = Infinity, hi = -Infinity
    for (const t of T) for (const k of [0, 3, 6]) { lo = Math.min(lo, t[k + o]); hi = Math.max(hi, t[k + o]) }
    const rows = new Map<number, number[]>()
    T.forEach((t, i) => { const a = Math.min(t[o], t[3 + o], t[6 + o]), b = Math.max(t[o], t[3 + o], t[6 + o])
      for (let r = Math.ceil((a - lo) / step); lo + r * step <= b; r++) { if (!rows.has(r)) rows.set(r, []); rows.get(r)!.push(i) } })
    const gaps: { s: number; c: number; w: number }[] = [], steps: { s: number; c: number; dy: number }[] = []
    for (const [r, ids] of rows) {
      const s = lo + r * step + step * 0.37   // off the vertex lattice, so the scanline never runs along an edge
      const iv: [number, number, number, number][] = []   // [from, to, yFrom, yTo]
      for (const i of ids) { const t = T[i], P = [[t[0], t[1], t[2]], [t[3], t[4], t[5]], [t[6], t[7], t[8]]], hit: [number, number][] = []
        for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) { let A = P[a], B = P[b]
          if (A[axis] > B[axis] || (A[axis] === B[axis] && A[o] > B[o])) [A, B] = [B, A]
          if ((A[o] - s) * (B[o] - s) > 0 || A[o] === B[o]) continue
          const u = (s - A[o]) / (B[o] - A[o]); hit.push([A[axis] + (B[axis] - A[axis]) * u, A[1] + (B[1] - A[1]) * u]) }
        if (hit.length < 2) continue
        hit.sort((p, q) => p[0] - q[0]); const f = hit[0], l = hit[hit.length - 1]
        if (l[0] > f[0]) iv.push([f[0], l[0], f[1], l[1]]) }
      iv.sort((p, q) => p[0] - q[0])
      let end = -Infinity, yEnd = 0
      for (const [a, b, ya, yb] of iv) {
        if (end > -Infinity && a > end && a - end < 0.5) gaps.push({ s, c: (a + end) / 2, w: a - end })   // wider = real void (the land's own edge)
        else if (end > -Infinity && a === end && Math.abs(ya - yEnd) > 1e-3) steps.push({ s, c: a, dy: ya - yEnd })
        if (b > end) { end = b; yEnd = yb } } }
    return { gaps, steps }
  }
  const group = (g: { s: number; c: number; w: number }[]): Gap[] => {
    const m = new Map<number, Gap>()
    for (const x of g) { const k = Math.round(x.c * 10); const e = m.get(k) ?? { at: +x.c.toFixed(3), from: x.s, to: x.s, maxW: 0, n: 0 }
      e.from = Math.min(e.from, x.s); e.to = Math.max(e.to, x.s); e.maxW = Math.max(e.maxW, x.w); e.n++; m.set(k, e) }
    return [...m.values()].map(e => ({ ...e, from: +e.from.toFixed(1), to: +e.to.toFixed(1), maxW: +e.maxW.toExponential(2) })).sort((a, b) => b.n - a.n)
  }
  const X = out(0), Z = out(2)
  const steps = [...X.steps.map(s => ({ dir: 'N-S', x: +s.c.toFixed(3), z: +s.s.toFixed(1), dy: +s.dy.toFixed(4) })), ...Z.steps.map(s => ({ dir: 'E-W', z: +s.c.toFixed(3), x: +s.s.toFixed(1), dy: +s.dy.toFixed(4) }))]
    .sort((a, b) => Math.abs(b.dy) - Math.abs(a.dy))
  return { ns: group(X.gaps), ew: group(Z.gaps), steps }
}
