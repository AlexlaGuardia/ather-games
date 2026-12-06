// Proves scripts/lib/arcade-post-guard.mts without touching ANY leaderboard: a throwaway local http server serves a
// page that POSTs to /api/arcade/leaderboard (fetch, sendBeacon, XHR) and counts what actually arrives.
//   default        expect: 0 POSTs arrive, 3 BLOCKED, blockedPosts() has the body, no LEAK
//   --allow-post   expect: 3 POSTs arrive, 0 BLOCKED (and the loud warning line printed by the guard)
// Why a stub and not the dev server: `next dev` runs in /root/ather-games, and the board route writes
// join(process.cwd(), 'data/leaderboards') = the SAME files prod serves. A dev-server POST lands on the public board.
// Usage: npx tsx scripts/arcade-post-guard-check.mts [--allow-post]
import { POST_BLOCKED, blockedPosts } from './lib/arcade-post-guard.mts'
import puppeteer from 'puppeteer-core'
import { createServer } from 'http'

let arrived = 0
const PAGE = `<!doctype html><title>stub</title><script>
  const body = JSON.stringify({ game: 'stub', score: 7, name: 'jin-check-stub' })
  ;(async () => {
    try { await fetch('/api/arcade/leaderboard', { method: 'POST', body }) } catch {}
    try { navigator.sendBeacon('/api/arcade/leaderboard', body) } catch {}
    try { const x = new XMLHttpRequest(); x.open('POST', '/api/arcade/leaderboard'); x.send(body) } catch {}
    document.title = 'done'
  })()
</script>`
const srv = createServer((req, res) => {
  if (req.method === 'POST' && req.url?.startsWith('/api/arcade/')) { arrived++; req.resume(); res.end('{}'); return }
  res.setHeader('content-type', 'text/html'); res.end(PAGE)
})
await new Promise<void>(r => srv.listen(0, '127.0.0.1', () => r()))
const port = (srv.address() as any).port
const lines: string[] = []
const log0 = console.log
console.log = (...a: any[]) => { lines.push(a.join(' ')); log0(...a) }

const br = await puppeteer.launch({ executablePath: '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage'] })
try {
  const p = await br.newPage()
  await p.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'load' })
  await p.waitForFunction(() => document.title === 'done', { timeout: 10000 })
  await new Promise(r => setTimeout(r, 1500)) // beacon is async
} finally { await br.close(); srv.close() }

console.log = log0
const blocked = lines.filter(l => l.startsWith('[no-arcade-post] BLOCKED')).length
const leak = lines.filter(l => l.startsWith('[no-arcade-post] LEAK')).length
let fails = 0
const check = (ok: boolean, msg: string) => { console.log(`${ok ? 'PASS' : 'FAIL'} ${msg}`); if (!ok) fails++ }
console.log(`mode ${POST_BLOCKED ? 'DEFAULT (blocked)' : '--allow-post'}: arrived ${arrived}, BLOCKED ${blocked}, LEAK ${leak}`)
if (POST_BLOCKED) {
  check(arrived === 0, `no POST reached the server (${arrived})`)
  check(blocked === 3, `fetch + sendBeacon + XHR each BLOCKED (${blocked})`)
  check(leak === 0, `no LEAK line (${leak})`)
  check(blockedPosts().some(b => b?.game === 'stub' && b?.score === 7), `blockedPosts() carries the refused body (${JSON.stringify(blockedPosts()[0] ?? null)})`)
} else {
  check(arrived === 3, `all 3 POSTs reached the server (${arrived})`)
  check(blocked === 0, `nothing BLOCKED (${blocked})`)
}
console.log(fails ? `RESULT FAIL ${fails}` : 'RESULT PASS')
process.exit(fails ? 1 : 0)
