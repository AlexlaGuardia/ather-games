// ── BETA M306 (Alex 11-30): "the areas in the map that were infected and turned into void.. then we reset the wilds but the ruined
// zones are still void". Cause: the keeper stands in a cluster, and the cluster's ONE Wilds record (M161, /api/cluster/ledger) held
// the lost zones; its union wrote them straight back into the save the Reset Wilds (M180) had just emptied.
// TEST keepers only (dummy_ash + its cluster mate dummy_birch). Runs on the box holding OWNER_KEY + ATHER_SESSION_SECRET:
//   OWNER_KEY=... ATHER_SESSION_SECRET=... npx tsx scripts/m306-reset-void-check.mts [--url https://ather.games] [--user dummy_ash] [--mate dummy_birch] [--no-page]
// 1 · seed: a LOST zone (an old stamp) in the keeper's save (spread map) AND in the cluster record (sent by her and by the mate)
// 2 · the owner resets her Wilds: the reply names the cluster; the record holds no lost zone, no clear, no retake
// 3 · the mate's save still holds the old Wilds and sends them: they do NOT come back; nor from her own (stale) contribution
// 4 · page (1280, the garden, never the Wilds): she opens the world, the cloud + the cluster sync run; her save (local + server)
//     holds no lost zone, the map reads the zone as not lost (__spreadMap.state); a reload keeps it; 0 page errors
import puppeteer, { type Page } from 'puppeteer-core'
import { existsSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { signJwt, SESSION_COOKIE, SESSION_TTL_SEC } from '../src/lib/accounts/session'
import { dismissStartCard } from './lib/start-card.mts'

const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const URL_ = flag('--url', 'https://ather.games'), USER = flag('--user', 'dummy_ash'), MATE = flag('--mate', 'dummy_birch'), PAGE = !process.argv.includes('--no-page')
const OWNER = process.env.OWNER_KEY, SECRET = process.env.ATHER_SESSION_SECRET
if (!OWNER || !SECRET) { console.log('FAIL need OWNER_KEY + ATHER_SESSION_SECRET'); process.exit(1) }
if (!/^dummy_/.test(USER) || !/^dummy_/.test(MATE)) { console.log('FAIL this check only ever runs on dummy_ test keepers'); process.exit(1) }
const DB = '/root/ather-games/data/accounts.db'
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: boolean, m: string) => { console.log(c ? '  ok  ' : '  FAIL', m); if (!c) fails++ }
// OLD = a second before this run starts: before THIS run's reset, after any earlier run's (whose `reset` stamp cuts an older seed: M306b)
const ZONE = 'z1,3', ZONE2 = 'z0,1', OLD = Date.now() - 1000

