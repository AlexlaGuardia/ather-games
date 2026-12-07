// BETA M496: prod smoke after the deleteAccount change. READ ONLY: never deletes, never POSTs. A signed-in test keeper
// (dummy-m389-packets, made by the M389 check; never a real Google id, never Alex) reads its account + Magi + purse over HTTP,
// and the anonymous pages load. Also asserts the live build carries M496 (the accounts module in the server bundle is not
// checkable from outside, so this is "nothing that reads these tables broke").
//   npx tsx scripts/m496-magi-accounts-smoke.mts [--url https://ather.games]
import { readFileSync } from 'node:fs'
if (!process.env.ATHER_SESSION_SECRET) {
  const m = readFileSync('.env', 'utf8').match(/^ATHER_SESSION_SECRET=(.*)$/m)
  if (m) process.env.ATHER_SESSION_SECRET = m[1].trim()
}
const { mintSession } = await import('../src/lib/accounts/session')
const { getAccountByUsername } = await import('../src/lib/accounts/db')
const i = process.argv.indexOf('--url'); const url = i > 0 ? process.argv[i + 1] : 'https://ather.games'
const fails: string[] = []
const ok = (c: unknown, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails.push(m) }

const acct = getAccountByUsername('dummy_packets')
ok(acct, 'test keeper dummy_packets exists (read only, not created here)')
const cookie = acct ? `ather_session=${mintSession(acct.user_id, 'dummy_packets')}` : ''
const get = async (path: string, auth: boolean) => {
  const r = await fetch(url + path, { headers: auth ? { cookie } : {}, redirect: 'manual' })
  const t = await r.text()
  let j: unknown = null; try { j = JSON.parse(t) } catch { /* html */ }
  return { status: r.status, t, j: j as Record<string, unknown> | null }
}
const page = await get('/magi', false)
ok(page.status === 200 && /Magi/.test(page.t), `/magi 200 (${page.status})`)
const sess = await get('/api/auth/session', true)
ok(sess.status === 200 && JSON.stringify(sess.j).includes('dummy_packets'), `/api/auth/session signed in as the keeper (${sess.status})`)
const purse = await get('/api/purse', true)
ok(purse.status === 200 && typeof (purse.j as { marks?: unknown })?.marks === 'number', `/api/purse reads a balance (${purse.status} ${purse.t.slice(0, 80)})`)
const deck = await get('/api/magi/deck', true)
ok(deck.status === 200 && !!(deck.j as { deck?: unknown })?.deck, `/api/magi/deck reads the deck (${deck.status})`)
const store = await get('/api/magi/store', true)
ok(store.status === 200, `/api/magi/store reads (${store.status} ${store.t.slice(0, 80)})`)
const pk = await get('/api/magi/packet', true)
ok(pk.status === 200, `/api/magi/packet reads the collection (${pk.status} ${pk.t.slice(0, 80)})`)
const anon = await get('/api/purse', false)
ok(anon.status === 401, `/api/purse anonymous is refused (${anon.status})`)
console.log(fails.length ? `FAIL ${fails.length}` : 'ALL PASS')
process.exit(fails.length ? 1 : 0)
