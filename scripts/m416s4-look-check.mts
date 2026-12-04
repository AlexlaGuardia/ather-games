// M416 s4 LOOK check: Mana'nana specials + home, 1280x800 and 390x844, throwaway context each.
//   npx tsx scripts/m416s4-look-check.mts [--url https://ather.games] [--out docs/looks/m416-s4-2026-12-04]
// Asserts (#6): an Endless board opened with ?look=specials carries all 5 special kinds; each special cell
// has a living mark whose animated part runs the expected CSS animation (computed animation-name), and its
// colour rune is still drawn; under prefers-reduced-motion the marks hold still. (#9): home has no mute
// button outside SiteNav and shows an orb cluster (>= 5 orbs, bobbing, inside the viewport, clear of the
// title and the mode cards). Perf: board fps with the 5 specials >= 85% of a plain board, same session.
// 0 page errors.
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync } from 'fs'

const flag = (k: string, d: string) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', '/tmp/m416s4')
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let pass = 0, fail = 0
const chk = (n: string, c: boolean, x = '') => { if (c) { pass++; console.log('  ok  ', n, x) } else { fail++; console.log('  FAIL', n, x) } }

const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio'] })
const clickText = (p: Page, t: string) => p.evaluate((t) => { const b = [...document.querySelectorAll('button')].find(x => x.textContent?.includes(t)); (b as HTMLButtonElement | undefined)?.click(); return !!b }, t)
const EXPECT: Record<string, string> = { surgeH: 'manana-mk-flow', surgeV: 'manana-mk-flow', prism: 'manana-mk-spin', star: 'manana-mk-pulse', burst: 'manana-mk-pulse' }

// every special cell on the board: its kind, the animation its mark runs, whether its rune is drawn
const marks = (p: Page) => p.evaluate(() => [...document.querySelectorAll('[data-board] [data-kind]')].map((c) => {
  const anim = c.querySelector('[data-mark] [data-anim], [data-mark][data-anim]') as HTMLElement | null
  const rune = c.querySelector('[data-rune] svg path')
  return { kind: c.getAttribute('data-kind') ?? '', anim: anim ? getComputedStyle(anim).animationName : 'none', rune: !!rune, mark: !!c.querySelector('[data-mark]') }
}))
// rAF frames over ms
const fps = (p: Page, ms: number) => p.evaluate((ms) => new Promise<number>((res) => { let n = 0; const t0 = performance.now(); const f = () => { n++; if (performance.now() - t0 < ms) requestAnimationFrame(f); else res(n * 1000 / (performance.now() - t0)) }; requestAnimationFrame(f) }), ms)

for (const vp of [{ w: 1280, h: 800, tag: '1280' }, { w: 390, h: 844, tag: '390' }]) {
  console.log(`== ${vp.tag}`)
  const ctx = await br.createBrowserContext()
  const p = await ctx.newPage(); await p.setViewport({ width: vp.w, height: vp.h })
  const errs: string[] = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.evaluateOnNewDocument('window.__name = (f) => f')

  // --- home (#9)
  await p.goto(`${url}/manana`, { waitUntil: 'networkidle2', timeout: 120000 }); await sleep(1200)
  const mute = await p.evaluate(() => [...document.querySelectorAll('button')].filter(b => /^(un)?mute$/i.test(b.getAttribute('aria-label') ?? '') && !b.closest('nav,[data-sitenav],header')).length)
  chk(`${vp.tag} home: no home mute button`, mute === 0, `found ${mute}`)
  const home = await p.evaluate(() => {
    const c = document.querySelector('[data-home-orbs]') as HTMLElement | null
    if (!c) return null
    const orbs = [...c.querySelectorAll('[data-orb]')] as HTMLElement[]
    const box = (e: Element) => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, r: r.right, b: r.bottom } }
    const ob = orbs.map(box)
    const all = { x: Math.min(...ob.map(o => o.x)), y: Math.min(...ob.map(o => o.y)), r: Math.max(...ob.map(o => o.r)), b: Math.max(...ob.map(o => o.b)) }
    const title = [...document.querySelectorAll('div')].find(d => d.textContent === "Mana'nana" && d.children.length === 0)
    const story = [...document.querySelectorAll('button')].find(b => b.textContent?.includes('Story'))
    const bob = getComputedStyle(orbs[0].parentElement!).animationName
    return { n: orbs.length, all, title: title ? box(title) : null, story: story ? box(story) : null, bob, marks: c.querySelectorAll('[data-mark]').length }
  })
  chk(`${vp.tag} home: orb cluster with >= 5 orbs`, !!home && home.n >= 5, JSON.stringify(home?.n))
  if (home) {
    chk(`${vp.tag} home: orbs bob (animation runs)`, home.bob !== 'none' && home.bob !== '', home.bob)
    chk(`${vp.tag} home: cluster inside the viewport`, home.all.x >= 0 && home.all.y >= 0 && home.all.r <= vp.w && home.all.b <= vp.h, JSON.stringify(home.all))
    chk(`${vp.tag} home: cluster sits above the title, clear of it`, !!home.title && home.all.b <= home.title.y + 2, JSON.stringify({ c: home.all.b, t: home.title?.y }))
    chk(`${vp.tag} home: mode cards still on screen`, !!home.story && home.story.b <= vp.h, JSON.stringify(home.story))
    chk(`${vp.tag} home: the cluster shows charged specials too`, home.marks >= 1, String(home.marks))
  }
  await p.screenshot({ path: `${out}/${vp.tag}-a-home.png` })

  // --- plain board fps (same session baseline)
  chk(`${vp.tag} endless opens`, await clickText(p, 'Endless')); await sleep(2200)
  const fPlain = await fps(p, 3000)

  // --- board with all specials (#6)
  await p.goto(`${url}/manana?look=specials`, { waitUntil: 'networkidle2', timeout: 120000 }); await sleep(1000)
  await clickText(p, 'Endless'); await sleep(2200)
  const m = await marks(p)
  const kinds = new Set(m.map(x => x.kind))
  for (const k of Object.keys(EXPECT)) chk(`${vp.tag} board carries a ${k}`, kinds.has(k))
  for (const x of m) {
    chk(`${vp.tag} ${x.kind}: living mark animates (${EXPECT[x.kind]})`, x.mark && x.anim === EXPECT[x.kind], x.anim)
    chk(`${vp.tag} ${x.kind}: colour rune still drawn`, x.rune)
  }
  const fSpec = await fps(p, 3000)
  console.log(`   fps plain ${fPlain.toFixed(1)} · with 5 specials ${fSpec.toFixed(1)}`)
  chk(`${vp.tag} perf: specials board fps >= 85% of plain`, fSpec >= fPlain * 0.85, `${fSpec.toFixed(1)} vs ${fPlain.toFixed(1)}`)
  await p.screenshot({ path: `${out}/${vp.tag}-b-specials.png` })

  // --- reduced motion: the marks hold still, still drawn
  await p.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]); await sleep(300)
  const rm = await marks(p)
  chk(`${vp.tag} reduced motion: marks stay drawn but still`, rm.length >= 5 && rm.every(x => x.mark && x.rune && x.anim === 'none'), JSON.stringify(rm.map(x => x.anim)))

  chk(`${vp.tag} 0 page errors`, errs.length === 0, errs.join(' | '))
  await ctx.close()
}
await br.close()
console.log(`m416s4-look: ${pass} ok, ${fail} fail`)
process.exit(fail ? 1 : 0)
