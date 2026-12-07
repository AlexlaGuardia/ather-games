// BETA M193 s4 (12-07): ONE VERTEX MATH FOR THE WHOLE GARDEN GROUND? Hypothesis (hub + Alex): the ground is several meshes, each
// drawn through its own model matrix, so two bit-identical seam vertices come out a hair apart in clip space and a sub-pixel
// crack opens at distance (the 11-27 mates' fix, b08646f9, found exactly that). This reads the live scene and asserts that every
// mesh drawing the walkable garden top (userData.gladeGround: own island, meadow, mates' islands) goes through the SAME vertex
// math: identity matrixWorld (or one mesh only) AND one compiled GL program (a program variant could compile its vertex math
// differently). It also lists every OTHER visible mesh lying flat over the garden top (an untagged ground piece would show here),
// and compares the underlay's receiveShadow with its ground's (s3 lead).
//   npx tsx scripts/m193-matrix-check.mts [url=https://ather.games] [query=] [--pair | --cluster] [--keys-b64=<b64 json>]
// GARDEN_KEYS=<file> as in m193-seam-check. M193_MUTATE=1 nudges the first ground mesh 1 mm in x (must FAIL).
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
for (const [f, e] of [['--only=', 'SWEEP_ONLY'], ['--lifts=', 'LIFTS'], ['--hour=', 'HOUR'], ['--fslifts=', 'FS_LIFTS'], ['--maxd=', 'FS_MAXD']]) { const a = process.argv.find(x => x.startsWith(f)); if (a) process.env[e] = a.slice(f.length) }   // as args too (edesk-check passes no env)
const KEYS_B64 = process.argv.find(a => a.startsWith('--keys-b64='))   // M193 s3: GARDEN_KEYS as an arg (edesk-check passes no env)
const POS = process.argv.slice(2).filter(a => !a.startsWith('--'))
const url = POS[0] ?? 'https://ather.games', q = POS[1] ?? ''
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const TUT = { v: 1, live: false, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait', 'rinquest'], b2: 'accepted', baitDay: null, m70: 'none', m70node: null, m70side: 'none', folded: true }
const br = await puppeteer.launch({ protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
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

await sleep(3000)
const MUT = process.env.M193_MUTATE === '1' || process.argv.includes('--mutate')
const r = await p.evaluate((mut: boolean) => {
  const pr = (window as any).__probe; let s: any = null, best = -1
  for (const sc of pr.scenes) { let n = 0; sc.traverse(() => n++); if (n > best) { best = n; s = sc } }
  const rd: any = pr.renderers[pr.renderers.length - 1]
  if (mut) { let done = false; s.traverse((o: any) => { if (!done && o.isMesh && o.userData?.gladeGround && o.visible) { o.position.x += 0.001; done = true } }) }
  s.updateMatrixWorld(true)
  const ident = (e: ArrayLike<number>) => Array.from(e).every((v, i) => v === (i % 5 === 0 ? 1 : 0))
  const chain = (o: any) => { const out: string[] = []; for (let q = o; q; q = q.parent) if (!ident(q.matrix.elements)) out.push(`${q.type}#${q.id}${q.name ? ' ' + q.name : ''}`); return out }
  const shown = (o: any) => { for (let q = o; q; q = q.parent) if (!q.visible) return false; return true }
  const prog = (m: any) => { try { const pp = rd?.properties?.get(m); return pp?.currentProgram ? `${pp.currentProgram.id}:${pp.currentProgram.cacheKey?.length ?? 0}` : 'none' } catch { return 'err' } }
  const ground: any[] = [], under: any[] = [], flat: any[] = []
  let gb: any = null
  s.traverse((o: any) => {
    if (!o.isMesh || !shown(o)) return
    if (o.userData?.gladeGround) {
      o.geometry.computeBoundingBox(); const b = o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld)
      gb = gb ? gb.union(b) : b
      ground.push({ id: o.id, verts: o.geometry.attributes.position.count, ident: ident(o.matrixWorld.elements), chain: chain(o), mat: o.material?.uuid?.slice(0, 8), prog: prog(o.material), rs: o.receiveShadow, order: o.renderOrder, indexed: !!o.geometry.index, attrs: Object.keys(o.geometry.attributes).sort().join(',') })
    } else if (o.userData?.groundUnderlay) under.push({ id: o.id, ident: ident(o.matrixWorld.elements), mat: o.material?.uuid?.slice(0, 8), prog: prog(o.material), rs: o.receiveShadow })
  })
  // any other visible mesh lying flat over the garden top (a horizontal extent >= 8 m, height < 1.5 m): an untagged ground piece?
  if (gb) s.traverse((o: any) => {
    if (!o.isMesh || !shown(o) || o.userData?.gladeGround || o.userData?.groundUnderlay || o.isInstancedMesh || !o.geometry?.attributes?.position) return
    o.geometry.computeBoundingBox(); const b = o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld)
    const w = b.max.x - b.min.x, d = b.max.z - b.min.z, h = b.max.y - b.min.y
    if (Math.max(w, d) >= 8 && h < 1.5 && b.intersectsBox(gb)) flat.push({ id: o.id, name: o.name || o.geometry.type, w: +w.toFixed(1), d: +d.toFixed(1), y: +b.min.y.toFixed(2), ident: ident(o.matrixWorld.elements), chain: chain(o).slice(0, 3), mat: o.material?.type, order: o.renderOrder, ud: Object.keys(o.userData ?? {}).join(',') })
  })
  return { ground, under, flat, progs: rd ? rd.info.programs?.length : -1 }
}, MUT)
console.log(JSON.stringify(r))
let fails = 0
const ok = (c: boolean, m: string, d = '') => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}${d ? ' · ' + d : ''}`); if (!c) fails++ }
const G = r.ground
ok(G.length >= 1, 'garden ground meshes found', `${G.length}: ${G.map((g: any) => `#${g.id} ${g.verts}v ${g.indexed ? 'idx' : 'list'} [${g.attrs}]`).join(' · ')}`)
ok(G.length === 1 || G.every((g: any) => g.ident), 'A one vertex math: every ground mesh draws with an IDENTITY matrixWorld (or there is one mesh)', G.filter((g: any) => !g.ident).map((g: any) => `#${g.id} via ${g.chain.join(' > ')}`).join(' · ') || 'all identity')
ok(new Set(G.map((g: any) => g.mat)).size === 1 && new Set(G.map((g: any) => g.prog)).size === 1, 'B one material + one compiled GL program for every ground mesh', `mats ${[...new Set(G.map((g: any) => g.mat))].join(',')} progs ${[...new Set(G.map((g: any) => g.prog))].join(',')}`)
ok(r.under.length === G.length && r.under.every((u: any) => u.ident) && r.under.every((u: any) => u.rs === G[0]?.rs), 'C underlays: one per ground mesh, identity, receiveShadow like the ground', `ground rs ${G.map((g: any) => g.rs).join(',')} · underlay rs ${r.under.map((u: any) => u.rs).join(',')} · underlay progs ${r.under.map((u: any) => u.prog).join(',')}`)
console.log(`other flat meshes over the garden top (informational, not walkable ground unless tagged): ${r.flat.length}`)
for (const f of r.flat) console.log(`  #${f.id} ${f.name} ${f.w}x${f.d} m y${f.y} ${f.mat} order ${f.order}${f.ident ? '' : ' MATRIX ' + f.chain.join(' > ')}${f.ud ? ' ud:' + f.ud : ''}`)
ok(errs.length === 0, 'D page errors: 0', errs.slice(0, 3).join(' | '))
await br.close()
reset()
console.log(fails ? `${fails} FAIL` : 'ALL PASS')
process.exit(fails ? 1 : 0)
