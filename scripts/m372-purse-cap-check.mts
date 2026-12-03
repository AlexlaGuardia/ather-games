// BETA M372 purse hardening, on prod (box: needs OWNER_KEY + ATHER_SESSION_SECRET from .env; writes only the test keeper's rows).
// Run: OWNER_KEY=... npx tsx scripts/m372-purse-cap-check.mts [--url https://ather.games]
//   1. a direct POST of +5,000,000 by a signed-in NON-owner (test keeper dummy_purse_w) is CLAMPED to the per-move cap, the reply
//      says clamped, and the purse_anomalies table logs it (asked, credited, source)
//   2. the largest legit single credit (the tycoon's max away pay, derived from economy/tycoon.ts) lands IN FULL
//   3. the OWNER (ather_owner cookie) +100,000 is not capped, then is taken back
//   4. 0 page errors (the /api/purse page + /magi signed in)
import puppeteer, { type Page } from 'puppeteer-core'
import { skipMagiTutorial } from './lib/magi-tutorial.mts'  // M401 s5: the lesson offer now shows on desktop too
import { readFileSync } from 'node:fs'
import { BIZ_KINDS, MAX_OWNED, MAX_CATCHUP_MIN, rateOf, type BizKind } from '../src/app/shimmer/open/economy/tycoon'

if (!process.env.ATHER_SESSION_SECRET) {
  const m = readFileSync('.env', 'utf8').match(/^ATHER_SESSION_SECRET=(.*)$/m)
  if (m) process.env.ATHER_SESSION_SECRET = m[1].trim()
}
if (!process.env.OWNER_KEY) throw new Error('needs OWNER_KEY (leg 3 is the owner bypass)')
const { mintSession } = await import('../src/lib/accounts/session')
const { upsertGoogleAccount, claimUsername, accountsDb } = await import('../src/lib/accounts/db')
const P = await import('../src/lib/accounts/purse')

const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games')
const errs: string[] = [], fails: string[] = []
const ok = (c: unknown, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails.push(m) }

const a = upsertGoogleAccount('dummy-m368-purse-world', null, null)
if (!a.username) { const c = claimUsername(a.user_id, 'dummy_purse_w'); if (!c.ok) throw new Error(`claim w: ${JSON.stringify(c)}`) }
const uid = a.user_id
P.getPurse(uid)
const reset = () => { for (const t of ['purses', 'purse_moves', 'purse_anomalies']) accountsDb().prepare(`DELETE FROM ${t} WHERE user_id = ?`).run(uid) }
reset()
const logged = () => accountsDb().prepare('SELECT amount, credited, source FROM purse_anomalies WHERE user_id = ? ORDER BY id DESC').all(uid) as unknown as { amount: number; credited: number; source: string }[]

let best = 0
const rec = (i: number, cur: BizKind[]) => {
  if (cur.length === MAX_OWNED) { best = Math.max(best, rateOf(cur.map((k, j) => ({ lotId: 'l' + j, kind: k, tier: 2 as const, paid: 0 })))); return }
  for (let j = i; j < BIZ_KINDS.length; j++) rec(j, [...cur, BIZ_KINDS[j]])
}
rec(0, [])
const AWAY_MAX = Math.ceil(best * MAX_CATCHUP_MIN)

const br = await puppeteer.launch({ executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', protocolTimeout: 120000, args: ['--no-sandbox', '--disable-dev-shm-usage'] })
const host = new URL(url).hostname
const ctx = await br.createBrowserContext()
const p: Page = await ctx.newPage()
await p.setViewport({ width: 1280, height: 800 })
p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
await p.setCookie({ name: 'ather_session', value: mintSession(uid, 'dummy_purse_w'), domain: host, path: '/', httpOnly: true })
await p.goto(`${url}/api/purse`, { waitUntil: 'load', timeout: 60000 })
const api = (body: Record<string, unknown>) => p.evaluate(async (b: Record<string, unknown>) => { const r = await fetch('/api/purse', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) }); return { status: r.status, j: await r.json() } }, body)

try {
  ok(P.getPurse(uid).marks === 0, 'reset: the test keeper purse is 0')
  // 1 · the mint
  const m = await api({ op: 'move', delta: 5_000_000 })
  ok(m.status === 200 && m.j.clamped === true && m.j.credited === P.MOVE_CREDIT_CAP && P.getPurse(uid).marks === P.MOVE_CREDIT_CAP, `1. ★ +5,000,000 by a non-owner is CLAMPED to ${P.MOVE_CREDIT_CAP}: ${JSON.stringify(m.j)}, server ${P.getPurse(uid).marks}`)
  const l = logged()
  ok(l.length === 1 && l[0].amount === 5_000_000 && l[0].credited === P.MOVE_CREDIT_CAP && l[0].source === 'move:cap', `1. ★ logged to purse_anomalies: ${JSON.stringify(l[0])}`)
  const back = await api({ op: 'move', delta: -P.MOVE_CREDIT_CAP })
  ok(back.status === 200 && back.j.marks === 0, `1. taken back -> ${back.j.marks}`)
  // 2 · the legit max business pay
  const g = await api({ op: 'move', delta: AWAY_MAX })
  ok(g.status === 200 && g.j.credited === AWAY_MAX && g.j.clamped === false && P.getPurse(uid).marks === AWAY_MAX, `2. ★ the legit max business away pay ${AWAY_MAX} lands IN FULL: ${JSON.stringify(g.j)}`)
  ok(logged().length === 1, '2. and is not logged as an anomaly')
  await api({ op: 'move', delta: -AWAY_MAX })
  // 3 · owner
  await p.setCookie({ name: 'ather_owner', value: process.env.OWNER_KEY!, domain: host, path: '/', httpOnly: true })
  const o = await api({ op: 'move', delta: 100_000 })
  ok(o.status === 200 && o.j.credited === 100_000 && o.j.clamped === false && P.getPurse(uid).marks === 100_000, `3. ★ OWNER +100,000 lands uncapped: ${JSON.stringify(o.j)}`)
  const ob = await api({ op: 'move', delta: -100_000 })
  ok(ob.status === 200 && ob.j.marks === 0 && P.getPurse(uid).marks === 0, `3. and is taken back -> ${ob.j.marks}`)
  // 4 · a real page, signed in
  const mp = await ctx.newPage(); mp.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await skipMagiTutorial(mp)  // M401 s5: past the first-visit lesson offer (desktop too)
  await mp.setViewport({ width: 1280, height: 800 })
  await mp.goto(`${url}/magi`, { waitUntil: 'networkidle2', timeout: 90000 })
  await new Promise(r => setTimeout(r, 3000))
  ok(errs.length === 0, `4. 0 page errors${errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''}`)
} finally {
  reset()
  await br.close()
}
console.log(fails.length ? `FAIL ${fails.length}` : 'ALL PASS')
process.exit(fails.length ? 1 : 0)
