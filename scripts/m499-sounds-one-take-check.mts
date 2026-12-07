// M499 (Alex 12-07: 8 s takes stacked on the sounds page): on /shimmer/dev/sounds ONE take plays at a time, page-wide. Start take 1,
// start take 2 (another row) -> take 1 is stopped (its voice fades to 0) and take 2 is the one playing; press take 2 again -> it
// stops. Reads window.__sfx.auditionState() (key = the take playing, stops = takes stopped) and counts gain fades to 0 independently.
// READ-ONLY: it never votes.   OWNER_KEY=... npx tsx scripts/m499-sounds-one-take-check.mts [--url https://ather.games]
import puppeteer from 'puppeteer-core'

const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const URL0 = flag('--url', 'https://ather.games')
const KEY = process.env.OWNER_KEY
if (!KEY) { console.error('OWNER_KEY not set'); process.exit(2) }
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`  ${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
type St = { key: string | null; stops: number } | null

const browser = await puppeteer.launch({ executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required'] })
try {
  const p = await browser.newPage(); await p.setViewport({ width: 1280, height: 800 })
  const errors: string[] = []
  p.on('pageerror', e => errors.push(String(e)))
  await p.evaluateOnNewDocument(() => {
    const w = window as unknown as { __fades: number }; w.__fades = 0
    const st = AudioParam.prototype.setTargetAtTime
    AudioParam.prototype.setTargetAtTime = function (this: AudioParam, v: number, t: number, c: number) { if (v === 0) w.__fades++; return st.call(this, v, t, c) }
  })
  await p.goto(`${URL0}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'networkidle2', timeout: 30_000 })
  await p.goto(`${URL0}/shimmer/dev/sounds`, { waitUntil: 'networkidle2', timeout: 60_000 }); await sleep(1500)
  const state = () => p.evaluate(() => { const s = (window as unknown as { __sfx?: { auditionState?: () => unknown } }).__sfx; return s?.auditionState ? s.auditionState() : null }) as Promise<St>
  const fades = () => p.evaluate(() => (window as unknown as { __fades: number }).__fades)
  // two takes of two different rows, recorded files first (the long ones Alex hit), any take if none
  const takes = await p.evaluate(() => {
    const out: { row: string; take: string }[] = []
    for (const r of document.querySelectorAll('[data-sound]')) {
      const t = [...r.querySelectorAll('[data-take]')].map(e => e.getAttribute('data-take')!).sort((a, b) => Number(a === 'synth') - Number(b === 'synth'))[0]
      if (t && !out.some(o => o.row === r.getAttribute('data-sound'))) out.push({ row: r.getAttribute('data-sound')!, take: t })
      if (out.length >= 2) break
    }
    return out
  })
  ok(takes.length === 2, `two takes of two rows on the page (${takes.map(t => `${t.row}:${t.take.split('/').pop()}`).join(', ')})`)
  if (takes.length === 2) {
    const press = async (i: number) => { const b = await p.$(`[data-sound="${takes[i].row}"] [data-take="${takes[i].take}"] [data-take-play]`); await b!.click() }
    const waitKey = async (want: (k: string | null) => boolean) => { for (let i = 0; i < 40; i++) { const s = await state(); if (s && want(s.key)) return s; await sleep(250) } return await state() }
    const k1 = `${takes[0].row}|${takes[0].take}`, k2 = `${takes[1].row}|${takes[1].take}`
    await press(0); const s1 = await waitKey(k => k === k1)
    ok(s1?.key === k1, `take 1 plays (auditioning ${s1?.key ?? 'nothing / no probe'})`)
    const f1 = await fades()
    await press(1); const s2 = await waitKey(k => k === k2)
    ok(s2?.key === k2 && s2.stops === (s1?.stops ?? -9) + 1 && (await fades()) > f1, `take 2 stops take 1: playing ${s2?.key ?? 'nothing'}, stops ${s1?.stops}->${s2?.stops}, voice fades ${f1}->${await fades()}`)
    const f2 = await fades()
    await press(1); await sleep(400); const s3 = await state()
    ok(s3?.key === null && s3.stops === (s2?.stops ?? -9) + 1 && (await fades()) > f2, `pressing the playing take again stops it (playing ${s3?.key ?? 'nothing'}, stops ${s3?.stops})`)
  }
  ok(errors.length === 0, `no page errors (${errors.slice(0, 3).join(' | ') || 'none'})`)
} finally { await browser.close() }
console.log(fails ? `FAIL: ${fails} assert(s) red` : 'PASS: the sounds page plays one take at a time')
process.exit(fails ? 1 : 0)
