// BETA M262 (Alex 11-28, two windows): "it formed the cluster as soon as the invite was sent.. and then nothing happened..
// it should have sent involved parties to a loadscreen while the two gardens are merged". PLAYED with three SIGNED-IN test
// keepers (dummy_ash, dummy_birch, dummy_cedar: `dummy-m188-*` google subs, never a real Google id; never Alex's account or
// cluster). Each run first takes back any corner / ask they hold, so it starts from nobody-in-a-cluster.
//   1. A asks B in from the Chordstone's Cluster card -> ★ NOTHING MERGES: A stands in no cluster (record + A's own API read),
//      A's card shows the ask ('You asked dummy_birch'), no load screen on A
//   2. B's card: the invite naming A; B says No -> nobody in a cluster, A's ask gone, no load screen anywhere
//   3. A asks again, then Cancels -> B's invite is gone, nobody in a cluster
//   4. A asks again, B Joins -> ★ B gets the load screen ([data-cluster-merge]) at once, ★ A gets it within seconds (no reload);
//      once it lifts: both in the plot zone, each one's world draws the OTHER's garden (clusterMates), both cards show both
//   ★ s2 (Alex 11-28): 3b an ask 11 min old lapses; after the yes both stand on the asker's Green in ONE room (same server instance
//   id), each sees the other keeper + her spirit; B reloads -> back in that room.
//   0 page errors. Cleanup: every test keeper takes back their corner / ask.
//   npx tsx scripts/m262-cluster-merge-check.mts [--url https://ather.games] [--out dir]
// ⚠ Writes the LIVE accounts db (data/accounts.db) for the test keepers only: run from the repo root, on the box.
import puppeteer, { type Page } from 'puppeteer-core'
import { readFileSync, mkdirSync } from 'node:fs'
if (!process.env.ATHER_SESSION_SECRET) {
  const m = readFileSync('.env', 'utf8').match(/^ATHER_SESSION_SECRET=(.*)$/m)
  if (m) process.env.ATHER_SESSION_SECRET = m[1].trim()
}
const { mintSession } = await import('../src/lib/accounts/session')
const { upsertGoogleAccount, claimUsername, addFriend, acceptFriend, accountsDb, getOpenSave, casOpenSave } = await import('../src/lib/accounts/db')
const C = await import('../src/lib/accounts/clusters')
import { CHORDSTONE, GATE_FACE } from '../src/app/shimmer/open/ather/plot'
import { dismissStartCard } from './lib/start-card.mts'

const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', '/tmp/m262')
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const errs: string[] = [], fails: string[] = []
const ok = (c: unknown, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails.push(m) }
const poll = async (fn: () => Promise<boolean>, ms = 60000, step = 700) => { const t = Date.now(); while (Date.now() - t < ms) { if (await fn().catch(() => false)) return true; await sleep(step) } return false }

const NAMES = ['dummy_ash', 'dummy_birch', 'dummy_cedar']
const K = NAMES.map(n => {
  const a = upsertGoogleAccount(`dummy-m188-${n}`, null, null)
  if (!a.username) { const c = claimUsername(a.user_id, n); if (!c.ok) throw new Error(`claim ${n}: ${JSON.stringify(c)}`) }
  return { id: a.user_id, name: n }
})
for (const a of K) for (const b of K) if (a.id < b.id) { const r = addFriend(a.id, b.name); if (r.ok || /already/i.test((r as { error?: string }).error ?? '')) acceptFriend(b.id, a.id) }
const ids = new Set(K.map(k => k.id))
const reset = () => {
  for (const k of K) { if (C.getCluster(k.id)) C.takeBackCorner(k.id) }
  for (const k of K) for (const o of C.offersFor(k.id)) C.answerOffer(k.id, o.cluster_id, o.quarter, false, 0, 0)
  // an OLD-shape ask (pre-M262 prod) or a pending one: offers these keepers proposed in clusters nobody stands in
  for (const k of K) { if ('cancelAsk' in C) (C as { cancelAsk: (u: string) => unknown }).cancelAsk(k.id) }
  for (const k of K) accountsDb().prepare('DELETE FROM cluster_offers WHERE proposed_by = ? AND cluster_id NOT IN (SELECT cluster_id FROM cluster_members)').run(k.id)
}
reset()
const [KA, KB] = K
// ★ M262 s2 spirit leg: a signed-in keeper's boot ADOPTS the account's save (cloud-sync decideBoot) and that replaces the
// localStorage seeds below, so the fox must live in the SERVER save too, as it does for a real keeper. Seed it there (garden keys).
const FOX_KEYS = (): Record<string, string> => ({
  'open.works.v1': JSON.stringify({ v: 1, rooms: [], chests: [], pieces: [{ id: 's0', item: 'spirit_planter', x: -134, z: 100, q: 0, placedAt: 1 }] }),
  'ather.grimoire.v1': JSON.stringify({ v: 1, pages: [{ species: 'fox', stage: 'seen', at: 1 }], pots: { s0: { seed: 'mana_seed_fox', at: Date.now() - 864e5, v: 2, tends: [], bloomed: true } }, met: [] }),
  'ather.spiritFollow.v1': JSON.stringify(['s0']), 'ather.spiritParty.v1': JSON.stringify(['s0']),
})
for (const k of [KA, KB]) {
  const row = getOpenSave(k.id); if (!row) continue   // no server save yet: the boot PUSHES the seeded local one
  const doc = JSON.parse(row.data) as { garden?: { keys?: Record<string, string> } }
  doc.garden = { ...(doc.garden ?? {}), keys: { ...(doc.garden?.keys ?? {}), ...FOX_KEYS() } }
  if (casOpenSave(k.id, row.rev, JSON.stringify(doc)) === null) throw new Error(`could not seed ${k.name}'s server save (stale rev)`)
}

