// M495 s1c DEWDROP polish check on prod, 1280x800 DESK. Never writes a daily board (no-arcade-post preload).
//  D1  a daily run's OVER card (DailyLeaderboard, shared by every daily cabinet) reads the signed empty-board line
//      `no runs yet today · set the pace` (12-06b b7, docs/lines/arcade-ui-2026-12-06.md), never the old em-dash one.
//      The board GET is answered EMPTY in-check, so the empty line shows whatever today's real board holds.
//      The run ends on its own: the Dewbear stands still at spawn (no input) until the Moglins take all 3 lives.
// Usage: npx tsx --import ./scripts/lib/no-arcade-post.mts scripts/m495-dewdrop-polish-check.mts [baseUrl]
import { installGameClock, waitFor } from './lib/game-time.mts'
import puppeteer from 'puppeteer-core'
import { readFileSync } from 'node:fs'
const base = process.argv[2] ?? 'https://ather.games'
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: boolean, m: string) => { if (!c) fails++; console.log(`${c ? 'PASS' : 'FAIL'} ${m}`) }
const DOC = readFileSync('docs/lines/arcade-ui-2026-12-06.md', 'utf8')
const SIGNED = 'no runs yet today · set the pace', OLD = 'no runs yet today — set the pace'
ok(DOC.includes(`\`${OLD}\``) && DOC.includes(`\`${SIGNED}\``), 'the doc rules the old line -> the signed line')
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio'] })
const p = await br.newPage(); await p.setViewport({ width: 1280, height: 800 })
const errs: string[] = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
await p.setRequestInterception(true)
p.on('request', r => {
  if (r.method() === 'GET' && /\/api\/arcade\/leaderboard\?/.test(r.url())) {
    const day = new URL(r.url()).searchParams.get('day') ?? ''
    return r.respond({ status: 200, contentType: 'application/json', body: JSON.stringify({ day, number: 0, count: 0, top: [] }) })
  }
  r.continue()
})
await p.evaluateOnNewDocument(() => { try { localStorage.setItem('arcade.player', JSON.stringify({ id: 'jincheckm495', name: 'jin-check' })) } catch {} })
const clk = await installGameClock(p)
await p.goto(`${base}/dewdrop`, { waitUntil: 'networkidle2', timeout: 120000 }); await sleep(1500)
await p.evaluate(() => { const b = [...document.querySelectorAll('button')].find(x => /^daily/i.test((x.textContent || '').trim()) && (x as HTMLElement).offsetParent); (b as HTMLElement | undefined)?.click() }); await sleep(600)
await p.evaluate(() => (document.activeElement as HTMLElement | null)?.blur?.()); await p.keyboard.press('Enter')
const st = () => p.evaluate(() => (window as any).__dewdrop?.state?.()?.state ?? null)
const r = await waitFor(clk, async () => (await st()) === 'dead', { gameS: 240, pollMs: 300 })
ok(r.ok, `the idle daily run ended (${r.gameS.toFixed(0)} game s)`)
await waitFor(clk, async () => p.evaluate((a, b) => document.body.innerText.toLowerCase().includes(a) || document.body.innerText.toLowerCase().includes(b), SIGNED, OLD), { gameS: 10, pollMs: 300 })
const t = (await p.evaluate(() => document.body.innerText)).toLowerCase()
ok(/daily board/.test(t), 'the over card shows the daily board')
ok(t.includes(SIGNED), `D1 the over card's empty board reads "${SIGNED}"`)
ok(!t.includes(OLD), `D1 no "${OLD}" (em dash) anywhere`)
ok(errs.length === 0, `no page errors (${errs.join(' | ')})`)
await br.close()
console.log(`RESULT ${fails ? 'FAIL' : 'PASS'} (${fails} failed)`)
process.exit(fails ? 1 : 0)
