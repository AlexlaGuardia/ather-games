// M482 side-panel FILL check (s2 12-06: the fill is the DEFAULT, no ?panel flag any more), on prod with the page's REAL desktop CSS (the media block copied out of the page's own
// <style>, as scripts/m462-cabinet-check.mts does: headless 1280 is in touch mode otherwise and the side panel never shows).
//   --save <file> [--print]  snapshot the side-panel DOM of SNAP cabinets at 1280 + every side cabinet's housing height at
//                     each SIZE (the live baseline; s2 re-snapshots it after the fill went default)
//   --compare <file>  the side-panel DOM must be byte-identical to that snapshot (the live default did not move)
//   --fill [--heights <file>]  every side-panel cabinet, NO query flag, shows best / key legend / daily top 3 / tagline and
//                     fits (nothing clipped, housing inside the viewport, housing no taller than with the fill node removed
//                     in the same page, and, given --heights, no taller than the pre-default snapshot) at 1280x800, 1366x768, 1920x1080
//   --shots <dir>     the default panel at 1280x800 for SHOT cabinets -> <dir>/panel-<id>.jpg
// Never writes a daily board (POSTs aborted). Back-room cabinets need OWNER_KEY.
//   npx tsx scripts/m482-panel-fill-check.mts [--url https://ather.games] (--save f | --compare f | --fill | --shots dir)
import puppeteer, { type Page } from 'puppeteer-core'
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'fs'
import sharp from 'sharp'
import { GAMES } from '../src/lib/games'
import { PANEL_BEST } from '../src/lib/arcade/panel-best'
const KEY = process.env.OWNER_KEY || (existsSync('.env') ? /OWNER_KEY=(.+)/.exec(readFileSync('.env', 'utf8'))?.[1]?.trim() : undefined)
const flag = (k: string, d = '') => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d }
const has = (k: string) => process.argv.includes(k)
const url = flag('--url', 'https://ather.games')
const only = flag('--only').split(',').filter(Boolean)
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const CAB = ['atherdash', 'dewdrop', 'driftling', 'gravitar', 'lucernyx', 'rekindle', 'seedfall', 'squall', 'updraft', 'vault', 'voranyx', 'ward']
const SNAP = ['updraft', 'ward', 'rekindle']
const SHOT = ['updraft', 'ward', 'dewdrop', 'rekindle']
// no keyboard plate in the panel: mouse-only (Rekindle, Lucernyx); Vault's plate is still owed (src/app/vault/** = world)
const NO_PLATE = ['rekindle', 'lucernyx', 'vault']
const SIZES = [[1280, 800], [1366, 768], [1920, 1080]] as const
// the cabinet's desktop media block, unwrapped on DOMContentLoaded (s2: the fill's rules are inside it now)
const DESKTOP_CSS = `(() => {
  window.__name = window.__name || ((f) => f) // tsx keepNames wraps named arrows inside page.evaluate in __name()
  const unwrap = (t, at) => { const a = t.indexOf('{', at); let d = 0, j = a; for (; j < t.length; j++) { if (t[j] === '{') d++; else if (t[j] === '}') { d--; if (d === 0) break } } return t.slice(a + 1, j) }
  const add = (css, tag) => { const st = document.createElement('style'); st.setAttribute(tag, ''); st.textContent = css; document.head.appendChild(st) }
  document.addEventListener('DOMContentLoaded', () => { for (const s of document.querySelectorAll('style')) { const t = s.textContent || ''; const i = t.indexOf('@media (hover: hover) and (pointer: fine) {'); if (i < 0) continue; add(unwrap(t, i), 'data-m473-desktop'); break } })
})()`
let fails = 0
const ok = (c: boolean, m: string) => { if (!c) fails++; console.log(`${c ? 'PASS' : 'FAIL'} ${m}`) }
const br = await puppeteer.launch({ protocolTimeout: 120000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio'] })

async function open(id: string, w: number, h: number): Promise<{ p: Page; close: () => Promise<void> }> {
  const g = GAMES.find(x => x.id === id)!
  const ctx = await br.createBrowserContext(); const p = await ctx.newPage()
  if (g.tier === 'back-room') await p.goto(`${url}/owner?key=${encodeURIComponent(KEY!)}`, { waitUntil: 'domcontentloaded', timeout: 60000 })
  await p.setViewport({ width: w, height: h })
  await p.setRequestInterception(true)
  p.on('request', (rq) => { if (rq.method() === 'POST' && rq.url().includes('/api/arcade/')) rq.abort().catch(() => {}); else rq.continue().catch(() => {}) })
  await p.evaluateOnNewDocument(DESKTOP_CSS)
  await p.goto(url + g.href, { waitUntil: 'networkidle2', timeout: 45000 }).catch(() => {})
  await sleep(5000)
  return { p, close: () => ctx.close() }
}

// the side panel DOM: housing attributes (minus inline style, which carries the live --ac-* sizing) + the marquee + every
// panel-column child's outerHTML. The screen (.gx-chrome) is the game's own canvas world and is left out.
const snapshot = (p: Page) => p.evaluate(() => {
  const h = document.querySelector('[data-ac-housing]')
  if (!h) return null
  const attrs = [...h.attributes].filter(a => a.name !== 'style').map(a => `${a.name}=${a.value}`).join(' ')
  const kids = [...h.children].filter(c => !c.classList.contains('gx-chrome')).map(c => c.outerHTML)
  return { attrs, kids }
})

const avail = CAB.filter(id => !only.length || only.includes(id)).filter(id => GAMES.find(g => g.id === id)?.tier !== 'back-room' || KEY)

if (has('--save') || has('--compare')) {
  const file = flag('--save') || flag('--compare')
  const base = has('--compare') ? JSON.parse(readFileSync(file, 'utf8')) : {}
  const out: Record<string, unknown> = {}
  for (const id of SNAP.filter(i => avail.includes(i))) {
    const { p, close } = await open(id, 1280, 800)
    const s = await snapshot(p); await close()
    out[id] = s
    if (has('--compare')) ok(JSON.stringify(s) === JSON.stringify(base[id]), `${id}: panel DOM (no query flag) identical to the snapshot (${s?.kids.length} panel nodes, ${JSON.stringify(s).length} B)`)
    else console.log(`saved ${id}: ${s?.kids.length} panel nodes, ${JSON.stringify(s).length} B`)
  }
  if (has('--save')) {
    const heights: Record<string, number> = {}
    for (const id of avail) for (const [w, h] of SIZES) {
      const { p, close } = await open(id, w, h)
      const r = await p.evaluate(() => { const hs = document.querySelector('[data-ac-housing]'); return hs && hs.classList.contains('ac-side') && getComputedStyle(hs).display === 'grid' ? hs.getBoundingClientRect().height : null })
      await close()
      if (r != null) { heights[`${id}@${w}x${h}`] = r; console.log(`height ${id} ${w}x${h}: ${r.toFixed(1)}`) }
    }
    out.heights = heights
    const body = JSON.stringify({ _note: `M482 pre-deploy side-panel snapshot, ${url}, ${new Date().toISOString()}`, ...out }, null, 1)
    writeFileSync(file, body)
    if (has('--print')) console.log('SNAPSHOT-JSON ' + JSON.stringify(JSON.parse(body))) // a remote run (EliteDesk) hands the file back via the log
  }
}

if (has('--fill')) {
  const pre: Record<string, number> = has('--heights') ? JSON.parse(readFileSync(flag('--heights'), 'utf8')).heights ?? {} : {}
  for (const id of avail) {
    for (const [w, h] of SIZES) {
      const { p, close } = await open(id, w, h)
      const side = await p.evaluate(() => !!document.querySelector('[data-ac-housing].ac-side') && getComputedStyle(document.querySelector('[data-ac-housing]')!).display === 'grid')
      if (!side) { await close(); console.log(`---- ${id} ${w}x${h}: not a side-panel cabinet`); continue }
      await sleep(1500) // the board fetch
      const r = await p.evaluate(() => {
        const f = document.querySelector('[data-ac-fill]') as HTMLElement | null
        const hs = document.querySelector('[data-ac-housing]') as HTMLElement
        if (!f) return null
        const fr = f.getBoundingClientRect(), hr = hs.getBoundingClientRect()
        const vis = (el: Element | null) => !!el && (el as HTMLElement).getClientRects().length > 0
        const kids = [...f.children].filter(c => c.tagName !== 'STYLE')
        const lastBottom = Math.max(...kids.map(c => c.getBoundingClientRect().bottom))
        const plate = document.querySelector('[data-ac-housing] .ac-keys') as HTMLElement | null
        const pr = plate?.getBoundingClientRect()
        return {
          shown: vis(f) && fr.width > 50 && fr.height > 20, x: fr.x, top: fr.top, bottom: fr.bottom, lastBottom, scroll: f.scrollHeight, client: f.clientHeight,
          hBottom: hr.bottom, hHeight: hr.height, vh: innerHeight,
          best: [...f.querySelectorAll('[data-ac-fill-best] > div')].map(d => (d as HTMLElement).innerText.replace(/\s+/g, ' ').trim()),
          board: vis(f.querySelector('[data-ac-fill-board]')) ? (f.querySelector('[data-ac-fill-board]') as HTMLElement).innerText.replace(/\s+/g, ' ').trim() : null,
          rows: [...f.querySelectorAll('[data-ac-fill-row]')].map(d => (d as HTMLElement).innerText.replace(/\s+/g, ' ').trim()),
          tag: (f.querySelector('[data-ac-fill-tagline]') as HTMLElement | null)?.innerText ?? null,
          plate: !!pr && pr.width > 0 && pr.right <= fr.right + 2 && pr.left >= fr.left - 2,
        }
      })
      // "not grown", same page: drop the fill node (its :has() row rule goes with it) and read the housing again
      // and the SCREEN (s2 hub 12-06: the fill must never steal play width): .gx-chrome css width with vs without the fill
      const scr = () => (document.querySelector('[data-ac-housing] > .gx-chrome') as HTMLElement | null)?.getBoundingClientRect().width ?? 0
      const wFill = await p.evaluate(scr)
      const hPlain = await p.evaluate(() => { document.querySelector('[data-ac-fill]')?.remove(); return document.querySelector('[data-ac-housing]')!.getBoundingClientRect().height })
      await sleep(300)
      const wPlain = await p.evaluate(scr)
      await close()
      const L = `${id} ${w}x${h}`
      if (!r || !r.shown) { ok(false, `${L}: fill shown by default (no query flag)`); continue }
      const spec = PANEL_BEST[id] ?? {}
      const wantBest = (spec.endless ? 1 : 0) + (spec.daily ? 1 : 0)
      ok(r.best.length === wantBest && r.best.every(b => /\d/.test(b)), `${L}: best rows ${r.best.length}/${wantBest} [${r.best.join(' | ')}]`)
      if (NO_PLATE.includes(id)) console.log(`---- ${L}: no key plate (${id === 'vault' ? 'owed, vault/** is world' : 'mouse-only'})`)
      else ok(r.plate, `${L}: key legend plate in the panel column`)
      if (spec.board) ok(!!r.board && (r.rows.length > 0 ? r.rows.length <= 3 && !r.rows.some(x => /jin-check/i.test(x.split(' ')[1] ?? '')) : /no runs yet today/.test(r.board)), `${L}: daily top 3 (${r.rows.length} rows${r.rows.length ? ': ' + r.rows.join(' | ') : ', empty line'})`)
      ok(r.tag === GAMES.find(g => g.id === id)!.tagline, `${L}: tagline = games.ts`)
      ok(r.scroll <= r.client + 1 && r.lastBottom <= r.bottom + 1, `${L}: fill content fits (content ${r.scroll} <= box ${r.client}, last bottom ${r.lastBottom.toFixed(0)} <= ${r.bottom.toFixed(0)})`)
      ok(r.hBottom <= r.vh + 0.5 && Math.abs(r.hHeight - hPlain) <= 1, `${L}: housing inside the viewport (bottom ${r.hBottom.toFixed(0)} <= ${r.vh}) and not grown (${r.hHeight.toFixed(0)} vs ${hPlain.toFixed(0)} without the fill)`)
      ok(wFill > 0 && Math.abs(wFill - wPlain) <= 1, `${L}: screen width ${wFill.toFixed(0)} == ${wPlain.toFixed(0)} without the fill`)
      const k = `${id}@${w}x${h}`
      if (pre[k] != null) ok(Math.abs(r.hHeight - pre[k]) <= 1, `${L}: housing ${r.hHeight.toFixed(0)} == pre-default snapshot ${pre[k].toFixed(0)}`)
      else if (has('--heights')) ok(false, `${L}: no pre-default height in the snapshot`)
    }
  }
}

if (has('--shots')) {
  const dir = flag('--shots'); mkdirSync(dir, { recursive: true })
  for (const id of SHOT.filter(i => avail.includes(i))) {
    const { p, close } = await open(id, 1280, 800)
    await sleep(1500)
    const buf = await p.screenshot({ type: 'png' }) as Buffer; await close()
    await sharp(buf).jpeg({ quality: 82 }).toFile(`${dir}/panel-${id}.jpg`)
    console.log(`shot ${dir}/panel-${id}.jpg`)
  }
}

await br.close()
console.log(fails ? `RESULT FAIL (${fails})` : 'RESULT ALL PASS')
process.exit(fails ? 1 : 0)
