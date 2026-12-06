// M480 VAULT OPENING, prod check (1280x800 with the cabinet's REAL desktop media block, + 1280 reduced motion, + 390 phone).
//  #tear     a taught tear is on screen inside the first ~2.5 s of an endless run (before: the first tear came ~8-14 s in)
//  #read     the opening frame has something to read: ground-body luminance and detail (edges) above a floor
//  #contrast the tear stays the loudest read: ground-vs-tear contrast >= a floor and > the distant layer's contrast to the sky
//  #hop      a held vault clears the taught tear (the run carries on past it)
//  #rm       reduced motion: canvas data-rm=1 and the distant ridge line holds still; motion: it drifts
//  #fps      rAF rate over 2 s of the opening (desktop)
// M480 s2 (ground + ridge polish):
//  #tone     ground body mean luminance in a band (well under s1's 101, above 40) and its mean HSV saturation capped
//  #edge     ground-vs-tear contrast >= 3:1 measured on the LIT LIP BAND (2..10 px under the lip): s2 gives the ground
//            a lit lip over a darker body, so the s1 body-vs-tear reading (8..38 px down) is now reported, not asserted
//  #horizon  no hard horizontal step at the ridge base: the row-mean luminance between the lowest ridge crest and the
//            lip glow (y 174..204) never jumps more than HORIZON_STEP between neighbouring rows (s1: a hard line at y 178)
// Never POSTs a daily row: ENDLESS only, and every POST to /api/arcade/* is aborted.
// Usage: npx tsx scripts/m480-vault-opening-check.mts [baseUrl] [outDir]
import puppeteer from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
const base = process.argv[2] ?? 'https://ather.games'
const out = process.argv[3] ?? 'docs/looks/m480-2026-12-06'
mkdirSync(out, { recursive: true })
const FPS_FLOOR = +(process.env.M480_FPS_FLOOR ?? 0)
const GROUND_LO = 40, GROUND_HI = 80, SAT_CAP = 0.28, HORIZON_STEP = 2.5
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const br = await puppeteer.launch({ executablePath: '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio'] })
let fails = 0
const check = (ok: boolean, msg: string) => { if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'} ${msg}`) }
const errs: string[] = []
const posts: string[] = []
const DESKTOP_CSS = `document.addEventListener('DOMContentLoaded', () => { for (const s of document.querySelectorAll('style')) { const t = s.textContent || ''; const i = t.indexOf('@media (hover: hover) and (pointer: fine)'); if (i < 0) continue; const a = t.indexOf('{', i); let d = 0, j = a; for (; j < t.length; j++) { if (t[j] === '{') d++; else if (t[j] === '}') { d--; if (d === 0) break } } const st = document.createElement('style'); st.setAttribute('data-m473-desktop', ''); st.textContent = t.slice(a + 1, j); document.head.appendChild(st); break } })`
const PHONE_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1'

// the canvas read, in WORLD units (480x270 logical): luminance rows, the tear, the ridge line
const READ = () => {
  const c = document.querySelector('canvas') as HTMLCanvasElement
  const S = c.width / 480
  const g = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data
  const px = (x: number, y: number) => { const i = (Math.floor(y * S) * c.width + Math.floor(x * S)) * 4; return [g[i], g[i + 1], g[i + 2]] }
  const lum = (x: number, y: number) => { const i = (Math.floor(y * S) * c.width + Math.floor(x * S)) * 4; return 0.2126 * g[i] + 0.7152 * g[i + 1] + 0.0722 * g[i + 2] }
  const rel = (L: number) => { const v = L / 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4) }
  const ratio = (a: number, b: number) => { const A = rel(a), B = rel(b); return (Math.max(A, B) + 0.05) / (Math.min(A, B) + 0.05) }
  // the tear: on the row 14 below the resting lip (y 226), a run of >= 20 dark columns right of the runner
  const ROW = 226
  const row: number[] = []; for (let x = 0; x < 480; x++) row.push(lum(x, ROW))
  const groundL = Math.max(...row.slice(150, 480))
  let tear: { x0: number; x1: number } | null = null
  for (let x = 160; x < 470; x++) {
    if (row[x] < groundL * 0.45) { let e = x; while (e < 479 && row[e + 1] < groundL * 0.45) e++; if (e - x >= 20) { tear = { x0: x, x1: e }; break } x = e }
  }
  let tearL = 0, besideL = 0, lipTear = 0, lipBeside = 0
  if (tear) {
    let m = 0; for (let x = tear.x0 + 4; x <= tear.x1 - 4; x++) for (let y = 214; y <= 222; y += 2) { lipTear += lum(x, y); m++ }; lipTear /= m
    m = 0; for (let x = Math.max(0, tear.x0 - 30); x < tear.x0 - 4; x++) for (let y = 214; y <= 222; y += 2) { lipBeside += lum(x, y); m++ }; lipBeside /= m
    let n = 0; for (let x = tear.x0 + 4; x <= tear.x1 - 4; x++) for (let y = 220; y < 250; y += 3) { tearL += lum(x, y); n++ }; tearL /= n
    n = 0; for (let x = Math.max(0, tear.x0 - 30); x < tear.x0 - 4; x++) for (let y = 220; y < 250; y += 3) { besideL += lum(x, y); n++ }; besideL /= n
  }
  // ground body (left of the runner, below the lip) + detail = horizontal edges > 4 lum over the whole frame
  let gb = 0, gn = 0, gs = 0; for (let x = 10; x < 110; x++) for (let y = 216; y < 262; y += 2) { gb += lum(x, y); const [r, gg, b] = px(x, y); const mx = Math.max(r, gg, b); gs += mx > 0 ? (mx - Math.min(r, gg, b)) / mx : 0; gn++ }
  // the horizon: row-mean luminance y 174..204 (under the lowest ridge crest ~170, above the lip glow), max neighbour step
  let prevRow = -1, hStep = 0, hAt = -1
  for (let y = 174; y <= 204; y++) { let sum = 0; for (let x = 0; x < 480; x++) sum += lum(x, y); const m = sum / 480; if (prevRow >= 0 && Math.abs(m - prevRow) > hStep) { hStep = Math.abs(m - prevRow); hAt = y } prevRow = m }
  let edges = 0; for (let y = 4; y < 266; y += 2) for (let x = 0; x < 479; x++) if (Math.abs(lum(x, y) - lum(x + 1, y)) > 4) edges++
  // sky (top band) vs the distant layer (the band the ridges occupy) — the distant layer must stay quieter than the tear
  let sky = 0, sn = 0; for (let x = 0; x < 480; x += 2) for (let y = 30; y < 60; y += 3) { sky += lum(x, y); sn++ }; sky /= sn
  let far = 0, fn = 0; for (let x = 0; x < 480; x += 2) for (let y = 168; y < 176; y += 2) { far += lum(x, y); fn++ }; far /= fn
  // the ridge line: first row (100..178) per column 4 px apart that is brighter than the sky by > 2
  const ridge: number[] = []
  for (let x = 0; x < 480; x += 4) { let r = -1; for (let y = 90; y < 178; y++) if (lum(x, y) > sky + 2) { r = y; break } ridge.push(r) }
  return { tear, tearC: tear ? ratio(besideL, tearL) : 0, lipC: tear ? ratio(lipBeside, lipTear) : 0, lipBeside: Math.round(lipBeside), groundSat: +(gs / gn).toFixed(3), hStep: +hStep.toFixed(2), hAt, besideL: Math.round(besideL), tearL: Math.round(tearL), groundBody: Math.round(gb / gn), edges, skyL: Math.round(sky), farC: ratio(far, sky), ridge, rm: c.dataset.rm ?? null }
}

