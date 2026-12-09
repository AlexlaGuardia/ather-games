// BETA M503 s8 (magi, 2026-12-09): the DAILY PACKET + 7-DAY STREAK is REAL on the default /magi (hub b). (s7 checked the
// ?keep=1|2|3 mocks; that param is gone, so its asserts moved here: the panel is on the no-param default.)
//   1. SIGNED OUT: the panel renders (7 tiles, day 1 = today), a sign-in line, Claim disabled; a stale ?keep=2|3 link
//      shows no mock track / goals; Play fully on screen; no sideways overflow
//   2. ★ SIGNED IN (test keeper dummy-m503-daily, never a real Google id; only ITS rows are reset): day 1 + Claim enabled;
//      tapping Claim grants ONE packet (the reveal opens; the account's collection +PACKET.cards, one magi_packets row at
//      price 0, one magi_daily row, Marks unchanged); the panel then reads Claimed with tile 1 done; a second claim the
//      same day = server 409 + nothing granted; a reload still reads Claimed (server state, not React state)
//   3. ★ RACE: two claims fired at once (a double tap / a second tab) = exactly one 200, one 409, one packet granted
//   s9 (review FAIL 12-09): signed out the button reads "Sign in" (ENABLED, was "Claim disabled": the assert's meaning changed
//      with the feature) and a tap starts the hub's Google sign-in (/api/auth/google/start?next=/magi, intercepted, never
//      followed); day 7 = the BIG day (its own marked tile, wider than the others, glowing border, 2 packet icons drawn, a
//      ribbon label); every day number sits INSIDE its tile (clear of the top border)
//   4. 0 page errors. Shots <out>/{signedout,before,after}-<w>.jpg
//   npx tsx scripts/m503-keep-check.mts [--url https://ather.games] [--out docs/looks/m503-s8-2026-12-09] [--sizes 390x844,1280x800]
// ⚠ Writes the LIVE accounts db (data/accounts.db) for the test keeper only: run from the repo root, on the box.
import puppeteer, { type Page } from 'puppeteer-core'
import { readFileSync, mkdirSync } from 'node:fs'
import { skipMagiTutorial } from './lib/magi-tutorial.mts'
if (!process.env.ATHER_SESSION_SECRET) {
  const m = readFileSync('.env', 'utf8').match(/^ATHER_SESSION_SECRET=(.*)$/m)
  if (m) process.env.ATHER_SESSION_SECRET = m[1].trim()
}
const { mintSession } = await import('../src/lib/accounts/session')
const { upsertGoogleAccount, claimUsername, accountsDb } = await import('../src/lib/accounts/db')
const P = await import('../src/lib/accounts/purse')
const C = await import('../src/lib/accounts/magi-collection')
const D = await import('../src/lib/accounts/magi-daily')
const { PACKET } = await import('../src/app/magii/lib/packets')