const ro = existsSync(DB) ? new DatabaseSync(DB, { readOnly: true }) : null
const acctOf = (u: string) => ro?.prepare('SELECT user_id, username FROM accounts WHERE username = ?').get(u) as { user_id: string; username: string } | undefined
// ── --audit <name> (M306b, Alex 11-30 05:44 "the void remains"): READ-ONLY, any keeper (it never writes, so it may name a real one).
//    Says where her lost zones live (her save's spread map, her cluster's record) and whether that record was reset since 5f28779f
//    (the `reset` stamp). Lost zones + no stamp = the Reset Wilds she ran was the pre-fix one: run it again. exit 1 = still void.
const AUDIT = process.argv.includes('--audit') ? flag('--audit', '') : null
if (AUDIT !== null) {
  const k = ro && AUDIT ? acctOf(AUDIT) : undefined
  if (!k) { console.log(`FAIL --audit: no keeper '${AUDIT}' (or no ${DB} on this box)`); process.exit(1) }
  const sv = ro!.prepare("SELECT data, rev FROM saves WHERE user_id = ? AND game = 'open'").get(k.user_id) as { data: string; rev: number } | undefined
  let mine: string[] = []
  try { const m = JSON.parse(JSON.parse(sv?.data ?? '{}').garden?.keys?.['ather.spreadmap.v1'] ?? '{}'); mine = Object.keys(m.lost ?? {}).sort() } catch { /* no map */ }
  const cm = ro!.prepare('SELECT cluster_id FROM cluster_members WHERE user_id = ?').get(k.user_id) as { cluster_id: string } | undefined
  const lr = cm ? ro!.prepare('SELECT data FROM cluster_ledgers WHERE cluster_id = ?').get(cm.cluster_id) as { data: string } | undefined : undefined
  const rec = lr ? JSON.parse(lr.data) as { lost?: Record<string, unknown>; reset?: number } : null
  const theirs = Object.keys(rec?.lost ?? {}).sort()
  console.log(`audit ${k.username} (${k.user_id}) save rev ${sv?.rev ?? '-'}`)
  console.log(`  save spread map lost: ${mine.join(' ') || '(none)'}`)
  console.log(`  cluster ${cm?.cluster_id ?? '(none)'} record lost: ${theirs.join(' ') || '(none)'} · reset stamp: ${rec?.reset ? new Date(rec.reset).toISOString() : '(never: no Reset Wilds since the M306 fix)'}`)
  const vo = mine.length > 0 || theirs.length > 0
  console.log(vo ? `  STILL VOID: ${[...new Set([...mine, ...theirs])].length} lost zones${rec && !rec.reset ? ' (the cluster record was never reset: run Reset Wilds on this keeper again)' : ''}` : '  CLEAR: no lost zone in her save or her cluster record')
  process.exit(vo ? 1 : 0)
}
const a = acctOf(USER), b = acctOf(MATE)
if (!a || !b) { console.log(`FAIL no account ${!a ? USER : MATE}`); process.exit(1) }
const cl = (uid: string) => (ro!.prepare('SELECT cluster_id FROM cluster_members WHERE user_id = ?').get(uid) as { cluster_id: string } | undefined)?.cluster_id
if (!cl(a.user_id) || cl(a.user_id) !== cl(b.user_id)) { console.log(`FAIL ${USER} and ${MATE} must stand in one cluster`); process.exit(1) }
const now = Math.floor(Date.now() / 1000)
const jwtOf = (x: { user_id: string; username: string }) => signJwt({ user_id: x.user_id, username: x.username, iat: now, exp: now + SESSION_TTL_SEC }, SECRET)
const JA = jwtOf(a), JB = jwtOf(b)
const H = { 'content-type': 'application/json', origin: URL_ }
const as = (jwt: string, path: string, body?: unknown) => fetch(URL_ + path, { method: body === undefined ? 'GET' : 'POST', headers: { ...H, cookie: `${SESSION_COOKIE}=${jwt}` }, body: body === undefined ? undefined : JSON.stringify(body), cache: 'no-store' })
const asOwner = (body: unknown) => fetch(URL_ + '/api/owner/reset-wilds', { method: 'POST', headers: { ...H, cookie: `ather_owner=${OWNER}` }, body: JSON.stringify(body) })
type Ledger = { clean: Record<string, number>; grey?: Record<string, number>; lost?: Record<string, { at: number; season: number }> }
const ledger = async (jwt: string, mine?: unknown) => ((await (await as(jwt, '/api/cluster/ledger', mine)).json()) as { ledger: Ledger | null }).ledger
const oldWilds = { v: 1, clean: { 'z0,2': OLD }, told: 0, grey: { 'z1,2': OLD }, lost: { [ZONE]: { at: OLD, season: 1 }, [ZONE2]: { at: OLD + 5, season: 1 } } }
type Doc = { garden: { keys: Record<string, string> }; [k: string]: unknown }
const serverLost = async () => { const j = await (await as(JA, '/api/saves/open')).json() as { doc: Doc | null }; const m = j.doc?.garden.keys['ather.spreadmap.v1']; try { return Object.keys(JSON.parse(m ?? 'null')?.lost ?? {}) } catch { return [] } }