async function run(tag: string, phone: boolean, rm: boolean) {
  const ctx = await br.createBrowserContext(); const p = await ctx.newPage()
  if (phone) { await p.setUserAgent(PHONE_UA); await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }) }
  else { await p.setViewport({ width: 1280, height: 800 }); await p.evaluateOnNewDocument(DESKTOP_CSS) }
  if (rm) await p.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }])
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.setRequestInterception(true)
  p.on('request', (r: any) => { if (r.method() === 'POST' && r.url().includes('/api/arcade/')) { posts.push(`${tag} ${r.url()}`); r.abort() } else r.continue() })
  p.on('pageerror', e => errs.push(`${tag} ${String(e).slice(0, 200)}`))
  await p.goto(`${base}/vault`, { waitUntil: 'networkidle2', timeout: 120000 }); await sleep(1500)
  const okChip = await p.evaluate(() => { const b = [...document.querySelectorAll('button')].find(x => /^\s*endless\s*$/i.test(x.textContent || '')); (b as HTMLButtonElement | undefined)?.click(); return !!b })
  check(okChip, `${tag}: endless chip`)
  await sleep(400)
  if (phone) {
    const b = await p.evaluate(() => { const el = [...document.querySelectorAll('button')].find(x => /start/i.test(x.textContent || '')); if (!el) return null; const r = el.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 } })
    if (b) await p.touchscreen.tap(b.x, b.y)
  } else await p.keyboard.press('Enter')
  const dist = () => p.evaluate(() => +(document.querySelector('[data-dist]')?.getAttribute('data-dist') ?? -1))
  // fps over the first ~2 s (rAF count), and capture the opening frame around dist 250 (a still frame: pause)
  const fpsP = p.evaluate(() => new Promise<number>(res => { let n = 0; const t0 = performance.now(); const f = () => { n++; if (performance.now() - t0 < 1500) requestAnimationFrame(f); else res(n / ((performance.now() - t0) / 1000)) }; requestAnimationFrame(f) }))
  const t0 = Date.now(); let d = await dist()
  while (d < 240 && Date.now() - t0 < 8000) { await sleep(30); d = await dist() }
  const r1 = await p.evaluate(READ)
  await p.screenshot({ path: `${out}/${tag}-a-opening.jpg`, type: 'jpeg', quality: 85 })
  const fps = await fpsP
  check(d >= 240 && d < 420 && Date.now() - t0 < 4000, `${tag}: opening reached dist ${d} (~${((Date.now() - t0) / 1000).toFixed(1)} s)`)
  check(!!r1.tear, `${tag} #tear: a tear is on screen in the opening (${r1.tear ? `x ${r1.tear.x0}-${r1.tear.x1}` : 'none'}, at dist ${d})`)
  check(r1.groundBody >= GROUND_LO && r1.groundBody <= GROUND_HI, `${tag} #tone: ground body luminance ${r1.groundBody} in [${GROUND_LO}, ${GROUND_HI}] (s1: 101)`)
  check(r1.groundSat <= SAT_CAP, `${tag} #tone: ground body saturation ${r1.groundSat} <= ${SAT_CAP}`)
  check(r1.lipC >= 3, `${tag} #edge: lit lip band vs tear ${r1.lipC.toFixed(2)}:1 >= 3 (lip band ${r1.lipBeside})`)
  check(r1.hStep <= HORIZON_STEP, `${tag} #horizon: max row-to-row step ${r1.hStep} (at y ${r1.hAt}) <= ${HORIZON_STEP}`)
  check(r1.edges >= 600, `${tag} #read: frame detail ${r1.edges} edges >= 600`)
  console.log(`info ${tag} #contrast: ground body vs tear ${r1.tearC.toFixed(2)}:1 (body ${r1.besideL}, tear ${r1.tearL}); s2 asserts the lit lip band (#edge)`)
  check(r1.tearC >= 1.5, `${tag} #contrast: the tear still reads darker than the ground body ${r1.tearC.toFixed(2)}:1 >= 1.5`)
  check(r1.farC < r1.lipC / 2, `${tag} #contrast: distant layer vs sky ${r1.farC.toFixed(2)}:1 stays under half the tear edge's ${r1.lipC.toFixed(2)}:1`)
  check(r1.rm === (rm ? '1' : '0'), `${tag} #rm: canvas data-rm=${r1.rm}`)
  // ridge drift between two frames 0.6 s apart
  await sleep(600)
  const r2 = await p.evaluate(READ)
  const valid = r1.ridge.filter((v: number, i: number) => v >= 0 && r2.ridge[i] >= 0).length
  const moved = r1.ridge.filter((v: number, i: number) => v >= 0 && r2.ridge[i] >= 0 && Math.abs(v - r2.ridge[i]) > 1).length
  if (rm) check(valid > 60 && moved <= valid * 0.05, `${tag} #rm: the distant ridge holds still (${moved}/${valid} columns moved)`)
  else check(valid > 60 && moved > valid * 0.1, `${tag} #rm: the distant ridge drifts (${moved}/${valid} columns moved)`)
  // the box browser is llvmpipe (prod before this slice read ~29 rAF/s there too): fps is asserted only where a
  // floor is given (M480_FPS_FLOOR=55 on the EliteDesk), else reported
  if (FPS_FLOOR > 0) check(fps >= FPS_FLOOR, `${tag} #fps: ${fps.toFixed(1)} rAF/s over the opening >= ${FPS_FLOOR}`)
  else console.log(`info ${tag} #fps: ${fps.toFixed(1)} rAF/s`)
  // #hop: hold a vault as the tear nears; the run carries on past it
  const s = (await p.evaluate(() => +(document.querySelector('[data-score]')?.textContent || 0)))
  { let dd = await dist(); const tt = Date.now(); while (dd >= 0 && dd < 392 && Date.now() - tt < 4000) { await sleep(5); dd = await dist() } }
  if (phone) {
    const b = await p.evaluate(() => { const el = [...document.querySelectorAll('button')].find(x => /vault/i.test(x.getAttribute('aria-label') || x.textContent || '')); if (!el) return null; const r = el.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 } })
    if (b) { await p.touchscreen.touchStart(b.x, b.y); await sleep(420); await p.touchscreen.touchEnd() }
  } else { await p.keyboard.down('Space'); await sleep(420); await p.keyboard.up('Space') }
  await sleep(1500)
  const after = await dist()
  const dead = await p.evaluate(() => /the grey takes the light|fell into the void/i.test(document.body.innerText))
  await p.screenshot({ path: `${out}/${tag}-b-after-hop.jpg`, type: 'jpeg', quality: 85 })
  check(!dead && after > 560, `${tag} #hop: a held vault clears the taught tear (dist ${after}, dead=${dead}, score ${s})`)
  console.log(`info ${tag}: ${JSON.stringify({ ...r1, ridge: undefined })}`)
  await ctx.close()
}

await run('desk', false, false)
await run('desk-rm', false, true)
await run('phone', true, false)
await br.close()
check(posts.length === 0, `no /api/arcade POST went out (${posts.length} aborted${posts.length ? ': ' + posts.join(', ') : ''})`)
check(errs.length === 0, `no page errors${errs.length ? ': ' + errs.join(' | ') : ''}`)
console.log(fails ? `\n${fails} FAIL` : '\nALL PASS')
process.exit(fails ? 1 : 0)
