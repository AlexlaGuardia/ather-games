// BETA M380: THE ENEMIES GALLERY on prod (owner, on the box: /shimmer/dev is owner-gated). 1280x800 desktop.
//   the list = the game's registry (enemies.ts MOBS, itself held to the game's kind unions by enemies.test.ts), each mob draws, every act
//   button changes the state the body reads, the stats panel = statsOf (the game's tables), the old bench urls redirect, 0 errors.
//   OWNER_KEY=.. npx tsx scripts/m380-enemies-check.mts [--url ..] [--out ..] [--look docs/looks/m380-2026-12-03/gallery.jpg]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync } from 'fs'
import { dirname } from 'path'
import { MOBS, statsOf } from '../src/app/shimmer/dev/enemies/enemies'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', '/tmp/m380-check'), look = flag('--look', '')
mkdirSync(out, { recursive: true })
const KEY = process.env.OWNER_KEY ?? ''
if (!KEY) { console.error('no OWNER_KEY'); process.exit(2) }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const errs: string[] = []
type W = any
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
try {
  const p: Page = await (await br.createBrowserContext()).newPage()
  p.on('pageerror', e => errs.push('pageerror: ' + String(e).slice(0, 200)))
  p.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource.*(404|net::ERR_ABORTED)/.test(m.text())) errs.push('console: ' + m.text().slice(0, 200)) })
  await p.setViewport({ width: 1280, height: 800 }); await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'domcontentloaded', timeout: 120000 })
  const open = async (path: string) => { await p.goto(url + path, { waitUntil: 'domcontentloaded', timeout: 240000 }); await p.waitForFunction(() => !!(window as W).__enemies, { timeout: 240000 }) }
  await open('/shimmer/dev/enemies')
  const reg = await p.evaluate(() => ({ count: (window as W).__enemies.count, ids: (window as W).__enemies.ids, dom: document.querySelectorAll('[data-mob]').length }))
  ok(reg.count === MOBS.length && reg.dom === MOBS.length && JSON.stringify(reg.ids) === JSON.stringify(MOBS.map(m => m.id)), `list = the registry: ${reg.dom} listed, ${MOBS.length} in code (${reg.ids.join(' ')})`)
  // the keeper off: what is left to draw is the ground (1 call) and the mob
  await p.evaluate(() => { const b = [...document.querySelectorAll('[data-controls] button')].find(x => x.textContent === 'Keeper') as HTMLElement; b.click() })
  for (const m of MOBS) {
    await p.click(`[data-mob="${m.id}"]`); await sleep(m.body === 'root' ? 6000 : 2500)
    const gl = await p.evaluate(() => (window as W).__enemies.gl()) as { calls: number; tris: number }
    const extra = m.body === 'root' ? await p.evaluate(() => (window as W).__rootModel?.()) as W : null
    ok(gl.calls >= 2 && gl.tris > 2, `${m.id}: draws (calls ${gl.calls}, tris ${gl.tris})${extra ? ` rootwalker model ${extra.load}, live ${extra.live}` : ''}`)
    if (extra) ok(extra.load === 'ok' && extra.live >= 1, `${m.id}: body C model loaded and drawn`)
    const st = await p.evaluate(() => Object.fromEntries([...document.querySelectorAll('[data-stat]')].map(e => [(e as HTMLElement).dataset.stat, e.textContent])))
    const want = statsOf(m.id)
    ok(JSON.stringify(st) === JSON.stringify(want), `${m.id}: stats = the tables (hp ${st.hp} · ${st.speed} · ${st.damage} · ${st.drops})`)
    const states = async (act: string) => {
      await p.click(`[data-act="${act}"]`); const seen = new Set<string>()
      for (let k = 0; k < 14; k++) { await sleep(220); const s = await p.evaluate(() => ({ a: (window as W).__enemies.seen.act, s: (window as W).__enemies.seen.state })); if (s.a === act) seen.add(s.s) }
      return seen
    }
    const base = await states(m.acts[0].id)
    for (const a of m.acts.slice(1)) {
      const got = await states(a.id), novel = [...got].filter(s => !base.has(s))
      ok(novel.length > 0, `${m.id}/${a.id}: state changes (${[...got].join(', ')}) vs ${m.acts[0].id} (${[...base].join(', ')})`)
      if (look && m.id === 'rootwalker' && a.id === 'slam') {
        await p.evaluate(() => { const b = [...document.querySelectorAll('[data-controls] button')].find(x => x.textContent === 'Keeper') as HTMLElement; b.click() })
        await p.click('[data-act="slam"]'); await sleep(900); mkdirSync(dirname(look), { recursive: true })
        await p.screenshot({ path: look as `${string}.jpeg`, type: 'jpeg', quality: 62 }); console.log('look ->', look)
        await p.evaluate(() => { const b = [...document.querySelectorAll('[data-controls] button')].find(x => x.textContent === 'Keeper') as HTMLElement; b.click() })
      }
    }
  }
  // the old benches redirect here with their mob (and their controls) selected
  await open('/shimmer/dev/walker?act=walk')
  const w = await p.evaluate(() => ({ href: location.href, mob: (window as W).__enemies.mob, act: (window as W).__enemies.act }))
  ok(/\/shimmer\/dev\/enemies\?/.test(w.href) && w.mob === 'walker' && w.act === 'walk', `/shimmer/dev/walker?act=walk -> ${w.href.replace(url, '')} (mob ${w.mob}, act ${w.act})`)
  await open('/shimmer/dev/champion?v=B&time=night')
  await p.waitForFunction(() => ((window as W).__enemies.seen.drawn.look ?? 0) > 0, { timeout: 60000 }).catch(() => {})
  const c = await p.evaluate(() => ({ href: location.href, mob: (window as W).__enemies.mob, look: !!document.querySelector('[data-look="B"].border-amber-300\\/70'), drawn: (window as W).__enemies.seen.drawn.look ?? 0 }))
  ok(/\/shimmer\/dev\/enemies\?/.test(c.href) && c.mob === 'champion' && c.look && c.drawn > 0, `/shimmer/dev/champion?v=B -> ${c.href.replace(url, '')} (mob ${c.mob}, look bench B ${c.look}, drawn ${c.drawn})`)
  await p.screenshot({ path: `${out}/champion-bench-B.png` })
  ok(errs.length === 0, `0 errors${errs.length ? ': ' + errs.slice(0, 5).join(' | ') : ''}`)
} finally { await br.close() }
console.log(fails ? `FAIL ${fails}` : 'ALL PASS')
process.exit(fails ? 1 : 0)
