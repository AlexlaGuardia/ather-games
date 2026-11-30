// ── BETA M313 s1: saves, the owner cookie and the api stay NETWORK-ONLY under the service worker (box: needs the secret) ──
// A light page (/privacy, never a world), a dummy_ test keeper's session + the owner cookie, the worker registered and
// CONTROLLING the page; then from inside the page: the owner probe answers owner:true, the keeper's /api/saves/open
// round-trips (read, lease, write the same doc back at its rev, read again: rev moved), and not one of those responses
// came from the worker. 0 page errors.
//   OWNER_KEY=... ATHER_SESSION_SECRET=... npx tsx scripts/m313-pwa-box.mts [--url https://ather.games] [--user dummy_ash]
import puppeteer from 'puppeteer-core'
import { DatabaseSync } from 'node:sqlite'
import { signJwt, SESSION_COOKIE, SESSION_TTL_SEC } from '../src/lib/accounts/session'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const URL_ = flag('--url', 'https://ather.games').replace(/\/$/, ''), USER = flag('--user', 'dummy_ash')
const OWNER = process.env.OWNER_KEY, SECRET = process.env.ATHER_SESSION_SECRET
if (!OWNER || !SECRET) { console.log('FAIL need OWNER_KEY + ATHER_SESSION_SECRET'); process.exit(1) }
if (!/^dummy_/.test(USER)) { console.log('FAIL dummy_ test keepers only'); process.exit(1) }
let fails = 0
const ok = (c: boolean, m: string) => { console.log(c ? '  ok  ' : '  FAIL', m); if (!c) fails++ }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const ro = new DatabaseSync('/root/ather-games/data/accounts.db', { readOnly: true })
const a = ro.prepare('SELECT user_id, username FROM accounts WHERE username = ?').get(USER) as { user_id: string; username: string } | undefined
if (!a) { console.log(`FAIL no account ${USER}`); process.exit(1) }
const now = Math.floor(Date.now() / 1000)
const jwt = signJwt({ user_id: a.user_id, username: a.username, iat: now, exp: now + SESSION_TTL_SEC }, SECRET)
const br = await puppeteer.launch({ protocolTimeout: 120000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio'] })
const errs: string[] = [], viaSw: string[] = [], apiSeen: string[] = []
try {
  const ctx = await br.createBrowserContext(), p = await ctx.newPage(); await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  p.on('response', r => { const u = new URL(r.url()); if (u.pathname.startsWith('/api/') || r.request().resourceType() === 'document') { apiSeen.push(u.pathname); if (r.fromServiceWorker()) viaSw.push(u.pathname) } })
  await p.goto(`${URL_}/owner?key=${encodeURIComponent(OWNER)}`, { waitUntil: 'domcontentloaded', timeout: 60000 })
  await p.setCookie({ name: SESSION_COOKIE, value: jwt, domain: new URL(URL_).hostname, path: '/', httpOnly: true, secure: true, sameSite: 'Lax' })
  await p.goto(`${URL_}/privacy`, { waitUntil: 'load', timeout: 60000 })
  const ready = await p.evaluate(async () => { const r = await Promise.race([navigator.serviceWorker.ready.then(() => true), new Promise(f => setTimeout(() => f(false), 20000))]); return r })
  ok(ready === true, 'service worker registered + active')
  await p.reload({ waitUntil: 'load' }); await sleep(1000)
  ok(await p.evaluate(() => !!navigator.serviceWorker.controller), 'the page is controlled by the worker')
  const r = await p.evaluate(async (dev: string) => {
    const j = async (path: string, body?: unknown) => { const x = await fetch(path, { method: body === undefined ? 'GET' : 'POST', headers: { 'content-type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) }); return { s: x.status, j: await x.json().catch(() => null) as any } }
    const owner = await j('/api/owner')
    const read1 = await j('/api/saves/open')
    const lease = await j('/api/saves/open/lease', { device: dev })
    const write = lease.j?.doc ? await j('/api/saves/open', { base_rev: lease.j.rev, device: dev, doc: lease.j.doc }) : { s: 0, j: null }
    const read2 = await j('/api/saves/open')
    return { owner: owner.j, read1: { s: read1.s, rev: read1.j?.rev, has: !!read1.j?.doc }, lease: { s: lease.s, rev: lease.j?.rev }, write: { s: write.s, rev: write.j?.rev }, read2: { s: read2.s, rev: read2.j?.rev } }
  }, 'm313-pwa-box')
  console.log('  ROUNDTRIP', JSON.stringify(r))
  ok(r.owner?.owner === true, 'owner cookie still reaches the server: /api/owner says owner')
  ok(r.read1.s === 200 && r.read1.has, `the keeper's save reads (${r.read1.s}, rev ${r.read1.rev})`)
  ok(r.lease.s === 200 && r.write.s === 200, `lease + write-back answer 200 (${r.lease.s} / ${r.write.s})`)
  ok(r.read2.s === 200 && typeof r.read2.rev === 'number' && r.read2.rev > (r.read1.rev ?? -1), `read-back shows the write (rev ${r.read1.rev} -> ${r.read2.rev})`)
  ok(viaSw.length === 0 && apiSeen.filter(x => x.startsWith('/api/saves')).length >= 4, `no document or /api response came from the worker (${viaSw.join(' ') || 'none'} of ${apiSeen.length})`)
} catch (e) { ok(false, `crashed: ${String(e).slice(0, 300)}`) }
ok(errs.length === 0, `0 page errors (${errs.length}) ${errs.slice(0, 2).join(' | ')}`)
await br.close()
console.log(`m313-pwa-box: ${fails ? 'FAIL' : 'PASS'} (${fails} fail)`)
process.exit(fails ? 1 : 0)
