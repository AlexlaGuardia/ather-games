// M462 cabinet identity check: per arcade cabinet, on prod, at 1280x800 (desktop CSS) and 390x844:
//   - the game's registry accent (games.ts `accent`) is what the cabinet applies (--ac-rgb on the housing,
//     marquee text colour, START button background when the ready screen shows one)
//   - a lit marquee is present and carries the game's title
//   - the housing rect sits inside the viewport
//   - the play area (largest canvas / game screen) is not smaller than the --baseline run's (no shrink)
// and across the lineup: the applied accents are not all one colour (>= 6 distinct).
//   npx tsx scripts/m462-cabinet-check.mts [--url https://ather.games] [--out docs/looks/m462-2026-12-06]
//     [--save-baseline f.json | --baseline f.json] [--shots]
// M477: the 390 leg reads the READY view. Rekindle (M464) and Vault (M470) now open on a title card, so their 390
//   ready numbers moved without the live playfield moving (proof: scripts/m477-play390-probe.mts). Current baseline:
//   docs/looks/m477-2026-12-06/m462-base.json (its _note says what changed and why).
import puppeteer from 'puppeteer-core'
import { mkdirSync, existsSync, readFileSync, writeFileSync } from 'fs'
import sharp from 'sharp'
import { GAMES, gameAccent } from '../src/lib/games'
const KEY = process.env.OWNER_KEY || (existsSync('.env') ? /OWNER_KEY=(.+)/.exec(readFileSync('.env', 'utf8'))?.[1]?.trim() : undefined)
const flag = (k: string, d: string) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', 'docs/looks/m462-2026-12-06')
const saveBase = flag('--save-baseline', ''), baseFile = flag('--baseline', ''), shots = process.argv.includes('--shots')
mkdirSync(out, { recursive: true })
const base: Record<string, number | string> = baseFile && existsSync(baseFile) ? JSON.parse(readFileSync(baseFile, 'utf8')) : {}
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
// the games housed in the shared ArcadeCabinet (Mana'nana is not; Nolmir is not arcade). M479: Gravitar joined (back-room,
// so it is measured only with OWNER_KEY). --only id1,id2 limits the run (the lineup-distinct assert then needs the full set).
const CAB = ['rekindle', 'ward', 'updraft', 'seedfall', 'voranyx', 'driftling', 'squall', 'dewdrop', 'vault', 'atherdash', 'lucernyx', 'gravitar']
const only = flag('--only', '').split(',').filter(Boolean)
const games = CAB.filter(id => !only.length || only.includes(id)).map(id => GAMES.find(g => g.id === id)!).filter(g => g && (g.tier !== 'back-room' || KEY))
// M468: plan item 5 landed (Ward + Voranyx fit 1280x800), so the KNOWN_OVER exemption is gone: every cabinet asserts fit.
// M473: copy the cabinet's REAL desktop media block (ArcadeCabinet's <style>, `@media (hover: hover) and (pointer: fine)...`)
// and apply it unconditionally, instead of a hand-kept mirror of its values (headless answers hover:none, so the
// media query itself never matches). Whatever ships is what the check measures; nested @media blocks inside it still apply.
const DESKTOP_CSS = `document.addEventListener('DOMContentLoaded', () => { for (const s of document.querySelectorAll('style')) { const t = s.textContent || ''; const i = t.indexOf('@media (hover: hover) and (pointer: fine)'); if (i < 0) continue; const a = t.indexOf('{', i); let d = 0, j = a; for (; j < t.length; j++) { if (t[j] === '{') d++; else if (t[j] === '}') { d--; if (d === 0) break } } const st = document.createElement('style'); st.setAttribute('data-m473-desktop', ''); st.textContent = t.slice(a + 1, j); document.head.appendChild(st); break } })`
const hexRgb = (h: string) => { const n = parseInt(h.slice(1), 16); return `rgb(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255})` }
const br = await puppeteer.launch({ protocolTimeout: 120000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio'] })
let fails = 0; const applied: string[] = []; const play: Record<string, number | string> = {}
// M473: desktop fit at three monitor sizes; 390 portrait (touch deck) must be byte-identical to the baseline.
const SIZES = [[1280, 800], [1366, 768], [1920, 1080], [390, 844]] as const
const ok = (c: boolean, m: string) => { if (!c) fails++; console.log(`${c ? 'PASS' : 'FAIL'} ${m}`) }
for (const [w, h] of SIZES) {
  for (const g of games) {
    const ctx = await br.createBrowserContext(); const p = await ctx.newPage()
    if (g.tier === 'back-room') await p.goto(`${url}/owner?key=${encodeURIComponent(KEY!)}`, { waitUntil: 'domcontentloaded', timeout: 60000 })
    await p.setViewport({ width: w, height: h })
    // M473 (hub 12-06): this check must never write a daily board. Any leaderboard POST is aborted and counted.
    let lbPosts = 0
    await p.setRequestInterception(true)
    p.on('request', (rq) => { if (rq.method() === 'POST' && rq.url().includes('/api/arcade/leaderboard')) { lbPosts++; rq.abort().catch(() => {}) } else rq.continue().catch(() => {}) })
    if (w >= 1000) await p.evaluateOnNewDocument(DESKTOP_CSS)
    try { await p.goto(url + g.href, { waitUntil: 'networkidle2', timeout: 45000 }) } catch { /* settle below */ }
    await sleep(5000)
    const r = await p.evaluate(() => {
      const hous = (document.querySelector('[data-ac-housing]') ?? document.querySelector('div.rounded-2xl.backdrop-blur-sm')) as HTMLElement | null
      const hr = hous?.getBoundingClientRect()
      const mq = document.querySelector('[data-ac-marquee]') as HTMLElement | null
      const mqText = mq?.querySelector('[data-ac-marquee-title]') as HTMLElement | null
      const start = [...document.querySelectorAll('button')].find(b => /START/.test(b.textContent ?? '')) as HTMLElement | undefined
      // play area = the biggest canvas / svg board / .gx-chrome screen frame on the page
      let area = 0
      for (const c of document.querySelectorAll('canvas, svg, .gx-chrome')) { const b = c.getBoundingClientRect(); if (b.width * b.height > area) area = b.width * b.height }
      const desk = !!document.querySelector('style[data-m473-desktop]')
      return {
        desk, housingPx: hr ? `${hr.left.toFixed(1)},${hr.top.toFixed(1)} ${hr.width.toFixed(1)}x${hr.height.toFixed(1)}` : '',
        housing: hr ? { t: hr.top, b: hr.bottom, l: hr.left, r: hr.right } : null,
        rgbVar: hous ? getComputedStyle(hous).getPropertyValue('--ac-rgb').trim() : '',
        marquee: !!mq, title: mqText?.textContent?.trim() ?? '', mqColor: mqText ? getComputedStyle(mqText).color : '',
        startBg: start ? getComputedStyle(start).backgroundColor : '',
        area: Math.round(area),
      }
    })
    const want = hexRgb(gameAccent(g.id)), tag = w === 1280 || w === 390 ? `${g.id}@${w}` : `${g.id}@${w}x${h}`
    ok(r.housing !== null, `${tag} housing found`)
    if (r.housing) ok(r.housing.t >= 0 && r.housing.b <= h + 0.5 && r.housing.l >= 0 && r.housing.r <= w + 0.5,
      `${tag} housing inside ${w}x${h} (t${r.housing.t.toFixed(0)} b${r.housing.b.toFixed(0)} l${r.housing.l.toFixed(0)} r${r.housing.r.toFixed(0)})`)
    ok(r.rgbVar !== '' && `rgb(${r.rgbVar})` === want, `${tag} cabinet accent --ac-rgb=${r.rgbVar || '(none)'} want ${want}`)
    ok(r.marquee && r.title.toLowerCase() === g.title.toLowerCase(), `${tag} marquee shows "${r.title}" want "${g.title}"`)
    ok(r.mqColor === want, `${tag} marquee lit in accent ${r.mqColor || '(none)'}`)
    if (r.startBg) ok(r.startBg === want, `${tag} START in accent ${r.startBg}`)
    const b0 = base[tag]
    play[tag] = r.area
    if (w >= 1000) ok(r.desk, `${tag} desktop media block applied`)
    const pct = (100 * r.area / (w * h)).toFixed(1)
    if (w === 390) {
      // M473: the phone cabinet must not move at all: same play area, same housing box, to the px.
      if (b0 !== undefined) ok(r.area === b0, `${tag} play area ${r.area} == baseline ${b0} (390 unchanged)`)
      else console.log(`info ${tag} play area ${r.area} (${pct}% of viewport, no baseline)`)
      const hb = base[`${tag}:housing`]
      if (hb !== undefined) ok(r.housingPx === hb, `${tag} housing ${r.housingPx} == baseline ${hb} (390 unchanged)`)
    } else if (b0 !== undefined) ok(r.area >= (b0 as number) * 0.99, `${tag} play area ${r.area} (${pct}% of viewport) >= baseline ${b0} (${(100 * (b0 as number) / (w * h)).toFixed(1)}%), x${(r.area / Math.max(1, b0 as number)).toFixed(2)}`)
    else console.log(`info ${tag} play area ${r.area} (${pct}% of viewport, no baseline)`)
    play[`${tag}:housing`] = r.housingPx
    if (w === 1280) applied.push(r.rgbVar)
    if (shots && (w === 1280 || w === 390)) await p.screenshot({ path: `${out}/${w}-${g.id}.png` })
    if (w >= 1000) {
      // M473: the PLAYING cabinet must fit too (score rows + keybind plate show once a run starts): endless if the
      // ready card offers it, then Enter (useStartKey), then measure the housing again.
      await p.evaluate(`(() => { const b = [...document.querySelectorAll('button')].find(x => /^endless$/i.test((x.textContent || '').trim())); if (b) b.click() })()`)
      await sleep(300); await p.keyboard.press('Enter'); await sleep(1500)
      const hp = await p.evaluate(`(() => { const h = document.querySelector('[data-ac-housing]'); if (!h) return null; const r = h.getBoundingClientRect(); return { t: r.top, b: r.bottom, l: r.left, r: r.right } })()`) as { t: number; b: number; l: number; r: number } | null
      if (hp) ok(hp.t >= 0 && hp.b <= h + 0.5 && hp.l >= 0 && hp.r <= w + 0.5, `${tag} PLAYING housing inside ${w}x${h} (t${hp.t.toFixed(0)} b${hp.b.toFixed(0)} l${hp.l.toFixed(0)} r${hp.r.toFixed(0)})`)
      // M473: the grown cabinet must not slide under SiteNav's fixed MENU button (top right).
      const lap = await p.evaluate(`(() => { const h = document.querySelector('[data-ac-housing]'); const m = [...document.querySelectorAll('button, a')].find(x => /^\\W*menu$/i.test((x.textContent || '').trim())); if (!h || !m) return 'no-menu'; const a = h.getBoundingClientRect(), b = m.getBoundingClientRect(); return (a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom) ? 'overlap r' + Math.round(a.right) + ' menu l' + Math.round(b.left) : 'clear' })()`) as string
      ok(lap === 'clear', `${tag} PLAYING housing clear of the MENU button (${lap})`)
      if (shots && w === 1280) await p.screenshot({ path: `${out}/${w}-${g.id}-playing.png` })
    }
    ok(lbPosts === 0, `${tag} no daily-board POST (${lbPosts})`)
    await ctx.close()
  }
}
const distinct = new Set(applied.filter(Boolean)).size
if (!only.length) ok(distinct >= 6, `lineup: ${distinct} distinct applied accents across ${applied.length} cabinets (>= 6)`)
// the catalog cards wear their accents (glyph colour)
{
  const ctx = await br.createBrowserContext(); const p = await ctx.newPage(); await p.setViewport({ width: 1280, height: 800 })
  await p.goto(url + '/arcade/all', { waitUntil: 'networkidle2', timeout: 45000 }).catch(() => {}); await sleep(2500)
  const cols = await p.evaluate(() => [...document.querySelectorAll('[data-card-glyph]')].map(e => getComputedStyle(e).color))
  const n = new Set(cols).size
  ok(cols.length >= 8 && n >= 6, `catalog: ${cols.length} accent-trimmed cards, ${n} distinct glyph colours (>= 6)`)
  await ctx.close()
}
if (saveBase) writeFileSync(saveBase, JSON.stringify(play, null, 1))
if (shots) {
  for (const w of [1280, 390]) {
    const tw = w === 1280 ? 320 : 156, th = w === 1280 ? 200 : 338
    const tiles = await Promise.all(games.map(async (g) => {
      const img = await sharp(`${out}/${w}-${g.id}.png`).resize(tw, th).toBuffer()
      const lab = Buffer.from(`<svg width="${tw}" height="22"><rect width="${tw}" height="22" fill="#000"/><text x="6" y="16" font-family="sans-serif" font-size="14" fill="#fff">${g.title}</text></svg>`)
      return sharp({ create: { width: tw, height: th + 22, channels: 3, background: '#000' } }).composite([{ input: img, top: 22, left: 0 }, { input: lab, top: 0, left: 0 }]).png().toBuffer()
    }))
    const cols = w === 1280 ? 4 : 6, rows = Math.ceil(tiles.length / cols)
    await sharp({ create: { width: cols * (tw + 4), height: rows * (th + 26), channels: 3, background: '#222' } })
      .composite(tiles.map((t, i) => ({ input: t, left: (i % cols) * (tw + 4), top: Math.floor(i / cols) * (th + 26) }))).jpeg({ quality: 82 }).toFile(`${out}/contact-sheet-${w}.jpg`)
  }
  // the catalog with its accent-trimmed cards
  for (const [w, h] of [[1280, 800], [390, 844]] as const) {
    const ctx = await br.createBrowserContext(); const p = await ctx.newPage(); await p.setViewport({ width: w, height: h })
    await p.goto(url + '/arcade/all', { waitUntil: 'networkidle2', timeout: 45000 }).catch(() => {}); await sleep(3000)
    await p.screenshot({ path: `${out}/catalog-${w}.png` }); await ctx.close()
  }
}
console.log(fails ? `M462 CHECK: ${fails} FAIL` : 'M462 CHECK: ALL PASS')
await br.close()
process.exit(fails ? 1 : 0)