const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', 'docs/looks/m503-s8-2026-12-09')
const SIZES = flag('--sizes', '390x844,1280x800').split(',').map(x => { const [w, h] = x.split('x').map(Number); return { w, h } })
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const poll = async (fn: () => Promise<boolean>, ms = 30000, step = 300) => { const t = Date.now(); while (Date.now() - t < ms) { if (await fn().catch(() => false)) return true; await sleep(step) } return false }
let fail = 0, pass = 0
const ok = (c: unknown, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (c) pass++; else fail++ }
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1'
const br = await puppeteer.launch({ executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', protocolTimeout: 300000, args: ['--no-sandbox', '--disable-dev-shm-usage'] })
const host = new URL(url).hostname
const errors: string[] = []

// the test keeper
const a = upsertGoogleAccount('dummy-m503-daily', null, null)
if (!a.username) { const c = claimUsername(a.user_id, 'dummy_daily503'); if (!c.ok) throw new Error(`claim: ${JSON.stringify(c)}`) }
const uid = a.user_id
D.getDaily(uid)   // the tables exist
function reset() {
  for (const t of ['purses', 'purse_migrations', 'purse_tables', 'magi_cards', 'magi_packets', 'magi_daily'])
    accountsDb().prepare(`DELETE FROM ${t} WHERE user_id = ?`).run(uid)
  P.migrate(uid, 'magi:local', 30)
}
const db = () => ({
  total: C.getCollection(uid).total, packets: C.getCollection(uid).packets, marks: P.getPurse(uid).marks,
  daily: Number((accountsDb().prepare('SELECT COUNT(*) AS c FROM magi_daily WHERE user_id = ?').get(uid) as { c: number }).c),
  free: Number((accountsDb().prepare('SELECT COUNT(*) AS c FROM magi_packets WHERE user_id = ? AND price = 0').get(uid) as { c: number }).c),
})

async function open(w: number, h: number, q: string, signedIn: boolean): Promise<Page> {
  const ctx = await br.createBrowserContext()
  const p = await ctx.newPage()
  const tag = `${w} ${signedIn ? 'in' : 'out'} ${q || 'default'}`
  p.on('pageerror', e => errors.push(`${tag}: ${String((e as Error).message ?? e).slice(0, 160)}`))
  await skipMagiTutorial(p)
  const phone = w < 800
  if (phone) await p.setUserAgent(UA)
  await p.setViewport({ width: w, height: h, isMobile: phone, hasTouch: phone, deviceScaleFactor: phone ? 2 : 1 })
  if (signedIn) await p.setCookie({ name: 'ather_session', value: mintSession(uid, 'dummy_daily503'), domain: host, path: '/', httpOnly: true })
  const res = await p.goto(`${url}/magi${q}`, { waitUntil: 'networkidle2', timeout: 120000 })
  ok((res?.status() ?? 0) < 400, `${tag}: status ${res?.status()}`)
  await p.waitForSelector('[data-magi-home="b"] [data-home-play]', { timeout: 60000 })
  ok(await poll(() => p.evaluate(() => document.querySelector('[data-home-keep="1"]')?.getAttribute('data-keep-signed') !== '')), `${tag}: the panel loaded its server state`)
  await p.evaluate(() => document.fonts.ready); await sleep(600)   // UI settle (fonts), not a pass/fail wait
  return p
}
const panel = (p: Page) => p.evaluate(() => {
  const el = document.querySelector<HTMLElement>('[data-home-keep="1"]')
  const b = el?.getBoundingClientRect()
  const play = document.querySelector<HTMLElement>('[data-home-play]')!.getBoundingClientRect()
  const btn = el?.querySelector<HTMLButtonElement>('[data-keep-claim]')
  return {
    n: document.querySelectorAll('[data-home-keep]').length,
    box: b ? { x: b.left, y: b.top, w: b.width, h: b.height, r: b.right, bot: b.bottom } : null,
    day: el?.dataset.keepDay ?? '', claimed: el?.dataset.keepClaimed ?? '', signed: el?.dataset.keepSigned ?? '',
    tiles: el ? [...el.querySelectorAll<HTMLElement>('[data-keep-tile]')].map(t => t.dataset.keepTile) : [],
    btn: btn ? { dis: btn.disabled, text: btn.innerText.replace(/\s+/g, ' ').trim() } : null,
    signin: !!el?.querySelector('[data-keep-signin]'), text: el?.innerText.replace(/\s+/g, ' ').trim() ?? '',
    mocks: document.querySelectorAll('[data-keep-track],[data-keep-goals],[data-home-keep="2"],[data-home-keep="3"]').length,
    play: { top: play.top, bot: play.bottom }, vh: innerHeight, vw: innerWidth,
    action: btn?.dataset.keepAction ?? '',
    big: (() => {
      const ts = el ? [...el.querySelectorAll<HTMLElement>('[data-keep-tile]')] : []
      const t7 = ts[6], t1 = ts[0]
      if (!t7 || !t1) return null
      return { marked: t7.dataset.keepBig === '1', others: ts.slice(0, 6).filter(t => t.dataset.keepBig).length,
        w7: t7.getBoundingClientRect().width, w1: t1.getBoundingClientRect().width,
        packs: t7.querySelectorAll('.mk-pack').length, label: t7.querySelector('[data-keep-bigday]')?.textContent ?? '',
        glow: getComputedStyle(t7).animationName }
    })(),
    nums: el ? [...el.querySelectorAll<HTMLElement>('[data-keep-tile]')].map(t => {
      const a = t.getBoundingClientRect(), n = t.querySelector<HTMLElement>('[data-keep-daynum]')?.getBoundingClientRect()
      return n ? n.top >= a.top + 2 && n.left >= a.left + 2 && n.bottom <= a.bottom - 2 : false
    }) : [],
    sideways: document.documentElement.scrollWidth > innerWidth + 1,
  }
})
type Panel = Awaited<ReturnType<typeof panel>>
const fits = (tag: string, r: Panel) => {
  ok(r.n === 1 && !!r.box && r.box.w > 200 && r.box.x >= 0 && r.box.r <= r.vw + 0.5 && r.box.y >= 0 && r.box.bot <= r.vh,
    `${tag}: one panel, on screen (${r.box && `${Math.round(r.box.w)}x${Math.round(r.box.h)} @${Math.round(r.box.x)},${Math.round(r.box.y)}`})`)
  ok(r.play.top >= 0 && r.play.bot <= r.vh, `${tag}: Play fully on screen (${Math.round(r.play.top)}..${Math.round(r.play.bot)} of ${r.vh})`)
  ok(!r.sideways, `${tag}: no sideways overflow`)
}
const post = (p: Page, day: string) => p.evaluate(async (day) => {
  const r = await fetch('/api/magi/daily', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ op: 'claim', day }) })
  return { status: r.status, body: await r.json().catch(() => null) as { code?: string } | null }
}, day)
const serverDay = (p: Page) => p.evaluate(async () => (await (await fetch('/api/magi/daily', { cache: 'no-store' })).json()) as { day: string; ladder: number; claimed: boolean; signedIn: boolean })

