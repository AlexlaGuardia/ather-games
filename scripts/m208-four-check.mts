// BETA M208 s2 (Alex 11-26: "design it for four players .. four landing zones so if the players are grouped up they dont land
// on each other"): FOUR KEEPERS ON ONE GREEN NEVER LAND ON EACH OTHER. Signed-in test keepers (dummy_ash, dummy_birch,
// dummy_cedar, dummy_fir: the m188 `dummy-m188-*` google subs, never a real Google id, never Alex's account or cluster) + one
// FRESH anonymous keeper, all in one chord (a stored chord code).
//   ash (host) stands in the cluster's SW quarter, birch NE, cedar SE (the record, set here); fir stands in no cluster.
// PASS =
//   1. fir (solo) loads in at plot.ts HOME_LANDING (< 1.5 m), as slice 1 put it; ash (in the cluster) loads in there too
//   2. ★ REWRITTEN (M217 s2, 12-01): since M262 s2 cluster mates SHARE THE GREEN, they never visit each other. birch + cedar
//      load in on their OWN ground and are in ash's ONE room (open:cluster, the same server instance); in ash's view each
//      stands on the side of the gate facing ITS OWN plot (quarterLanding(relQuarter(sw, q)), < 2.2 m: the nw spot's NW_STEP;
//      the plot's direction from the gate within ~25 deg). (Was: birch + cedar ?visit= ash, refused since 5dcef244.)
//   3. ★ REWRITTEN (M217, 11-27): A CHORD HOLDS FOUR (canon glossary › Chord amended 11-26, athernyx 9a3694b; shimmer-server
//      lobby.py SEATS = 4). fir (signed in, no cluster) is the chord's FOURTH and visits ash. ★ M217 s2 (hub call 12-01): a
//      visit to a cluster member JOINS her cluster's room (cluster-room.ts plotRoom) and lands a step beside HER
//      (MERGE_SIDE_STEP 2.2 m, read in fir's own view and in ash's), with ash's plot snapshot (a visitor, read-only).
//      A FIFTH keeper on the chord code (fresh anon) is told the lobby is full: its visit is refused as refused:chord-full and
//      it hears 'The chord is full.' (chord.ts CHORD_FULL_LINE), never reaches ash's ground. (s2b had: a 4th refused, chord three.)
//   4. everyone on ash's Green (the whole chord of four, one room): every pair >= 2 m apart, read from each keeper's own walker
//      turned into the cluster's frame (toCluster: each keeper's own quarter, fir = ash's) AND from ash's view (__mp.peers);
//      ★ every keeper sees the other three (__mp.peers >= 3 on each)
//   5. 0 page errors. Cleanup: every test keeper takes back its corner. Shots: <out>/<390|desk>-*.png
//   npx tsx scripts/m208-four-check.mts [--url https://ather.games] [--phone] [--out dir]
// ⚠ Writes the LIVE accounts db (data/accounts.db) for the test keepers only: run from the repo root, on the box.
import puppeteer, { type Page } from 'puppeteer-core'
import { readFileSync, mkdirSync } from 'node:fs'
if (!process.env.ATHER_SESSION_SECRET) {
  const m = readFileSync('.env', 'utf8').match(/^ATHER_SESSION_SECRET=(.*)$/m)
  if (m) process.env.ATHER_SESSION_SECRET = m[1].trim()
}
const { mintSession } = await import('../src/lib/accounts/session')
const { upsertGoogleAccount, claimUsername, addFriend, acceptFriend, accountsDb } = await import('../src/lib/accounts/db')
const C = await import('../src/lib/accounts/clusters')
import { HOME_LANDING, GATE } from '../src/app/shimmer/open/ather/plot'
import { relQuarter, clusterFrame, type Quarter } from '../src/app/shimmer/open/ather/cluster'
import { quarterLanding } from '../src/app/shimmer/open/ather/green-landing'
import { toCluster, fromCluster, MERGE_SIDE_STEP } from '../src/app/shimmer/open/ather/cluster-room'
import { CHORD_FULL_LINE } from '../src/app/shimmer/open/shared/chord'
import { wipeKeeperSaves } from './lib/keeper-save.mts'