const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding'] })
const TUT = { v: 1, live: false, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait', 'rinquest'], b2: 'accepted', baitDay: null, m70: 'none', m70node: null, m70side: 'none', folded: true }
const shot = async (p: Page, n: string) => { try { await p.screenshot({ path: `${out}/390-${n}.png` }) } catch { /* slow frame */ } }
const load = async (p: Page) => {
  await p.goto(`${url}/shimmer/open/ather?hour=14&mp=on`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!(window as any).__ather?.travel && !!(window as any).__ather?.state && !!(window as any).__mp, { timeout: 240000, polling: 1000 })
  await dismissStartCard(p)
}
const open = async (who: { id: string; name: string }): Promise<Page> => {
  const p = await (await br.createBrowserContext()).newPage()
  await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 1 })
  p.on('pageerror', e => errs.push(`${who.name}: ${String(e).slice(0, 180)}`))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.setCookie({ name: 'ather_session', value: mintSession(who.id, who.name), domain: new URL(url).hostname, path: '/', httpOnly: true })
  await p.evaluateOnNewDocument((tut: unknown, id: string) => {
    if (sessionStorage.getItem('m262')) return; sessionStorage.setItem('m262', '1')
    localStorage.setItem('ather:epoch', '2')
    const pre = `u:${id}:`
    localStorage.setItem(`${pre}ather:shimmer:birthRune`, 'star'); localStorage.setItem(`${pre}ather:shimmer:runes`, JSON.stringify(['star']))
    localStorage.setItem(`${pre}open.tutorial.v1`, JSON.stringify(tut))
    // M262 s2: one spirit walks with each (m259's pot shape), so the merged room shows her spirits too
    const pot = { seed: 'mana_seed_fox', at: Date.now() - 864e5, v: 2, tends: [], bloomed: true }
    localStorage.setItem(`${pre}open.works.v1`, JSON.stringify({ v: 1, rooms: [], chests: [], pieces: [{ id: 's0', item: 'spirit_planter', x: -134, z: 100, q: 0, placedAt: 1 }] }))
    localStorage.setItem(`${pre}ather.grimoire.v1`, JSON.stringify({ v: 1, pages: [{ species: 'fox', stage: 'seen', at: 1 }], pots: { s0: pot }, met: [] }))
    localStorage.setItem(`${pre}ather.spiritFollow.v1`, JSON.stringify(['s0'])); localStorage.setItem(`${pre}ather.spiritParty.v1`, JSON.stringify(['s0']))
  }, TUT, who.id)
  // the merge veil is short: record the moment it first shows, in the page, so a poll between frames cannot miss it
  await p.evaluateOnNewDocument(() => {
    const w = window as any; w.__m262veil = 0
    new MutationObserver(() => { if (!w.__m262veil && document.querySelector('[data-cluster-merge]')) w.__m262veil = Date.now() }).observe(document, { childList: true, subtree: true })
  })
  await load(p)
  return p
}
const side = { x: Math.cos(GATE_FACE), z: -Math.sin(GATE_FACE) }
const STAND = { x: CHORDSTONE.x + side.x * 2.4, z: CHORDSTONE.z + side.z * 2.4, yaw: Math.atan2(side.x, side.z) }
const openStone = async (p: Page) => {
  if (await p.$('[data-card="cluster"]')) return true
  for (let i = 0; i < 20 && (await p.evaluate(() => (window as any).__ather.zone())) !== 'plot'; i++) { await p.evaluate(() => (window as any).__ather.travel({ kind: 'home' })); await sleep(3000) }
  await poll(async () => { await p.evaluate((s: typeof STAND) => (window as any).__ather.tp(s.x, s.z, s.yaw), STAND); await sleep(900); return (await p.evaluate(() => (window as any).__ather.near()?.kind)) === 'chordstone' }, 40000)
  if (!(await p.$('[data-panel="chordstone"]'))) await p.keyboard.press('KeyE')
  const up = await poll(async () => !!(await p.$('[data-panel="chordstone"]')), 8000)
  if (up) await p.evaluate(() => { const b = [...document.querySelectorAll<HTMLElement>('[data-panel="chordstone"] button')].find(x => (x.textContent ?? '').trim().toLowerCase() === 'cluster'); b?.click() })
  return up && poll(async () => !!(await p.$('[data-card="cluster"]')), 5000)
}
const card = (p: Page) => p.evaluate(() => {
  const c = document.querySelector('[data-card="cluster"]')
  if (!c) return null
  return {
    mode: c.getAttribute('data-cluster-mode'),
    members: [...c.querySelectorAll('[data-cluster-seat][data-seat-kind="member"]')].map(s => s.getAttribute('data-seat-name')),
    asked: c.querySelector('[data-cluster-asked]')?.getAttribute('data-cluster-asked') ?? null,
    invite: c.querySelector('[data-cluster-invite]')?.textContent ?? null,
    err: c.querySelector('[data-cluster-err]')?.textContent ?? null,
  }
})
type Card = NonNullable<Awaited<ReturnType<typeof card>>>
const waitCard = (p: Page, f: (c: Card) => boolean, ms = 30000) => poll(async () => { const c = await card(p); return !!c && f(c) }, ms)
const click = (p: Page, sel: string) => p.evaluate((s: string) => { const b = document.querySelector<HTMLElement>(s); b?.click(); return !!b }, sel)
const apiView = (p: Page) => p.evaluate(() => fetch('/api/cluster', { cache: 'no-store' }).then(r => r.json())) as Promise<{ cluster: { members: { username: string }[] } | null }>
const veil = (p: Page) => p.evaluate(() => (window as any).__m262veil as number)
const nobodyIn = () => K.every(k => !C.getCluster(k.id))
const ask = async (A: Page) => { await openStone(A); await waitCard(A, c => c.mode === 'none' && !c.asked, 15000); return click(A, `[data-cluster-create="${KB.name}"]`) }
try {
  const A = await open(KA), B = await open(KB)
  // 1
  ok(await openStone(A), 'A: E at the Chordstone, the Cluster card')
  ok(await ask(A), `A asks ${KB.name} in ("Ask in")`)
  ok(await waitCard(A, c => c.asked === KB.name, 15000), `A's card shows the ask, waiting on ${KB.name} (${JSON.stringify(await card(A))})`)
  await sleep(2500)
  const a1 = await apiView(A)
  ok(!C.getCluster(KA.id) && a1.cluster === null, `★ 1. NOTHING MERGES on the ask: A stands in no cluster (record ${JSON.stringify(C.getCluster(KA.id)?.members.map(m => m.username) ?? null)}, A's own read ${JSON.stringify(a1.cluster?.members.map(m => m.username) ?? null)})`)
  ok((await card(A))?.members.length === 0, `A's card has no member seats while the ask waits`)
  ok(!(await veil(A)), 'no load screen on A for an ask')
  await shot(A, 'a-asked')
  // 2 decline
  ok(await openStone(B), 'B: the Cluster card')
  ok(await waitCard(B, c => !!c.invite && c.invite.includes(KA.name)), `B's card shows the invite naming ${KA.name} (${(await card(B))?.invite})`)
  await shot(B, 'b-invite')
  ok(await B.evaluate(() => { const b = [...document.querySelectorAll<HTMLElement>('[data-cluster-invite] button')].find(x => (x.textContent ?? '').trim() === 'No'); b?.click(); return !!b }), 'B: No')
  ok(await poll(async () => nobodyIn() && C.invitesFor(KB.id).length === 0, 15000), '★ 2. after No: nobody in a cluster, the invite gone')
  ok(await waitCard(A, c => !c.asked && c.members.length === 0, 20000), `A's card: the ask is gone, still in no cluster (${JSON.stringify(await card(A))})`)
  ok(!(await veil(A)) && !(await veil(B)), 'no load screen anywhere on a No')
  // 3 cancel
  ok(await ask(A), 'A asks again')
  ok(await waitCard(A, c => c.asked === KB.name, 15000) && await poll(async () => C.invitesFor(KB.id).length === 1, 10000), 'the ask stands, B holds the invite')
  ok(await click(A, '[data-cluster-cancel]'), 'A: Cancel')
  ok(await poll(async () => C.invitesFor(KB.id).length === 0 && nobodyIn(), 10000), '★ 3. after Cancel: B\'s invite gone, nobody in a cluster')
  ok(!(await veil(A)) && !(await veil(B)), 'no load screen on a Cancel')
  // 3b ★ M262 s2: an ask left unanswered for 10 min lapses (backdated in the record: 11 min old)
  ok(await ask(A), 'A asks (to be left waiting)')
  ok(await poll(async () => C.invitesFor(KB.id).length === 1, 10000), 'B holds the invite')
  accountsDb().prepare('UPDATE cluster_offers SET created_at = ? WHERE proposed_by = ?').run(Date.now() - 11 * 60_000, KA.id)
  ok(await poll(async () => C.invitesFor(KB.id).length === 0 && C.pendingAsks(KA.id).length === 0 && nobodyIn(), 10000), '★ 3b. an ask 11 min old is gone (B\'s invite, A\'s ask, nobody in)')
  ok(await waitCard(A, c => !c.asked && c.members.length === 0, 20000), `A's card: the lapsed ask is gone (${JSON.stringify(await card(A))})`)
  ok(!(await veil(A)) && !(await veil(B)), 'no load screen on a lapse')
  // 4 accept
  ok(await ask(A), 'A asks a third time')
  ok(await waitCard(B, c => !!c.invite && c.invite.includes(KA.name), 20000), 'B sees the invite')
  const t0 = Date.now()
  ok(await click(B, '[data-cluster-join]'), 'B: Join')
  ok(await poll(async () => !!(await veil(B)), 10000, 200), `★ 4. B gets the load screen on the yes (${((await veil(B)) - t0) / 1000} s)`)
  await shot(B, 'c-merge-veil-b')
  ok(await poll(async () => !!(await veil(A)), 20000, 300), `★ 4. A gets the load screen too, no reload (${((await veil(A)) - t0) / 1000} s after B's yes)`)
  await shot(A, 'c-merge-veil-a')
  const lifted = (p: Page) => poll(async () => !(await p.$('[data-cluster-merge]')), 20000)
  ok(await lifted(B) && await lifted(A), 'the load screen lifts on both')
  const zones = await Promise.all([A, B].map(p => p.evaluate(() => (window as any).__ather.zone())))
  ok(zones.every(z => z === 'plot'), `both stand home on the Green after it (${zones.join(', ')})`)
  const mates = await Promise.all([A, B].map(p => p.evaluate(() => (window as any).__ather.clusterMates?.() as string[] | undefined)))
  ok(mates[0]?.includes(KB.name) && mates[1]?.includes(KA.name), `★ each one's world draws the other's garden (A: ${JSON.stringify(mates[0])}, B: ${JSON.stringify(mates[1])})`)
  ok(C.getCluster(KA.id)?.members.length === 2 && C.getCluster(KA.id)?.members.find(m => m.user_id === KA.id)?.quarter === 'ne' && C.getCluster(KB.id)?.members.find(m => m.user_id === KB.id)?.quarter === 'nw', 'the record: A in ne, B in nw')
  // ★ M262 s2: ONE room, both on the asker's Green, each sees the other (and her spirit) within seconds
  const mpOf = (p: Page) => p.evaluate(() => { const m = (window as any).__mp; return { zone: m.zone(), room: m.room?.() ?? null, me: m.me(), peers: m.peers().map((q: any) => ({ id: q.id, name: q.name, x: q.x, z: q.z })) } })
  const spOf = (p: Page) => p.evaluate(() => { const s = (window as any).__mpSpirits; return { heard: s.heard(), drawn: s.drawn() } })
  const tSee = Date.now()
  const seen = await poll(async () => { const [a, b] = await Promise.all([mpOf(A), mpOf(B)]); return a.peers.some((q: any) => q.name === KB.name) && b.peers.some((q: any) => q.name === KA.name) }, 30000, 400)
  const [ma, mb] = await Promise.all([mpOf(A), mpOf(B)])
  ok(ma.zone === 'open:cluster' && mb.zone === 'open:cluster', `both in the cluster zone (${ma.zone}, ${mb.zone})`)
  ok(!!ma.room && ma.room === mb.room && /^party_CL/.test(ma.room), `★ s2. the SAME room id on both (${ma.room} / ${mb.room})`)
  ok(seen, `★ s2. each sees the other keeper (${((Date.now() - tSee) / 1000).toFixed(1)} s after the lift; A sees ${JSON.stringify(ma.peers.map((q: any) => q.name))}, B sees ${JSON.stringify(mb.peers.map((q: any) => q.name))})`)
  const dWire = Math.hypot(ma.me.x - mb.me.x, ma.me.z - mb.me.z)
  ok(dWire < 8, `★ s2. together on the asker's Green: ${dWire.toFixed(1)} m apart in the cluster's frame`)
  const GATE0 = { x: -212, z: 212 }
  ok(Math.hypot(ma.me.x - GATE0.x, ma.me.z - GATE0.z) < 9 && Math.hypot(mb.me.x - GATE0.x, mb.me.z - GATE0.z) < 9, `both by the gate (A ${JSON.stringify(ma.me)}, B ${JSON.stringify(mb.me)})`)
  { const bOnA = ma.peers.find((q: any) => q.name === KB.name); ok(!!bOnA && Math.hypot(bOnA.x - mb.me.x, bOnA.z - mb.me.z) < 2, `A draws B where B stands (A is ne: frames agree) (${JSON.stringify(bOnA)})`) }
  const idOf = (m: typeof ma, n: string) => m.peers.find((q: any) => q.name === n)?.id as string | undefined
  const spirits = await poll(async () => { const [sa, sb] = await Promise.all([spOf(A), spOf(B)]); const ib = idOf(ma, KB.name), ia = idOf(mb, KA.name)
    return !!ib && !!ia && (sa.heard[ib]?.length ?? 0) > 0 && (sb.heard[ia]?.length ?? 0) > 0 && sa.drawn.some((d: any) => d.peer === ib) && sb.drawn.some((d: any) => d.peer === ia) }, 30000, 500)
  ok(spirits, `★ s2. each draws the other's spirit (A heard ${JSON.stringify((await spOf(A)).heard)}, B heard ${JSON.stringify((await spOf(B)).heard)})`)
  await shot(A, 'e-together-a'); await shot(B, 'e-together-b')
  // reload B: back on her own Green, still in the cluster's one room
  await B.reload({ waitUntil: 'load', timeout: 240000 })
  await B.waitForFunction(() => !!(window as any).__ather?.state && !!(window as any).__mp, { timeout: 240000, polling: 1000 }); await dismissStartCard(B)
  ok(await poll(async () => { const [a, b] = await Promise.all([mpOf(A), mpOf(B)]); return !!b.room && b.room === a.room && a.peers.some((q: any) => q.name === KB.name) && b.peers.some((q: any) => q.name === KA.name) }, 60000, 700), `★ s2. B reloads: back in the shared room (${(await mpOf(B)).room}), they see each other again`)
  for (const [p, n] of [[A, 'A'], [B, 'B']] as const) {
    await openStone(p)
    ok(await waitCard(p, c => c.members.length === 2 && c.members.includes(KA.name) && c.members.includes(KB.name), 20000), `${n}'s Cluster card shows both (${JSON.stringify((await card(p))?.members)})`)
  }
  await shot(A, 'd-merged-a'); await shot(B, 'd-merged-b')
  ok(errs.length === 0, `0 page errors (${errs.length}${errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''})`)
} catch (e) {
  ok(false, `threw: ${String(e).slice(0, 300)}`)
} finally {
  reset()
  void ids
  await br.close()
}
console.log(fails.length ? `FAIL (${fails.length})` : 'ALL PASS')
process.exit(fails.length ? 1 : 0)