try {
  for (const { w, h } of SIZES) {
    // 1. signed out
    {
      const p = await open(w, h, '', false)
      const r = await panel(p); console.log(`  out ${w}: ${JSON.stringify({ ...r, text: r.text.slice(0, 60) })}`)
      fits(`${w} signed out`, r)
      ok(r.signed === '0' && r.signin && r.text.includes('Sign in to claim'), `${w} signed out: the sign-in line ("${r.text.slice(0, 50)}")`)
      ok(r.day === '1' && r.tiles.join() === 'today,later,later,later,later,later,later', `${w} signed out: day 1, 7 tiles (${r.tiles})`)
      ok(!!r.btn && !r.btn.dis && r.action === 'signin' && r.btn.text.includes('Sign in') && !r.btn.text.includes('Claim'),
        `${w} ★ s9 signed out: the button reads Sign in, enabled ("${r.btn?.text}", ${r.action})`)
      ok(!!r.big && r.big.marked && r.big.others === 0 && r.big.w7 > r.big.w1 * 1.3 && r.big.packs === 2 && r.big.label.length > 0 && r.big.glow === 'mk-big',
        `${w} ★ s9 day 7 = the big day: ${JSON.stringify(r.big && { ...r.big, w7: Math.round(r.big.w7), w1: Math.round(r.big.w1) })}`)
      ok(r.nums.length === 7 && r.nums.every(Boolean), `${w} ★ s9 day numbers inside their tiles (${r.nums})`)
      await p.screenshot({ path: `${out}/signedout-${w}.jpg`, type: 'jpeg', quality: 85 })
      {
        let hit = ''
        await p.setRequestInterception(true)
        p.on('request', rq => { if (rq.url().includes('/api/auth/google/start')) { hit = rq.url(); void rq.abort() } else void rq.continue() })
        await p.click('[data-home-keep="1"] [data-keep-claim]')
        await poll(async () => hit !== '', 15000)
        const u = hit ? new URL(hit) : null
        ok(!!u && u.pathname === '/api/auth/google/start' && (u.searchParams.get('next') ?? '').startsWith('/magi'),
          `${w} ★ s9 signed out: Sign in opens the hub's sign-in (${hit ? u!.pathname + u!.search : 'no request'})`)
      }
      await p.close()
      for (const q of ['?keep=2', '?keep=3']) {
        const j = await open(w, h, q, false)
        const rq = await panel(j)
        ok(rq.mocks === 0 && rq.n === 1, `${w} ${q} (old mock link): only the real panel, no mock track/goals (${rq.mocks})`)
        await j.close()
      }
    }
    // 2. signed in: claim day 1
    {
      reset()
      const b0 = db()
      const p = await open(w, h, '', true)
      const r = await panel(p); console.log(`  in ${w}: ${JSON.stringify({ ...r, text: r.text.slice(0, 60) })}`)
      fits(`${w} signed in`, r)
      ok(r.signed === '1' && r.day === '1' && r.claimed === '0' && !!r.btn && !r.btn.dis && r.btn.text.includes('Claim'), `${w} ★ signed in: day 1 + Claim enabled (${r.day}, "${r.btn?.text}")`)
      ok(r.text.includes('Day 1 of 7') && r.tiles[0] === 'today', `${w} signed in: "Day 1 of 7", tile 1 = today`)
      await p.screenshot({ path: `${out}/before-${w}.jpg`, type: 'jpeg', quality: 85 })
      await p.click('[data-home-keep="1"] [data-keep-claim]')
      ok(await poll(() => p.evaluate(() => !!document.querySelector('[data-magi-reveal]'))), `${w} ★ Claim opens the packet reveal`)
      const nCards = await p.evaluate(() => document.querySelectorAll('[data-magi-reveal] [data-reveal-card]').length)
      const b1 = db()
      ok(nCards === PACKET.cards && b1.total === b0.total + PACKET.cards && b1.packets === b0.packets + 1 && b1.free === 1,
        `${w} ★ claim granted ONE packet: reveal ${nCards} cards, collection ${b0.total} -> ${b1.total}, packets ${b0.packets} -> ${b1.packets} (price 0)`)
      ok(b1.marks === b0.marks && b1.daily === 1, `${w} claim: Marks unchanged (${b0.marks} -> ${b1.marks}), one magi_daily row (${b1.daily})`)
      // close the reveal (Show all, Done)
      await p.click('[data-magi-reveal-done]'); await sleep(300)
      await p.click('[data-magi-reveal-done]')
      ok(await poll(() => p.evaluate(() => !document.querySelector('[data-magi-reveal]'))), `${w} the reveal closes`)
      const r2 = await panel(p)
      ok(r2.claimed === '1' && !!r2.btn && r2.btn.dis && r2.btn.text.includes('Claimed') && r2.tiles[0] === 'done', `${w} ★ after: Claimed, disabled, tile 1 done (${r2.tiles[0]}, "${r2.btn?.text}")`)
      await p.screenshot({ path: `${out}/after-${w}.jpg`, type: 'jpeg', quality: 85 })
      const sd = await serverDay(p)
      const again = await post(p, sd.day)
      const b2 = db()
      ok(again.status === 409 && again.body?.code === 'claimed', `${w} ★ second claim same day: server ${again.status} ${again.body?.code}`)
      ok(b2.total === b1.total && b2.packets === b1.packets && b2.daily === 1, `${w} ★ the refused claim granted nothing (${b2.total} cards, ${b2.packets} packets)`)
      const stale = await post(p, '2020-01-01')
      ok(stale.status === 409 && stale.body?.code === 'stale', `${w} stale day refused (${stale.status} ${stale.body?.code})`)
      await p.close()
      const q = await open(w, h, '', true)
      const r3 = await panel(q)
      ok(r3.claimed === '1' && r3.day === '1' && !!r3.btn && r3.btn.dis, `${w} ★ reload: still Claimed (server state)`)
      // 3. race
      reset()
      const b3 = db()
      // (no named arrow inside evaluate: tsx injects __name, which the page does not have)
      const rs = await q.evaluate(async (day) => Promise.all([0, 1].map(() =>
        fetch('/api/magi/daily', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ op: 'claim', day }) }).then(r => r.status))), sd.day)
      const b4 = db()
      ok(rs.slice().sort().join() === '200,409' && b4.total === b3.total + PACKET.cards && b4.packets === b3.packets + 1 && b4.daily === 1,
        `${w} ★ two claims at once: ${rs} -> one packet (${b3.total} -> ${b4.total} cards, ${b4.daily} row)`)
      await q.close()
    }
  }
} finally { await br.close() }
ok(errors.length === 0, `0 page errors ${errors.join(' | ')}`)
console.log(fail ? `FAIL (${fail} fail, ${pass} pass)` : `ALL PASS (${pass})`)
process.exit(fail ? 1 : 0)