const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', '/tmp/m208s2'), PHONE = false /* M305 desktop only: the --phone leg is retired */
// --leg visit (M217 s2 proof, 12-01): ash + fir only (legs 1, 3, 4 for the keepers present): four swiftshader pages time out a page
// load on the box at ~1.4 GB free. Skips leg 2 (birch + cedar stay offline, still in the cluster record) and 3b (a 3rd keeper is no 5th).
const LEG = flag('--leg', 'all')
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const errs: string[] = [], fails: string[] = []
const ok = (c: unknown, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails.push(m) }
const poll = async (fn: () => Promise<boolean>, ms = 60000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await fn().catch(() => false)) return true; await sleep(700) } return false }
const tag = PHONE ? 390 : 'desk'
const dist = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z)

const NAMES = ['dummy_ash', 'dummy_birch', 'dummy_cedar', 'dummy_fir']
const K = NAMES.map(n => {
  const a = upsertGoogleAccount(`dummy-m188-${n}`, null, null)
  if (!a.username) { const c = claimUsername(a.user_id, n); if (!c.ok) throw new Error(`claim ${n}: ${JSON.stringify(c)}`) }
  return { id: a.user_id, name: n }
})
for (const a of K) for (const b of K) if (a.id < b.id) { const r = addFriend(a.id, b.name); if (r.ok || /already/i.test((r as { error?: string }).error ?? '')) acceptFriend(b.id, a.id) }
wipeKeeperSaves(accountsDb(), ...K.map(k => k.id))
const reset = () => {
  for (const k of K) { if (C.getCluster(k.id)) C.takeBackCorner(k.id) }
  for (const k of K) for (const o of C.offersFor(k.id)) C.answerOffer(k.id, o.cluster_id, o.quarter, false, 0, 0)
}
reset()
const [KA, KB, KC, KF] = K
const SEAT: Record<string, Quarter> = { [KA.id]: 'sw', [KB.id]: 'ne', [KC.id]: 'se' }
{ const f = C.foldCluster(KA.id, 'sw', true, 0, 0); if (!f.ok) throw new Error(`fold: ${f.error}`)
  for (const k of [KB, KC]) {
    const q = SEAT[k.id], o = C.offerQuarter(KA.id, k.name, q); if (!o.ok) throw new Error(`offer ${k.name}: ${o.error}`)
    for (const m of C.getCluster(KA.id)!.members) C.consentOffer(m.user_id, q)
    const y = C.answerOffer(k.id, f.value.cluster_id, q, true, 0, 0); if (!y.ok) throw new Error(`answer ${k.name}: ${y.error}`)
  } }
ok(C.getCluster(KA.id)?.members.length === 3, `the record: ash sw, birch ne, cedar se (${C.getCluster(KA.id)?.members.map(m => m.quarter).join(',')})`)

