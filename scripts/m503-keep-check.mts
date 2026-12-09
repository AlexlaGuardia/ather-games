// BETA M503 s7 (magi, 2026-12-09): the keep-playing pitches on hub b behind ?keep=1|2|3. Signed out, no writes (a Claim
// tap only flips React state; this check does not tap it).
//   --mode before : shoot today's default /magi at each size into <ref>/before-<w>.png (run on the build BEFORE s7)
//   --mode after  : 1. ★ plain /magi pixel-matches before-<w>.png (< 0.2% px, animations rewound to t=0) and carries no
//                      [data-home-keep]; junk ?keep=9 renders none either
//                   2. ★ ?keep=N renders exactly one [data-home-keep=N] (and no other pitch), visible, inside the viewport
//                      width, its content non-empty (pitch 1: 7 streak tiles + Claim; 2: 3 reward nodes on the track;
//                      3: three goals naming the tavern the hero shows); Play still fully on screen; no sideways overflow
//                   3. 0 page errors anywhere; a shot per pitch per size into <out>/keep<N>-<w>.jpg
//   npx tsx scripts/m503-keep-check.mts --mode before|after [--url https://ather.games] [--ref <dir>] [--out docs/looks/m503-s7-2026-12-09]
import puppeteer, { type Page } from 'puppeteer-core'
import sharp from 'sharp'
import { existsSync, mkdirSync } from 'fs'
import { skipMagiTutorial } from './lib/magi-tutorial.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', 'docs/looks/m503-s7-2026-12-09'), mode = flag('--mode', 'after')
const ref = flag('--ref', out)
mkdirSync(out, { recursive: true }); mkdirSync(ref, { recursive: true })
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1'
const SIZES = flag('--sizes', '390x844,1280x800').split(',').map(x => { const [w, h] = x.split('x').map(Number); return { w, h } })
const br = await puppeteer.launch({ executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage'] })
let fail = 0, pass = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (c) pass++; else fail++ }
const errors: string[] = []

async function open(w: number, h: number, q: string): Promise<Page> {
  const p = await br.newPage()
  p.on('pageerror', e => errors.push(`${w} ${q || 'default'}: ${String((e as Error).message ?? e).slice(0, 160)}`))
  await skipMagiTutorial(p)
  const phone = w < 800
  if (phone) await p.setUserAgent(UA)
  await p.setViewport({ width: w, height: h, isMobile: phone, hasTouch: phone, deviceScaleFactor: 1 })
  const res = await p.goto(`${url}/magi${q}`, { waitUntil: 'networkidle2', timeout: 90000 })
  ok((res?.status() ?? 0) < 400, `${w} ${q || 'default'} status ${res?.status()}`)
  await p.waitForSelector('[data-magi-home="b"] [data-home-play]', { timeout: 60000 })
  // UI settle (fonts, purse boot); not a pass/fail wait
  await new Promise(r => setTimeout(r, 4000))
  await p.addStyleTag({ content: '*,*::before,*::after{animation-play-state:paused!important;animation-delay:0s!important;transition:none!important;caret-color:transparent!important}' })
  await p.evaluate(() => { for (const a of document.getAnimations()) { a.pause(); a.currentTime = 0 } })
  await new Promise(r => setTimeout(r, 300))
  return p
}
async function diff(a: string, b: string): Promise<number> {
  const A = await sharp(a).raw().ensureAlpha().toBuffer({ resolveWithObject: true })
  const B = await sharp(b).raw().ensureAlpha().toBuffer({ resolveWithObject: true })
  if (A.info.width !== B.info.width || A.info.height !== B.info.height) return 1
  let n = 0
  for (let i = 0; i < A.data.length; i += 4) {
    const d = Math.max(Math.abs(A.data[i] - B.data[i]), Math.abs(A.data[i + 1] - B.data[i + 1]), Math.abs(A.data[i + 2] - B.data[i + 2]))
    if (d > 24) n++
  }
  return n / (A.info.width * A.info.height)
}

try {
  for (const { w, h } of SIZES) {
    if (mode === 'before') {
      const p = await open(w, h, '')
      await p.screenshot({ path: `${ref}/before-${w}.png` }); await p.close()
      console.log(`shot ${ref}/before-${w}.png`)
      continue
    }
    // 1. the default is untouched
    {
      const p = await open(w, h, '')
      const shot = `${out}/default-${w}.png`
      await p.screenshot({ path: shot })
      ok(await p.evaluate(() => document.querySelectorAll('[data-home-keep]').length === 0), `${w} default: no keep pitch`)
      await p.close()
      if (existsSync(`${ref}/before-${w}.png`)) {
        const d = await diff(`${ref}/before-${w}.png`, shot)
        ok(d < 0.002, `${w} default pixel-matches before-${w}.png (${(d * 100).toFixed(3)}% px differ, < 0.2%)`)
      } else ok(false, `${w} no before-${w}.png to compare`)
      const j = await open(w, h, '?keep=9')
      ok(await j.evaluate(() => document.querySelectorAll('[data-home-keep]').length === 0), `${w} ?keep=9 (junk): no keep pitch`)
      await j.close()
    }
    // 2. each pitch
    for (const k of [1, 2, 3]) {
      const p = await open(w, h, `?keep=${k}`)
      const r = await p.evaluate((k: number) => {
        const all = [...document.querySelectorAll<HTMLElement>('[data-home-keep]')]
        const el = document.querySelector<HTMLElement>(`[data-home-keep="${k}"]`)
        const b = el?.getBoundingClientRect()
        const play = document.querySelector<HTMLElement>('[data-home-play]')!.getBoundingClientRect()
        const hero = document.querySelector('[data-home-hero]')?.getAttribute('data-home-hero') ?? ''
        const plate = document.querySelector('[data-home-centre] .mh-plate p')?.textContent ?? ''
        return {
          n: all.length, ids: all.map(e => e.dataset.homeKeep),
          box: b ? { x: b.left, y: b.top, w: b.width, h: b.height, r: b.right, bot: b.bottom } : null,
          vis: el ? getComputedStyle(el).visibility !== 'hidden' && getComputedStyle(el).display !== 'none' : false,
          text: el?.innerText.replace(/\s+/g, ' ').trim() ?? '',
          tiles: el ? [...el.querySelectorAll<HTMLElement>('[data-keep-tile]')].map(t => t.dataset.keepTile) : [],
          claim: !!el?.querySelector('[data-keep-claim]'),
          rewards: el ? el.querySelectorAll('[data-keep-reward]').length : 0,
          goals: el ? el.querySelectorAll('[data-keep-goal]').length : 0,
          tav: el?.dataset.keepTavern ?? '', hero, plate,
          play: { top: play.top, bot: play.bottom }, vh: innerHeight, vw: innerWidth,
          sideways: document.documentElement.scrollWidth > innerWidth + 1,
        }
      }, k)
      ok(r.n === 1 && r.ids[0] === String(k), `${w} ?keep=${k}: exactly one pitch, pitch ${k} (${r.ids})`)
      ok(!!r.box && r.vis && r.box.w > 200 && r.box.h > 40 && r.box.x >= 0 && r.box.r <= r.vw + 0.5 && r.box.y >= 0 && r.box.bot <= r.vh,
        `${w} ?keep=${k}: visible, on screen (${r.box && `${Math.round(r.box.w)}x${Math.round(r.box.h)} @${Math.round(r.box.x)},${Math.round(r.box.y)}`})`)
      ok(r.text.length > 8, `${w} ?keep=${k}: has words "${r.text.slice(0, 80)}"`)
      if (k === 1) ok(r.tiles.length === 7 && r.tiles.filter(t => t === 'today').length === 1 && r.tiles.includes('done') && r.claim, `${w} pitch 1: 7 streak tiles (${r.tiles}), Claim`)
      if (k === 2) ok(r.rewards === 3, `${w} pitch 2: 3 reward nodes on the track (${r.rewards})`)
      if (k === 3) ok(r.goals === 3 && r.tav === r.hero && r.text.includes(r.plate), `${w} pitch 3: 3 goals for the hero's tavern (${r.tav} = ${r.hero}, "${r.plate}")`)
      ok(r.play.top >= 0 && r.play.bot <= r.vh, `${w} ?keep=${k}: Play fully on screen (${Math.round(r.play.top)}..${Math.round(r.play.bot)} of ${r.vh})`)
      ok(!r.sideways, `${w} ?keep=${k}: no sideways overflow`)
      await p.screenshot({ path: `${out}/keep${k}-${w}.jpg`, type: 'jpeg', quality: 85 })
      await p.close()
    }
  }
} finally { await br.close() }
if (mode === 'before') process.exit(0)
ok(errors.length === 0, `0 page errors ${errors.join(' | ')}`)
console.log(fail ? `FAIL (${fail} fail, ${pass} pass)` : `ALL PASS (${pass})`)
process.exit(fail ? 1 : 0)
