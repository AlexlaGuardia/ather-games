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
//   ★ M161 (Alex 11-28 join = union, leave = everything): seeded with DIFFERENT Wilds ledgers (server save + local), after the merge
//   both saves hold the union + the higher clue count; A clears a zone -> B's save has it; B leaves -> keeps it all (through a reload).
//   ★ M161 s2 (Alex 11-28 share both): seeded with DIFFERENT settlement infections -> both get one state (saved > held > lost);
//   A's grey takes z61,61 back -> retaken in B's save; A's own clock loses s90-3 -> lost on B; B leaves -> keeps both.
//   0 page errors. Cleanup: every test keeper takes back their corner / ask.
//   npx tsx scripts/m262-cluster-merge-check.mts [--url https://ather.games] [--out dir]
// ⚠ Writes the LIVE accounts db (data/accounts.db) for the test keepers only: run from the repo root, on the box.
import { INFECT_WEEK_MS } from '../src/app/shimmer/open/ather/infection'
import puppeteer, { type Page } from 'puppeteer-core'
import { readFileSync, mkdirSync } from 'node:fs'
if (!process.env.ATHER_SESSION_SECRET) {
  const m = readFileSync('.env', 'utf8').match(/^ATHER_SESSION_SECRET=(.*)$/m)
  if (m) process.env.ATHER_SESSION_SECRET = m[1].trim()
}
// ★ M161 s2b: the infections run for the OWNER only (use-infection.tsx useInfectionsOn = THE ONE SWITCH, M128). A runs as the owner so her
// own infection clock (and the check hook __infect, ?infect=1) is live; B stays a plain keeper whose save only the cluster ledger moves.
const OWNER_KEY = process.env.OWNER_KEY || /^OWNER_KEY=(.+)$/m.exec(readFileSync('.env', 'utf8'))?.[1]?.trim()
if (!OWNER_KEY) { console.error('no OWNER_KEY (A runs as the owner: the infections are owner-only)'); process.exit(2) }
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
// ★ BETA M161 leg: each keeper's Wilds ledger, DIFFERENT (A: z61,61 + z61,62, 2 clues; B: z61,62 + z63,63, 4 clues). The spread map's
// rule day sits far ahead so no grey roll can take a seeded zone during the run (spread-map rollSections), seen = when cleared.
const T0 = Date.now() - 3600_000
// ★ M161 s2: each keeper's settlement infection, DIFFERENT (A saved s90-1, lost s90-2, holds s90-3; B saved s90-2, lost s90-1 + s90-3).
// JOIN = the better state per place (saved > held > lost): both get saved s90-1 + s90-2, s90-3 held, nothing lost.
const NOW0 = Date.now()
const LEDGER_SEED: Record<string, { clean: string[]; told: number; inf: Record<string, unknown> }> = {
  [KA.id]: { clean: ['z61,61', 'z61,62'], told: 2, inf: { next: NOW0 + 9e6, active: { id: 's90-3', at: NOW0, online: 0, clue: 3, sent: ['start'] }, saved: ['s90-1'], lost: ['s90-2'], assigned: 3 } },
  [KB.id]: { clean: ['z61,62', 'z63,63'], told: 4, inf: { next: null, active: null, saved: ['s90-2'], lost: ['s90-1', 's90-3'], assigned: 4 } } }
const LEDGER_KEYS = (id: string): Record<string, string> => { const l = LEDGER_SEED[id]; return {
  'ather.nodes.v2': JSON.stringify({ v: 2, epoch: T0, at: T0, clean: l.clean }),
  'ather.spreadmap.v1': JSON.stringify({ v: 1, seen: Object.fromEntries(l.clean.map((z, i) => [z, T0 + i * 1000])), first: true, grey: {}, rule: { seed: 7, day: 1e9, since: T0 }, zones: 1 }),
  'ather.infection.v1': JSON.stringify({ v: 1, season: 1, told: l.told, ...l.inf }),
} }
for (const k of [KA, KB]) {
  const row = getOpenSave(k.id); if (!row) continue   // no server save yet: the boot PUSHES the seeded local one
  const doc = JSON.parse(row.data) as { garden?: { keys?: Record<string, string> } }
  doc.garden = { ...(doc.garden ?? {}), keys: { ...(doc.garden?.keys ?? {}), ...FOX_KEYS(), ...LEDGER_KEYS(k.id) } }
  if (casOpenSave(k.id, row.rev, JSON.stringify(doc)) === null) throw new Error(`could not seed ${k.name}'s server save (stale rev)`)
}