const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const TUT = { v: 1, live: false, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait', 'rinquest'], b2: 'accepted', baitDay: null, m70: 'none', m70node: null, m70side: 'none', folded: true }
const CHORD = `M208${Math.random().toString(36).slice(2, 7).toUpperCase()}`
const hideCard = (p: Page) => p.evaluate(() => { const hits = [...document.querySelectorAll('div')].filter(d => /(click|tap) to (play|start)/i.test(d.textContent ?? '')); for (const d of hits.filter(d => !hits.some(o => o !== d && d.contains(o)))) (d as HTMLElement).style.display = 'none' })
const shot = async (p: Page, n: string) => { await hideCard(p); try { await p.screenshot({ path: `${out}/${tag}-${n}.png` }) } catch { /* slow frame */ } }
const load = async (p: Page, q = '') => {
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=14&mp=on${q}`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!(window as any).__ather?.travel && !!(window as any).__ather?.state && !!(window as any).__mp, { timeout: 240000, polling: 1000 })
}
const open = async (who: { id: string; name: string } | null, label: string): Promise<Page> => {
  const p = await (await br.createBrowserContext()).newPage()
  await p.setViewport(PHONE ? { width: 390, height: 844, deviceScaleFactor: 1 } : { width: 1280, height: 800 })
  p.on('pageerror', e => errs.push(`${label}: ${String(e).slice(0, 180)}`))
  p.on('console', m => { if (process.env.M208_DEBUG) console.log(`    [${label}] ${m.text().slice(0, 160)}`) })
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  if (who) await p.setCookie({ name: 'ather_session', value: mintSession(who.id, who.name), domain: new URL(url).hostname, path: '/', httpOnly: true })
  await p.evaluateOnNewDocument((tut: unknown, id: string | null, chord: string) => {
    if (sessionStorage.getItem('m208s2')) return; sessionStorage.setItem('m208s2', '1')
    localStorage.setItem('ather:epoch', '2'); localStorage.setItem('ather:mp:party', chord)
    for (const pre of [id ? `u:${id}:` : '']) {
      localStorage.setItem(`${pre}ather:shimmer:birthRune`, 'star'); localStorage.setItem(`${pre}ather:shimmer:runes`, JSON.stringify(['star']))
      localStorage.setItem(`${pre}open.tutorial.v1`, JSON.stringify(tut))
    }
  }, TUT, who?.id ?? null, CHORD)
  return p
}
const at = (p: Page) => p.evaluate(() => { const s = (window as any).__ather.state(); return { zone: (window as any).__ather.zone() as string, x: s.px as number, z: s.pz as number, yaw: s.yaw as number } })
const mpZone = (p: Page) => p.evaluate(() => (window as any).__mp.zone() as string | null)
const mpRoom = (p: Page) => p.evaluate(() => (window as any).__mp.room() as string | null)
const mpId = (p: Page) => p.evaluate(() => { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i)!; if (k.endsWith('ather:mp:id')) return localStorage.getItem(k) } return null })
let ROOM = '', HOSTP: Page | null = null   // HOSTP: ash's page, for the reach diagnostic
// the visit is refused when the lobby roster does not (yet) show the host home (plot-visit visitVerdict): say why, reload once
const reach = async (P: Page, idA: string, who: string) => {
  for (let i = 0; i < 2; i++) {
    if (await poll(async () => (await mpRoom(P)) === ROOM && await P.evaluate(() => (window as any).__visit?.visiting?.() === true), 60000)) return true
    console.log(`  (${who} not on ash's ground yet, try ${i + 1}: visit log ${JSON.stringify(await P.evaluate(() => (window as any).__visit?.log?.() ?? null))}, roster ${JSON.stringify(await P.evaluate(() => ({ party: localStorage.getItem('ather:mp:party'), url: location.search, mp: (window as any).__mp?.party?.(), zone: (window as any).__mp?.zone?.(), room: (window as any).__mp?.room?.(), net: (window as any).__visit?.net?.(), lobby: ((window as any).__lobby?.members?.() ?? []).map((m: { look: string; zone: string }) => `${m.look}@${m.zone}`) })))}, host net ${JSON.stringify(HOSTP ? await HOSTP.evaluate(() => ({ net: (window as any).__visit?.net?.(), peers: ((window as any).__mp?.peers?.() ?? []).map((q: { id: string }) => q.id) })).catch(() => null) : null)})`)
    if (i === 0) await load(P, `&visit=${idA}&vn=ash`)
  }
  return false
}
const settle = (p: Page, want: { x: number; z: number }, ms = 60000) => poll(async () => { const s = await at(p); return s.zone === 'plot' && dist(s, want) < 1.2 }, ms)
try {
  // 1 · fir alone, ash in the cluster: both load in at HOME_LANDING
  const F = await open(KF, 'fir'); await load(F)
  ok(await settle(F, HOME_LANDING), `1. fir (no cluster) loads in at HOME_LANDING (${dist(await at(F), HOME_LANDING).toFixed(2)} m)`)
  await F.close()
  const A = await open(KA, 'ash'); HOSTP = A; await load(A)
  ok(await settle(A, HOME_LANDING), `1. ash (cluster, sw) loads in at HOME_LANDING (${dist(await at(A), HOME_LANDING).toFixed(2)} m)`)
  ok(await poll(async () => (await mpZone(A)) === 'open:cluster' && !!(await mpRoom(A)) && await A.evaluate(() => (window as any).__visit?.hosting?.() === true), 90000), `ash is in its cluster's room and hosts there (${await mpZone(A)} ${await mpRoom(A)})`)
  ROOM = (await mpRoom(A)) ?? '__none__'
  const idA = (await mpId(A)) ?? ''
  ok(/^p_/.test(idA), `ash's peer id (${idA})`)
  // ash's view: where each mate's plot stands (ash = ne in its own view)
  const frame = clusterFrame('sw', [{ quarter: 'sw', name: 'a', owned: [] }, { quarter: 'ne', name: 'b', owned: [] }, { quarter: 'se', name: 'c', owned: [] }])
  const here: { who: string; page: Page; want: { x: number; z: number } }[] = [{ who: 'ash', page: A, want: HOME_LANDING }]
  // 2 · birch + cedar on their own ground: one room with ash (cluster mates share the Green, no visit)
  for (const k of LEG === 'visit' ? [] : [KB, KC]) {
    const P = await open(k, k.name); await load(P)
    ok(await settle(P, HOME_LANDING, 60000), `2. ${k.name} loads in on its own ground at HOME_LANDING (${dist(await at(P), HOME_LANDING).toFixed(2)} m)`)
    ok(await poll(async () => (await mpRoom(P)) === ROOM, 60000), `2. ★ ${k.name} is in ash's ONE room (${await mpZone(P)} ${await mpRoom(P)})`)
    const pid = await mpId(P)
    const where = relQuarter('sw', SEAT[k.id]), want = quarterLanding(where)
    const seenAt = async () => (await A.evaluate((id: string | null) => ((window as any).__mp.peers() as { id: string; tx: number; tz: number }[]).find(q => q.id === id) ?? null, pid))
    const got = await poll(async () => { const q = await seenAt(); return !!q && dist({ x: q.tx, z: q.tz }, want) < 2.2 }, 45000)
    const q0 = await seenAt(), s = q0 ? { x: q0.tx, z: q0.tz } : { x: NaN, z: NaN }
    ok(got, `2. ★ in ash's view ${k.name} (${SEAT[k.id]}; ${where} of ash) stands on its own side: ${dist(s, want).toFixed(2)} m off that spot (${dist(s, HOME_LANDING).toFixed(1)} m from ash's)`)
    const plot = frame.mates.find(m => m.quarter === SEAT[k.id])!
    const a = Math.atan2(s.x - GATE.x, s.z - GATE.z) - Math.atan2(plot.x - GATE.x, plot.z - GATE.z), off = Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) * 180 / Math.PI
    ok(off < 25, `2. ${k.name} stands on the side of the gate facing its plot (${off.toFixed(0)} deg off)`)
    here.push({ who: k.name, page: P, want: HOME_LANDING })
  }
  // 3 · the chord's FOURTH (fir: signed in, no cluster) visits ash and stands on a free spot clear of the others
  { const P = await open(KF, 'fir4'); await load(P, `&visit=${idA}&vn=ash`)
    ok(await reach(P, idA, 'fir'), `3. ★ fir, the chord's 4th (no cluster), visits ash: it JOINS ash's cluster room (${await mpZone(P)} ${await mpRoom(P)})`)
    ok(await poll(async () => await P.evaluate(() => (window as any).__visit?.hasSnap?.() === true), 45000), `3. fir holds ash's plot (snapshot, a visitor)`)
    // lands a step beside ash: in fir's view (ash's pose as the room shows it) and in ash's view (fir as a peer)
    const side = async () => { const f = await at(P), a = await P.evaluate((id: string) => ((window as any).__mp.peers() as { id: string; tx: number; tz: number }[]).find(q => q.id === id) ?? null, idA)
      return { f, a: a ? { x: a.tx, z: a.tz } : null } }
    // swiftshader runs ~4 s a frame with four pages up: the veil + the seat take a while, and ash hears fir's new spot after it
    const fid = await mpId(P)
    const inAsh = async () => { const sa = await at(A), fp = await A.evaluate((id: string | null) => ((window as any).__mp.peers() as { id: string; tx: number; tz: number }[]).find(q => q.id === id) ?? null, fid); return fp ? dist(sa, { x: fp.tx, z: fp.tz }) : NaN }
    const near2 = await poll(async () => { const { f, a } = await side(); return f.zone === 'plot' && !!a && Math.abs(dist(f, a) - MERGE_SIDE_STEP) < 0.6 && Math.abs((await inAsh()) - MERGE_SIDE_STEP) < 0.6 }, 120000)
    { const { f, a } = await side(); ok(near2, `3. ★ fir lands a step beside ash, in fir's view: ${a ? dist(f, a).toFixed(2) : 'ash unseen'} m (want ${MERGE_SIDE_STEP})`) }
    { const d = await inAsh(); ok(Math.abs(d - MERGE_SIDE_STEP) < 0.6, `3. ★ ...and in ash's view: ${Number.isNaN(d) ? 'fir unseen' : d.toFixed(2)} m`) }
    here.push({ who: 'fir', page: P, want: HOME_LANDING }) }
  // 3b · a FIFTH keeper on the chord code (fresh anon): the lobby is full, the visit is refused and says so
  if (LEG !== 'visit') {
  const S = await open(null, 'fifth')
  await S.evaluateOnNewDocument((line: string) => {
    (window as any).__sawFull = false
    document.addEventListener('DOMContentLoaded', () => new MutationObserver(ms => { if (!(window as any).__sawFull && ms.some(m => (m.target.textContent ?? '').includes(line))) (window as any).__sawFull = true }).observe(document.body, { subtree: true, childList: true, characterData: true }))
  }, CHORD_FULL_LINE)
  await load(S, `&visit=${idA}&vn=ash`)
  const vlog = () => S.evaluate(() => ((window as any).__visit?.log?.() ?? []) as string[])
  // a 5th swiftshader page on the box asks slowly: 240 s cap
  const t3 = Date.now(), refused = await poll(async () => (await vlog()).includes('refused:chord-full'), 240000)
  ok(refused, `3b. ★ a 5th keeper's visit is refused: the chord holds four (log ${JSON.stringify(await vlog())}, ${((Date.now() - t3) / 1000).toFixed(0)} s)`)
  ok(await poll(async () => await S.evaluate(() => (window as any).__sawFull === true), 10000), `3b. ★ ...and it hears '${CHORD_FULL_LINE}'`)
  { const z = await mpZone(S), r = await mpRoom(S); ok(r !== ROOM && !(await vlog()).some(e => e.startsWith('start:')), `3b. ...it never reaches ash's ground (${z} ${r})`) }
  await S.close()
  }
  await sleep(3000)
  // 4 · nobody on anybody
  // each keeper's own walker, turned into the cluster's frame (its own quarter; fir visits = ash's frame)
  const QOF: Record<string, Quarter> = { ash: 'sw', dummy_birch: 'ne', dummy_cedar: 'se', fir: 'sw' }   // keyed by here[].who
  const pos = await Promise.all(here.map(async h => { const s = await at(h.page); return { who: h.who, ...toCluster({ x: s.x, z: s.z, yaw: s.yaw }, QOF[h.who]) } }))
  for (let i = 0; i < pos.length; i++) for (let j = i + 1; j < pos.length; j++) ok(dist(pos[i], pos[j]) >= 2, `4. ${pos[i].who} / ${pos[j].who}: ${dist(pos[i], pos[j]).toFixed(2)} m apart (own walkers)`)
  const peers = await A.evaluate(() => (window as any).__mp.peers() as { id: string; x: number; z: number }[])
  const seen = [{ x: (await at(A)).x, z: (await at(A)).z }, ...peers]
  const OTHERS = here.length - 1   // 3 in the full run (the chord of four)
  ok(peers.length >= OTHERS, `4. ash sees its ${OTHERS} guests (${peers.length})`)
  for (const h of here.slice(1)) { const n = await poll(async () => (await h.page.evaluate(() => (window as any).__mp.peers().length as number)) >= OTHERS, 30000); ok(n, `4. ★ ${h.who} sees the other ${OTHERS} (${await h.page.evaluate(() => (window as any).__mp.peers().length)})`) }
  let minD = Infinity; for (let i = 0; i < seen.length; i++) for (let j = i + 1; j < seen.length; j++) minD = Math.min(minD, dist(seen[i], seen[j]))
  ok(peers.length >= OTHERS && minD >= 2, `4. ★ in ash's view all ${here.length} stand >= 2 m apart (closest pair ${minD.toFixed(2)} m)`)
  // 4b · CHORD LOAD FOR FOUR (M217, re-measuring M125, which was parked and never measured): no assert, numbers only.
  //   frame = median rAF gap on each page over ~3 s (box swiftshader: a CPU rasteriser, NOT a phone; compare pages, not devices)
  //   lag   = a guest steps 1 m (tp) -> ash's __mp.peers shows it there (tx/tz within 0.3 m): end to end through the server
  const load4: string[] = []
  for (const h of here) {
    const f = await h.page.evaluate(() => new Promise<number>(res => { const d: number[] = []; let l = performance.now(); const t0 = l
      const step = (t: number) => { d.push(t - l); l = t; if (t - t0 < 3000 && d.length < 120) requestAnimationFrame(step); else { d.sort((a, b) => a - b); res(d[Math.floor(d.length / 2)]) } }
      requestAnimationFrame(step) }))
    load4.push(`${h.who} frame ${f.toFixed(0)} ms`)
  }
  for (const h of here.slice(1)) {
    // ash sees the step in ITS frame: the target = the guest's new spot, cluster frame (guest's quarter) -> ash's view
    const id = await mpId(h.page), s0 = await at(h.page), X0 = s0.x + 1, Z0 = s0.z
    const inA = fromCluster(toCluster({ x: X0, z: Z0, yaw: 0 }, QOF[h.who]), 'sw'), X = inA.x, Z = inA.z
    const t0 = Date.now(); await h.page.evaluate((x: number, z: number, y: number) => (window as any).__ather.tp(x, z, y), X0, Z0, s0.yaw)
    const seen = await A.evaluate((pid: string | null, x: number, z: number) => new Promise<boolean>(res => { const t = performance.now()
      const k = setInterval(() => { const p = ((window as any).__mp.peers() as { id: string; tx: number; tz: number }[]).find(q => q.id === pid)
        if (p && Math.hypot(p.tx - x, p.tz - z) < 0.3) { clearInterval(k); res(true) } else if (performance.now() - t > 8000) { clearInterval(k); res(false) } }, 25) }), id, X, Z)
    load4.push(`${h.who} lag ${seen ? `${Date.now() - t0} ms` : '> 8 s (not seen)'}`)
  }
  console.log(`  CHORD LOAD (4 keepers, ${tag}): ${load4.join(' · ')}`)
  // a wide look from behind ash's spot
  for (const h of here) await shot(h.page, `a-${h.who}`)
  await A.evaluate((g: { x: number; z: number }, hl: { x: number; z: number }) => { const x = g.x + (hl.x - g.x) * 3, z = g.z + (hl.z - g.z) * 3; (window as any).__ather.tp(x, z, Math.atan2(-(g.x - x), -(g.z - z))) }, GATE, HOME_LANDING)
  await sleep(3000); await shot(A, 'b-green-four')
} catch (e) {
  ok(false, `threw: ${String(e).slice(0, 300)}`)
} finally {
  reset()
}
ok(errs.length === 0, `5. 0 page errors (${errs.length}${errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''})`)
wipeKeeperSaves(accountsDb(), ...K.map(k => k.id))
await br.close()
console.log(fails.length ? `FAIL (${fails.length})` : 'ALL PASS')
process.exit(fails.length ? 1 : 0)
