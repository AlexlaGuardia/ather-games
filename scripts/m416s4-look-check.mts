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
// --- Story L1 -> L2 centring (Alex's phone 12-04: level 2's board sat shifted right after clearing level 1).
// Phone emulation at 390 and 360: clear level 1 for real (a goal-colour bot, the Ather Surge when ready,
// retry on a loss), check the trail cannot pan sideways, open level 2, assert the board is centred.
const pickGoal = (p: Page, goal: string) => p.evaluate((goal) => {
  const g = document.querySelector('[data-board] .grid') as HTMLElement; const cells = [...g.children] as HTMLElement[]
  const lab = cells.map(c => c.getAttribute('aria-label') ?? ''); const locked = cells.map(c => c.tagName !== 'BUTTON' || !!c.querySelector('.border-\\[\\#e7c878\\]'))
  const W = 8
  const score = (b: string[]) => { const m = new Set<number>(); for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const c = b[y * W + x]; if (!c || c === 'Cloud-puff') continue
      let k = x; while (k < 8 && b[y * W + k] === c) k++; if (k - x >= 3) for (let q = x; q < k; q++) m.add(y * W + q)
      k = y; while (k < 8 && b[k * W + x] === c) k++; if (k - y >= 3) for (let q = y; q < k; q++) m.add(q * W + x) }
    let gs = 0; m.forEach(i => { if (b[i] === goal) gs++ }); return gs * 10 + m.size }
  let best: [number, number, number] | null = null
  for (let i = 0; i < 64; i++) for (const j of [i + 1, i + W]) { if (j >= 64 || (j === i + 1 && j % W === 0) || locked[i] || locked[j]) continue
    const b = lab.slice(); [b[i], b[j]] = [b[j], b[i]]; const sc = score(b); if (sc && (!best || sc > best[2])) best = [i, j, sc] }
  if (!best) return null
  const ctr = (i: number) => { const r = cells[i].getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2] }
  return { a: ctr(best[0]), b: ctr(best[1]) }
}, goal)
const boardGeo = (p: Page) => p.evaluate(() => { const b = document.querySelector('[data-board]') as HTMLElement | null; const r = b?.getBoundingClientRect()
  const root = document.querySelector('.gx-chrome') as HTMLElement | null
  return { vw: innerWidth, ctr: r ? r.x + r.width / 2 : null, w: r?.width ?? 0, sx: scrollX, rootSL: root?.scrollLeft ?? 0, vvl: window.visualViewport?.offsetLeft ?? 0 } })
for (const w of [390, 360]) {
  console.log(`== ${w} story: clear level 1, open level 2`)
  const ctx = await br.createBrowserContext()
  const p = await ctx.newPage(); await p.setViewport({ width: w, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 3 })
  const errs: string[] = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.goto(`${url}/manana`, { waitUntil: 'networkidle2', timeout: 120000 }); await sleep(1000)
  await clickText(p, 'Story'); await sleep(1300)
  await p.evaluate(() => (document.querySelector('[data-pitstop="0"]') as HTMLButtonElement)?.click()); await sleep(1600)
  let won = false
  const t0 = Date.now()
  while (!won && Date.now() - t0 < 300000) {
    if (await p.evaluate(() => !!document.querySelector('[data-trail-scroll]'))) { won = true; break }
    if (await p.evaluate(() => /OUT OF MOVES/.test(document.body.innerText))) { await clickText(p, 'Retry level'); await sleep(1500); continue }
    if (!(await p.evaluate(() => !!document.querySelector('[data-board] .grid[data-live]')))) { await sleep(200); continue }
    if (await p.evaluate(() => document.querySelector('[data-surge-bar]')?.getAttribute('data-surge-ready') === '1')) { await p.evaluate(() => (document.querySelector('[data-surge-bar]') as HTMLButtonElement).click()); await sleep(1500); continue }
    const mv = await pickGoal(p, 'Water'); if (!mv) { await sleep(300); continue }
    await p.mouse.move(mv.a[0], mv.a[1]); await p.mouse.down(); await p.mouse.move(mv.b[0], mv.b[1], { steps: 4 }); await p.mouse.up()
    await sleep(400)
  }
  chk(`${w} story: level 1 cleared by play, back on the trail`, won)
  await sleep(2500)
  const trail = await p.evaluate(() => { const sc = document.querySelector('[data-trail-scroll]') as HTMLElement | null; return sc ? { sw: sc.scrollWidth, cw: sc.clientWidth, ox: getComputedStyle(sc).overflowX } : null })
  chk(`${w} trail: cannot pan sideways (no x overflow, or clipped)`, !!trail && (trail.sw <= trail.cw || trail.ox === 'hidden' || trail.ox === 'clip'), JSON.stringify(trail))
  const here = await p.evaluate(() => document.querySelector('[data-here]')?.getAttribute('data-pitstop'))
  chk(`${w} trail: level 2 is the current pitstop`, here === '1', String(here))
  await p.evaluate(() => (document.querySelector('[data-here]') as HTMLButtonElement)?.click())
  await sleep(2000)
  const g = await boardGeo(p)
  chk(`${w} level 2: board centred (within 4 px)`, g.ctr !== null && Math.abs(g.ctr - g.vw / 2) <= 4 && g.w > 200, JSON.stringify(g))
  chk(`${w} level 2: nothing scrolled sideways`, g.sx === 0 && g.rootSL === 0 && g.vvl === 0, JSON.stringify(g))
  await p.screenshot({ path: `${out}/${w}-c-story-level2.png` })
  chk(`${w} story: 0 page errors`, errs.length === 0, errs.join(' | '))
  await ctx.close()
}

await br.close()
console.log(`m416s4-look: ${pass} ok, ${fail} fail`)
process.exit(fail ? 1 : 0)
