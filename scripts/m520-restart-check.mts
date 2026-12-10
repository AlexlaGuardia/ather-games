// M520 s3 prod check: a Crucible chord party + its place in the line SURVIVE a prod restart (deploy). No browser: the queue API only.
// Run it in the background, then deploy (coord build). It makes a party (host H invites mate M, M says yes, H launches, H joins the
// line with the chord), keeps both pages polling every 1.5 s, watches /api/build-id, and after the build id changes reads:
//   r1  the first host poll after the restart is still 'waiting' (not 'left' = the line forgot it), same unit size
//   r2  the mate still reads 'yes' on the same chord, with the host's search (the party survived)
//   r3  the search clock carried on (waited after >= waited before; time stops while down, never resets)
// FAIL before M520 s3 (in-memory line: r1 'left', r2 'none'); PASS after.
// Usage: npx tsx scripts/m520-restart-check.mts [--base https://ather.games] [--max-s 900]
const arg = (k: string, d: string) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d }
const BASE = arg('--base', 'https://ather.games'), MAX_S = Number(arg('--max-s', '900'))
const tag = Math.random().toString(36).slice(2, 8)
const H = { guest: 'm520h' + tag, me: 'm520lookH' + tag }, M = { guest: 'm520m' + tag, me: 'm520lookM' + tag }
const chord = 'M520R' + tag
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
async function post(body: Record<string, unknown>) {
  try {
    const r = await fetch(BASE + '/api/crucible/queue', { method: 'POST', headers: { 'content-type': 'application/json', origin: BASE }, body: JSON.stringify(body) })
    return r.ok ? await r.json() as Record<string, unknown> : { http: r.status }
  } catch (e) { return { down: String((e as Error).message).slice(0, 60) } }
}
async function buildId() { try { const r = await fetch(BASE + '/api/build-id', { cache: 'no-store' }); return r.ok ? (await r.text()).trim() : null } catch { return null } }

async function makeParty() {
  await post({ op: 'invite', guest: H.guest, chord, me: H.me, name: 'Check', mates: [{ id: M.me, name: 'Mate' }] })
  await post({ op: 'invites', guest: M.guest, chord, me: M.me })
  await post({ op: 'answer', guest: M.guest, chord, me: M.me, yes: true })
  await post({ op: 'launch', guest: H.guest, chord, me: H.me })
}

let fails = 0
const ok = (c: boolean, l: string) => { console.log(`${c ? 'PASS' : 'FAIL'}  ${l}`); if (!c) fails++ }

const id0 = await buildId()
console.log(`start build ${id0} chord ${chord}`)
await makeParty()
let last: { t: Record<string, unknown>; v: Record<string, unknown> } | null = null, after: typeof last = null
const t0 = Date.now()
while ((Date.now() - t0) / 1000 < MAX_S) {
  const t = await post({ op: 'join', guest: H.guest, chord, me: H.me })
  const v = await post({ op: 'invites', guest: M.guest, chord, me: M.me })
  const id = await buildId()
  if ('down' in t || 'http' in t) { await sleep(1000); continue }   // the restart window: the server is not answering
  if (id && id0 && id !== id0) { after = { t, v }; console.log(`restart seen: build ${id0} -> ${id}`); break }
  if (t.state === 'matched' || v.state === 'none' || v.state === 'no') {   // pre-restart: the 300 s search ran out; start over
    await post({ op: 'leave', guest: H.guest, chord, me: H.me }); await makeParty(); last = null; continue
  }
  last = { t, v }
  await sleep(1500)
}
if (!after || !last) { console.log('FAIL  no restart seen inside --max-s (or no poll before it)'); process.exit(1) }
console.log('before', JSON.stringify(last.t), JSON.stringify({ state: last.v.state, search: last.v.search }))
console.log('after ', JSON.stringify(after.t), JSON.stringify({ state: after.v.state, search: after.v.search }))
ok(after.t.state === 'waiting' && after.t.size === last.t.size, `r1 host still in the line after the restart (${after.t.state}, size ${after.t.size})`)
ok(after.v.state === 'yes' && !!after.v.search, `r2 mate still in the party, sees the search (${after.v.state})`)
ok(typeof after.t.waited === 'number' && typeof last.t.waited === 'number' && after.t.waited >= last.t.waited, `r3 search clock carried on (${last.t.waited} -> ${after.t.waited} ms)`)
await post({ op: 'leave', guest: H.guest, chord, me: H.me })
console.log(fails ? `FAIL ${fails}` : 'ALL PASS')
process.exit(fails ? 1 : 0)
