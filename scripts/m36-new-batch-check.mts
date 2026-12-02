// M36 12-02 (Alex: "hit ElevenLabs ... so I can go through and yay or nay it"): the owner sounds page lists the newest batch's
// pending rows in a 'NEW <batch>' group at the TOP (above the inventory), mana-skin-full in it with its 4 takes (3 ElevenLabs +
// the mana-skin-pop take), and one Play of a take sounds a decoded sample. READ-ONLY: it never votes.
//   OWNER_KEY=... npx tsx scripts/m36-new-batch-check.mts [--url https://ather.games] [--out docs/looks/m36-2026-12-02]
import puppeteer from 'puppeteer-core'
import fs from 'node:fs'

const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const URL0 = flag('--url', 'https://ather.games'), out = flag('--out', 'docs/looks/m36-2026-12-02')
const KEY = process.env.OWNER_KEY
if (!KEY) { console.error('OWNER_KEY not set'); process.exit(2) }
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`  ${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
fs.mkdirSync(out, { recursive: true })
const browser = await puppeteer.launch({ executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required'] })
try {
  const p = await browser.newPage(); await p.setViewport({ width: 1280, height: 800 })
  const bad: string[] = []
  p.on('response', r => { const u = new URL(r.url()); if (r.status() >= 400 && /^\/sfx\//.test(u.pathname)) bad.push(`${r.status()} ${u.pathname}`) })
  await p.evaluateOnNewDocument(() => {
    const w = window as unknown as { __dec: number }; w.__dec = 0
    const bs = AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start = function (this: AudioBufferSourceNode, ...a: number[]) { if (this.buffer && this.buffer.duration > 0.3) w.__dec++; return bs.apply(this, a as []) }
  })
  await p.goto(`${URL0}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'networkidle2', timeout: 30_000 })
  await p.goto(`${URL0}/shimmer/dev/sounds`, { waitUntil: 'networkidle2', timeout: 60_000 }); await sleep(1000)
  const v = await p.evaluate(() => {
    const sec = document.querySelector('[data-section="new"]') as HTMLElement | null, counts = document.querySelector('[data-section="counts"]') as HTMLElement | null
    const row = sec?.querySelector('[data-sound="mana-skin-full"]')
    return { has: !!sec, batch: sec?.dataset.batch ?? null, head: sec?.querySelector('h2')?.textContent ?? null, above: !!sec && !!counts && !!(sec.compareDocumentPosition(counts) & Node.DOCUMENT_POSITION_FOLLOWING),
      ids: [...(sec?.querySelectorAll('[data-sound]') ?? [])].map(e => e.getAttribute('data-sound')), takes: [...(row?.querySelectorAll('[data-take]') ?? [])].map(e => e.getAttribute('data-take')),
      yay: !!row?.querySelector('[data-yay]'), status: row?.querySelector('[data-status]')?.textContent ?? null,
      inPending: !!document.querySelector('[data-section="pending"] [data-sound="mana-skin-full"]') }
  })
  ok(v.has && v.batch === '12-02' && /^NEW 12-02/.test(v.head ?? ''), `a 'NEW 12-02' group (${v.head})`)
  ok(v.above, 'it sits at the top, above the inventory')
  ok(v.ids.includes('mana-skin-full') && v.status === 'proposed' && v.yay && !v.inPending, `mana-skin-full in it, proposed, with YAY/NAY, not repeated in Pending (${v.ids.join(',')})`)
  ok(v.takes.length === 4 && v.takes.filter(t => /mana-skin-full-el-\d\.mp3$/.test(t ?? '')).length === 3 && v.takes.some(t => /mana-skin-pop-el-1\.mp3$/.test(t ?? '')), `4 takes: 3 ElevenLabs + the pop take (${v.takes.map(t => t?.split('/').pop()).join(', ')})`)
  const btn = await p.$('[data-section="new"] [data-sound="mana-skin-full"] [data-take-play]')
  if (btn) { await btn.click(); await sleep(2500) }
  const dec = await p.evaluate(() => (window as unknown as { __dec: number }).__dec)
  ok(dec > 0, `Play on take 1 sounds a decoded sample (${dec})`)
  ok(bad.length === 0, `no 4xx on /sfx/ (${bad.join(', ')})`)
  await p.screenshot({ path: `${out}/new-group.png` })
} finally { await browser.close() }
console.log(fails ? `m36-new-batch: ${fails} FAIL` : 'm36-new-batch: ALL PASS')
process.exit(fails ? 1 : 0)
