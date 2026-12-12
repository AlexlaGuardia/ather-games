// BETA M561 s1: the emote sound listen page /open/spirits/emotes/listen.html is up on prod and EVERY take plays.
// Desktop 1280x800: 8 slot rows, each with its 40 + 80 px animated strip loaded and 3 take buttons; every take is clicked,
// its <audio> must reach play with a real duration (0.5-1.5 s) and advance currentTime; picking a take updates the summary line.
// M561 s1b (12-12): open slots gg/thanks/oops come first with 6 takes (new 4/5/6 up front, old A/B/C after) and pick radios;
// the 5 picked slots (12-11 night: happy B, laugh A, sad C, angry A, wow B) show a fixed 'picked X' label, no radios, takes still play.
//   npx tsx scripts/m561-listen-check.mts [--url https://ather.games]
import puppeteer from 'puppeteer-core'

const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const URL0 = flag('--url', 'https://ather.games')
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`  ${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const SLOTS = ['gg', 'thanks', 'oops', 'happy', 'laugh', 'sad', 'angry', 'wow']
const PICKED: Record<string, string> = { happy: 'B', laugh: 'A', sad: 'C', angry: 'A', wow: 'B' }
const OPEN_TAKES = '4,5,6,A,B,C', OPEN_FILES = '4,5,6,1,2,3'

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
    const lay = await p.$eval(`tr[data-slot="${slot}"]`, tr => ({
      labels: [...tr.querySelectorAll('button.take')].map(b => b.textContent).join(','),
      files: [...tr.querySelectorAll('button.take')].map(b => ((b as HTMLElement).dataset.take ?? '').replace(/^.*-(\d)\.mp3$/, '$1')).join(','),
      picked: tr.querySelector('.picked')?.textContent ?? '',
      on: [...tr.querySelectorAll('button.take[data-picked="1"]')].map(b => b.textContent).join(','),
      radios: tr.querySelectorAll('input[type=radio]').length }))
    if (PICKED[slot]) ok(lay.picked === `picked ${PICKED[slot]}` && lay.on === PICKED[slot] && lay.radios === 0 && lay.labels === 'A,B,C',
      `${slot}: shows fixed "${lay.picked}", lit ${lay.on}, radios ${lay.radios}, takes ${lay.labels}`)
    else ok(lay.labels === OPEN_TAKES && lay.files === OPEN_FILES && lay.picked === '' && lay.radios === 6,
      `${slot}: open, new takes up front ${lay.labels} (files ${lay.files}), radios ${lay.radios}`)
    const want = PICKED[slot] ? 3 : 6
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
    const good = r.length === want && r.every(x => { const m = x.match(/:(\d+\.\d+)s@adv/); return !!m && +m[1] >= 0.5 && +m[1] <= 1.5 })
    ok(good, `${slot}: ${want} takes play ${r.join(' ')}`)
  }
  const sum0 = await p.$eval('#summary', e => e.textContent ?? '')
  ok(['gg -', 'thanks -', 'oops -', 'happy B (picked)', 'laugh A (picked)', 'sad C (picked)', 'angry A (picked)', 'wow B (picked)']
    .every(x => sum0.includes(x)), `summary before picking: "${sum0}"`)
  await p.click('tr[data-slot="gg"] input[value="5"]'); await p.click('tr[data-slot="oops"] input[value="B"]'); await sleep(100)
  const sum = await p.$eval('#summary', e => e.textContent ?? '')
  ok(sum.includes('gg 5') && sum.includes('oops B') && sum.includes('thanks -') && sum.includes('happy B (picked)'), `picks update the summary: "${sum}"`)
  await p.screenshot({ path: flag('--shot', '/tmp/m561-listen.png') })
  ok(bad.length === 0, `no 4xx/5xx responses (${bad.slice(0, 3).join(' | ') || 'none'})`)
  ok(errors.length === 0, `no page errors (${errors.slice(0, 2).join(' | ') || 'none'})`)
} finally { await browser.close() }
console.log(fails ? `FAIL ${fails}` : 'PASS'); process.exit(fails ? 1 : 0)