const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding'] })
const TUT = { v: 1, live: false, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait', 'rinquest'], b2: 'accepted', baitDay: null, m70: 'none', m70node: null, m70side: 'none', folded: true }
const shot = async (p: Page, n: string) => { try { await p.screenshot({ path: `${out}/390-${n}.png` }) } catch { /* slow frame */ } }
// wait for the game after a reload that may itself reload once more: out of a cluster, cloud-sync adopts the server copy of the
// save and reloads the page (cloud-sync.tsx adopt), which detaches the frame mid-wait. Retry the wait on THAT error only.
const settled = async (p: Page, fn: () => boolean) => {
  for (let i = 0; ; i++) {
    try { await p.waitForFunction(fn, { timeout: 240000, polling: 1000 }); return }
    catch (e) { if (i >= 3 || !/detached|context was destroyed|navigation/i.test(String(e))) throw e; await sleep(2000) }
  }
}
const load = async (p: Page) => {
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=14&mp=on&infect=1`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!(window as any).__ather?.travel && !!(window as any).__ather?.state && !!(window as any).__mp, { timeout: 240000, polling: 1000 })
  await dismissStartCard(p)
}
const open = async (who: { id: string; name: string }, asOwner = false): Promise<Page> => {
  const p = await (await br.createBrowserContext()).newPage()
  await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', e => errs.push(`${who.name}: ${String(e).slice(0, 180)}`))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  if (asOwner) await p.goto(`${url}/owner?key=${encodeURIComponent(OWNER_KEY!)}`, { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(() => {})
  await p.setCookie({ name: 'ather_session', value: mintSession(who.id, who.name), domain: new URL(url).hostname, path: '/', httpOnly: true })
  await p.evaluateOnNewDocument((tut: unknown, id: string, ledger: Record<string, string>) => {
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
    for (const [k, v] of Object.entries(ledger)) localStorage.setItem(`${pre}${k}`, v)   // M161
  }, TUT, who.id, LEDGER_KEYS(who.id))
  // the merge veil is short: record the moment it first shows, in the page, so a poll between frames cannot miss it
  await p.evaluateOnNewDocument(() => {
    const w = window as any; w.__m262veil = 0
    new MutationObserver(() => { if (!w.__m262veil && document.querySelector('[data-cluster-merge]')) w.__m262veil = Date.now() }).observe(document, { childList: true, subtree: true })
  })
  await load(p)
  return p
}
// what lies on top of the "Tap to start" card's centre when a tap will not close it (game or check: name it, never guess)
const cardWhy = (p: Page) => p.evaluate(() => {
  const el = [...document.querySelectorAll('div')].find(d => d.children.length === 0 && /^Tap to start$/i.test((d.textContent ?? '').trim()))
  if (!el) return 'card gone'; const r = el.getBoundingClientRect(), top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) as HTMLElement | null
  return `vis=${document.visibilityState} focus=${document.hasFocus()} top=${top === el ? 'the card' : (top?.outerHTML ?? 'null').slice(0, 220)}`
}).catch(e => String(e).slice(0, 80))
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
    inviteId: c.querySelector('[data-cluster-invite]')?.getAttribute('data-cluster-invite') ?? null,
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
  const A = await open(KA, true), B = await open(KB)
  console.log(`  (A at boot: hook ${await A.evaluate(() => !!(window as any).__infect)}, ${await A.evaluate(() => JSON.stringify((window as any).__infect?.state?.() ?? null))})`)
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
  const aPosts: string[] = []
  A.on('request', r => { if (r.method() === 'POST' && r.url().endsWith('/api/cluster')) aPosts.push(`> ${r.postData()}`) })
  A.on('response', async r => { if (r.request().method() === 'POST' && r.url().endsWith('/api/cluster')) aPosts.push(`< ${r.status()} ${(await r.text().catch(() => '')).slice(0, 120)}`) })
  ok(await ask(A), 'A asks a third time')
  await sleep(1500)
  console.log(`  (A's third ask: ${JSON.stringify(aPosts)}; A's card: ${JSON.stringify(await card(A))})`)
  // B's card must hold THIS ask, not the one that lapsed at 3b: her card re-reads every 8 s, and a Join on the lapsed card answers a
  // dead offer ('No such offer for you'). Pin it to the server's one live invite by id (data-cluster-invite = the cluster id).
  ok(await poll(async () => C.invitesFor(KB.id).length === 1, 10000), 'the server holds the third ask for B')
  const liveId = C.invitesFor(KB.id)[0]?.cluster_id
  ok(await waitCard(B, c => !!c.invite && c.invite.includes(KA.name) && c.inviteId === liveId, 20000), `B sees the invite, the live one (${liveId})`)
  // what B answers and what comes back (a red ★4 names its cause: a stale invite, a refused answer)
  const answers: string[] = []
  B.on('request', r => { if (r.method() === 'POST' && r.url().endsWith('/api/cluster')) answers.push(`> ${r.postData()}`) })
  B.on('response', async r => { if (r.request().method() === 'POST' && r.url().endsWith('/api/cluster')) answers.push(`< ${r.status()} ${(await r.text().catch(() => '')).slice(0, 160)}`) })
  console.log(`  (B's card before Join: ${JSON.stringify(await card(B))}; server: B's invites ${JSON.stringify(C.invitesFor(KB.id).map((i: any) => [i.cluster_id, i.quarter]))})`)
  const t0 = Date.now()
  ok(await click(B, '[data-cluster-join]'), 'B: Join')
  await sleep(2500)
  console.log(`  (B's answer: ${JSON.stringify(answers)}; B's card after: ${JSON.stringify(await card(B))})`)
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
  await B.waitForFunction(() => !!(window as any).__ather?.state && !!(window as any).__mp, { timeout: 240000, polling: 1000 }); await B.bringToFront(); await dismissStartCard(B).catch(async e => ok(false, `B's start card after the reload: ${String(e).slice(0, 120)} [${await cardWhy(B)}]`))   // a background tab takes no tap
  ok(await poll(async () => { const [a, b] = await Promise.all([mpOf(A), mpOf(B)]); return !!b.room && b.room === a.room && a.peers.some((q: any) => q.name === KB.name) && b.peers.some((q: any) => q.name === KA.name) }, 60000, 700), `★ s2. B reloads: back in the shared room (${(await mpOf(B)).room}), they see each other again`)
  for (const [p, n] of [[A, 'A'], [B, 'B']] as const) {
    await openStone(p)
    ok(await waitCard(p, c => c.members.length === 2 && c.members.includes(KA.name) && c.members.includes(KB.name), 20000), `${n}'s Cluster card shows both (${JSON.stringify((await card(p))?.members)})`)
  }
  await shot(A, 'd-merged-a'); await shot(B, 'd-merged-b')
  // ★ BETA M161: one Wilds ledger for the cluster. JOIN = UNION (zones + the higher clue count); A clears -> B has it; B leaves and
  // keeps it all (her own save, through a reload), A keeps all.
  const ledg = (p: Page) => p.evaluate(() => {
    const w = window as any, s = w.__ather.spread?.() as { clean: string[] } | null
    const k = Object.keys(localStorage).find(x => x.endsWith('ather.infection.v1')), inf = k ? JSON.parse(localStorage.getItem(k) ?? 'null') : null
    const km = Object.keys(localStorage).find(x => x.endsWith('ather.spreadmap.v1')), m = km ? JSON.parse(localStorage.getItem(km) ?? 'null') : null
    return { clean: s ? [...s.clean].sort() : null, told: inf?.told ?? null, on: w.__clusterLedger?.on?.() ?? null, grey: Object.keys(m?.grey ?? {}).sort(),
      inf: inf ? { saved: [...inf.saved].sort().join(), lost: [...inf.lost].sort().join(), held: inf.active?.id ?? null } : null }
  })
  const INF_JOIN = { saved: 's90-1,s90-2', lost: '', held: 's90-3' }, INF_LOST = { saved: 's90-1,s90-2', lost: 's90-3', held: null }
  const infIs = (x: { inf: unknown }, want: unknown) => JSON.stringify(x.inf) === JSON.stringify(want)
  const UNION = ['z61,61', 'z61,62', 'z63,63']
  const hasAll = (c: string[] | null, ids: string[]) => !!c && ids.every(z => c.includes(z))
  ok(await poll(async () => { const [a, b] = await Promise.all([ledg(A), ledg(B)]); return hasAll(a.clean, UNION) && hasAll(b.clean, UNION) && a.told === 4 && b.told === 4 }, 40000, 1000),
    `★ M161 JOIN = UNION: both saves hold every zone either cleared + the higher clue count (A ${JSON.stringify(await ledg(A))}, B ${JSON.stringify(await ledg(B))})`)
  { const rec = C.clusterLedger(KA.id, null); ok(rec.ok && hasAll(Object.keys(rec.value.clean), UNION) && rec.value.told === 4, `the cluster's one record on the server: ${rec.ok ? JSON.stringify(rec.value) : rec.error}`) }
  ok(await poll(async () => { const [a, b] = await Promise.all([ledg(A), ledg(B)]); return infIs(a, INF_JOIN) && infIs(b, INF_JOIN) }, 40000, 1000),
    `★ M161 s2 JOIN: two different settlement states merge per place (saved > held > lost), both see ONE state (A ${JSON.stringify((await ledg(A)).inf)}, B ${JSON.stringify((await ledg(B)).inf)}; A's own step events ${await A.evaluate(() => JSON.stringify((window as any).__infect?.events?.() ?? null))})`)
  // the grey takes z61,61 back on A's ground (wmGrey = rollSections' write) -> retaken in B's save too
  ok(await A.evaluate(() => (window as any).__ather.wmGrey('z61,61')), 'A: the grey takes z61,61 back (her ground)')
  ok(await poll(async () => { const b = await ledg(B); return !!b.clean && !b.clean.includes('z61,61') && b.grey.includes('z61,61') }, 40000, 1000),
    `★ M161 s2 RETAKE: a zone retaken for A is retaken in B's save (B ${JSON.stringify(await ledg(B))})`)
  // a change by one shows for the other: A's own infection clock runs out on s90-3 (__infect: a week passes, a week played) -> lost
  // (as __infect pass + play: the stamps move back a week, a week is played; the hook re-reads the save every tick and step() loses it)
  ok(await A.evaluate((wk: number) => { const f = (window as any).__infect; if (!f || f.state()?.active?.id !== 's90-3') return false; f.pass(wk + 5000); f.play(wk); return true }, INFECT_WEEK_MS),
    `A: a week passes and is played on s90-3 (__infect pass + play; her own step loses it) (hook ${await A.evaluate(() => !!(window as any).__infect)}, held ${await A.evaluate(() => (window as any).__infect?.state()?.active?.id ?? null)})`)
  ok(await poll(async () => infIs(await ledg(A), INF_LOST), 30000, 1000), `A's own rules lose s90-3 (${JSON.stringify((await ledg(A)).inf)})`)
  ok(await poll(async () => infIs(await ledg(B), INF_LOST), 40000, 1000), `★ M161 s2 a change by one shows for the other: s90-3 lost on B (${JSON.stringify((await ledg(B)).inf)})`)
  await shot(B, 'g-s2-b')
  const node = await A.evaluate(() => { const w = (window as any).__ather; const n = (w.wmNodes?.() ?? []) as { id: string; infected: boolean }[]; const pick = n.find(x => x.infected) ?? n[0]; return pick && w.wmClear(pick.id) ? pick.id : null })
  ok(!!node, `A clears a zone (${node})`)
  ok(!!node && await poll(async () => (await ledg(B)).clean?.includes(node!) ?? false, 40000, 1000), `★ M161 A's clear: B sees it cleared (${node} in B's save: ${(await ledg(B)).clean?.includes(node ?? '')})`)
  await shot(B, 'f-ledger-b')
  // B leaves (takes back her corner; her client hears it on its next cluster read)
  ok(C.takeBackCorner(KB.id).ok, 'B takes back her corner (leaves)')
  ok(await poll(async () => (await ledg(B)).on === false, 45000, 1000), 'B\'s client hears she is out')
  const keepB = [...UNION.filter(z => z !== 'z61,61'), ...(node ? [node] : [])]   // s2: z61,61 the grey took back for the cluster
  ok(hasAll((await ledg(B)).clean, keepB) && (await ledg(B)).told === 4, `★ M161 LEAVE = EVERYTHING: B keeps the union + A's new clear + 4 clues (${JSON.stringify(await ledg(B))})`)
  await sleep(4000)   // the cloud save carries it (use-cloud-save) before the reload adopts the server copy
  await B.reload({ waitUntil: 'load', timeout: 240000 })
  await settled(B, () => !!(window as any).__ather?.spread?.()); await B.bringToFront(); await dismissStartCard(B).catch(async e => ok(false, `B's start card after the M161 reload: ${String(e).slice(0, 120)} [${await cardWhy(B)}]`))
  ok(await poll(async () => hasAll((await ledg(B)).clean, keepB) && (await ledg(B)).told === 4, 20000, 1000), `★ M161 and after a reload, out of the cluster, it is still hers (${JSON.stringify(await ledg(B))})`)
  { const b = await ledg(B); ok(infIs(b, INF_LOST) && !b.clean?.includes('z61,61'), `★ M161 s2 LEAVE: B keeps the cluster's settlement state + the retake as of the leave, after a reload (${JSON.stringify(b)})`) }
  ok(hasAll((await ledg(A)).clean, keepB) && (await ledg(A)).told === 4, `A keeps all (${JSON.stringify(await ledg(A))})`)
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
