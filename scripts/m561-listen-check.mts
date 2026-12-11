// BETA M561 s1: the emote sound listen page /open/spirits/emotes/listen.html is up on prod and EVERY take plays.
// Desktop 1280x800: 8 slot rows, each with its 40 + 80 px animated strip loaded and 3 take buttons; every take is clicked,
// its <audio> must reach play with a real duration (0.5-1.5 s) and advance currentTime; picking a take updates the summary line.
//   npx tsx scripts/m561-listen-check.mts [--url https://ather.games]
import puppeteer from 'puppeteer-core'

const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const URL0 = flag('--url', 'https://ather.games')
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`  ${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const SLOTS = ['happy', 'laugh', 'sad', 'angry', 'wow', 'gg', 'thanks', 'oops']

const browser = await puppeteer.launch({ executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required'] })
try {
  const p = await browser.newPage(); await p.setViewport({ width: 1280, height: 800 })
  const errors: string[] = [], bad: string[] = []
  p.on('pageerror', e => errors.push(String(e)))
  p.on('response', r => { if (r.status() >= 400) bad.push(`${r.status()} ${r.url()}`) })
  const res = await p.goto(`${URL0}/open/spirits/emotes/listen.html`, { waitUntil: 'networkidle2', timeout: 60_000 })
  ok(res?.status() === 200, `page answers ${res?.status()}`)
  const rows = await p.$$eval('tr[data-slot]', es => es.map(e => (e as HTMLElement).dataset.slot))
  ok(JSON.stringify(rows) === JSON.stringify(SLOTS), `8 slot rows in order: ${rows.join(',')}`)
  // strips: the background images really loaded (decode each url)
  const strips = await p.$$eval('.chip', es => Promise.all(es.map(e => new Promise<string>(res => {
    const u = getComputedStyle(e).backgroundImage.slice(5, -2); const i = new Image()
    i.onload = () => res(`${i.naturalWidth}x${i.naturalHeight}`); i.onerror = () => res('ERR ' + u); i.src = u }))))
  ok(strips.length === 16 && strips.every(s => s === '480x40' || s === '960x80'), `16 strips decoded: ${[...new Set(strips)].join(' ')}`)
  for (const slot of SLOTS) {
    const r = await p.$$eval(`tr[data-slot="${slot}"] button.take`, async bs => {
      const out: string[] = []
      for (const b of bs as (HTMLButtonElement & { audio: HTMLAudioElement })[]) {
        b.click()
        const a = b.audio
        const t0 = performance.now()
        while (performance.now() - t0 < 8000 && !(a.currentTime > 0.15)) await new Promise(r => setTimeout(r, 50))
        out.push(`${b.textContent}:${a.error ? 'ERR' : ''}${a.duration.toFixed(2)}s@${a.currentTime > 0.15 ? 'adv' : 'stuck'}${a.currentTime.toFixed(3)}`)
        a.pause()
      }
      return out
    })
    const good = r.length === 3 && r.every(x => { const m = x.match(/:(\d+\.\d+)s@adv/); return !!m && +m[1] >= 0.5 && +m[1] <= 1.5 })
    ok(good, `${slot}: 3 takes play ${r.join(' ')}`)
  }
  await p.click('tr[data-slot="angry"] input[value="B"]'); await sleep(100)
  const sum = await p.$eval('#summary', e => e.textContent ?? '')
  ok(sum.includes('angry B') && sum.includes('happy -'), `pick updates the summary: "${sum}"`)
  await p.screenshot({ path: flag('--shot', '/tmp/m561-listen.png') })
  ok(bad.length === 0, `no 4xx/5xx responses (${bad.slice(0, 3).join(' | ') || 'none'})`)
  ok(errors.length === 0, `no page errors (${errors.slice(0, 2).join(' | ') || 'none'})`)
} finally { await browser.close() }
console.log(fails ? `FAIL ${fails}` : 'PASS'); process.exit(fails ? 1 : 0)