try {
  // 1 · seed
  const lease = await (await as(JA, '/api/saves/open/lease', { device: 'm306-tool' })).json() as { doc: Doc | null; rev: number }
  if (lease.doc) {
    const g = lease.doc.garden.keys
    const map = (() => { try { return JSON.parse(g['ather.spreadmap.v1'] ?? 'null') } catch { return null } })() ?? { v: 1, seen: {}, first: true, grey: {}, zones: 1 }
    g['ather.spreadmap.v1'] = JSON.stringify({ ...map, zones: 1, seen: { ...map.seen, [ZONE]: OLD - 864e5 }, lost: { ...(map.lost ?? {}), [ZONE]: { at: OLD, season: 1, beam: OLD } } })
    const r = await as(JA, '/api/saves/open', { base_rev: lease.rev, device: 'm306-tool', doc: lease.doc })
    ok(r.ok, `1 seeded ${ZONE} LOST in ${USER}'s save (${r.status})`)
  } else ok(false, `1 ${USER} has no save to seed (open the world once as ${USER})`)
  await ledger(JA, oldWilds); const seeded = await ledger(JB, oldWilds)
  ok(!!seeded?.lost?.[ZONE] && !!seeded?.lost?.[ZONE2], `1 the cluster record holds the lost zones (${Object.keys(seeded?.lost ?? {}).join(',')})`)
  ok((await serverLost()).includes(ZONE), `1 server save: ${ZONE} lost`)

  // 2 · the owner's reset
  const dry = await (await asOwner({ username: USER, dry: true })).json() as { removed?: string[]; cluster?: string | null }
  const res = await (await asOwner({ username: USER })).json() as { removed?: string[]; cluster?: string | null; rev?: number }
  console.log(`  dry ${JSON.stringify(dry)} · reset ${JSON.stringify(res)}`)
  ok(!!res.removed?.includes('ather.spreadmap.v1'), `2 reset took the spread map out of the save (rev ${res.rev})`)
  ok(res.cluster === cl(a.user_id), `2 the reset reset the cluster record too (cluster ${res.cluster ?? 'none'})`)
  const after = await ledger(JA)
  ok(!after?.lost && !Object.keys(after?.clean ?? {}).length && !after?.grey, `2 ★ the record after the reset: no lost / clear / retake (${JSON.stringify(after)})`)

  // 3 · stale sends
  const viaMate = await ledger(JB, oldWilds)
  ok(!viaMate?.lost, `3 ★ the mate's save sends the old lost zones: not put back (${Object.keys(viaMate?.lost ?? {}).join(',') || 'none'})`)
  const viaOwn = await ledger(JA, oldWilds)
  ok(!viaOwn?.lost, `3 ★ her own stale page sends them: not put back (${Object.keys(viaOwn?.lost ?? {}).join(',') || 'none'})`)

  // 4 · the page
  if (PAGE) {
    const ARGS = ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
    const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ARGS })
    try {
      const p: Page = await br.newPage(); await p.setViewport({ width: 1280, height: 800 })
      await p.setCookie({ name: SESSION_COOKIE, value: JA, domain: new URL(URL_).hostname, path: '/', httpOnly: true, secure: URL_.startsWith('https'), sameSite: 'Lax' })
      const errs: string[] = []; p.on('pageerror', e => errs.push(String(e).slice(0, 160)))
      const read = () => p.evaluate((owner: string, z: string) => {
        let lost: string[] = []; try { lost = Object.keys(JSON.parse(localStorage.getItem(`u:${owner}:ather.spreadmap.v1`) ?? 'null')?.lost ?? {}) } catch { /* none */ }
        const sm = (window as any).__spreadMap?.(), st = sm?.state?.(z) ?? null, ng = sm?.neglect?.()
        return { lost, state: st as string | null, probeLost: ng ? Object.keys(ng.lost ?? {}) : null, cloud: (window as any).__openCloud?.state?.()?.mode ?? null }
      }, a.user_id, ZONE)
      const open = async () => { await p.goto(`${URL_}/shimmer/open/ather`, { waitUntil: 'load', timeout: 240000 }); try { await dismissStartCard(p, 5000) } catch { /* no card */ } await p.waitForFunction(() => !!(window as any).__ather?.state, { timeout: 240000 }).catch(() => {}) }
      await open()
      for (let i = 0; i < 30; i++) { const r = await read(); if (r.cloud === 'live') break; await sleep(2000) }
      await sleep(25000)   // the cluster sync runs every 10 s (use-cluster-ledger LEDGER_SYNC_MS): two rounds and more
      const r1 = await read(), s1 = await serverLost()
      ok(!r1.lost.length && !s1.length, `4 ★ the page after the reset: local lost [${r1.lost}], server lost [${s1}] (cloud ${r1.cloud})`)
      ok(r1.state !== 'lost' && !(r1.probeLost ?? []).length, `4 the map reads ${ZONE} as ${r1.state ?? '(map not loaded here)'}, not lost`)
      await p.reload({ waitUntil: 'load', timeout: 240000 }); try { await dismissStartCard(p, 5000) } catch { /* no card */ }
      await sleep(25000)
      const r2 = await read(), s2 = await serverLost()
      ok(!r2.lost.length && !s2.length && r2.state !== 'lost', `4 a reload keeps it: local lost [${r2.lost}], server [${s2}], map ${r2.state ?? '-'}`)
      ok(!errs.length, `4 0 page errors${errs.length ? ': ' + errs.join(' | ') : ''}`)
    } finally { await br.close() }
  }
} catch (e) { ok(false, `threw: ${String(e).slice(0, 200)}`) }
console.log(fails ? `m306-reset-void-check: ${fails} FAIL` : 'm306-reset-void-check: ALL PASS')
process.exit(fails ? 1 : 0)
