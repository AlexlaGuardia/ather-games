// ── BETA M273 s2: MANA'MALS ARE PASSIVES + ONE FAV ON THE GREEN, PLAYED (390x844 touch; --desk = 1280x800). Non-owner.
//  A. a keeper who owns Drifthorn (Forestry @15, open.companion.v1 met), no fav: the on-cue helper is gone (no __manamalHelper),
//     the passive is live (window.__manamal: passives() = Drifthorn on forestry at the table's 5%; 600 rolls of the call sites'
//     one roll hit ~5%, and none on prospecting), nothing strolls the Green.
//  B. pick Drifthorn as fav on the Character tab (tap its cell): it appears on the centre Green and wanders (>= 3 m of ground
//     covered), every frame clear of the gate / Chordstone / lamps / landing spots (GREEN_KEEP_OUTS, read in node too).
//  C. reload: still the fav, still strolling, still clear.  D. a keeper with NO Mana'mal: no passive, nothing on the Green.
//  Throughout: no Mana'mal in the follow formation; 0 page errors.
//   npx tsx scripts/m273-fav-green-check.mts [--url https://ather.games] [--out dir] [--desk]
import puppeteer from 'puppeteer-core'
import { mkdirSync } from 'fs'
import { dismissStartCard } from './lib/start-card.mts'
import { favClear } from '../src/app/shimmer/open/ather/manamal-fav'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const desk = true /* M305 desktop only (was process.argv.includes('--desk')) */
const url = flag('--url', 'https://ather.games'), out = flag('--out', `/tmp/m273s2${desk ? '-desk' : ''}`); mkdirSync(out, { recursive: true })
let fails = 0
const ok = (c: boolean, m: string) => { console.log(c ? '  ok  ' : '  FAIL', m); if (!c) fails++ }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const errs: string[] = []
const page = async (met: string[]) => {
  const p = await br.newPage(); await p.setViewport(desk ? { width: 1280, height: 800 } : { width: 1280, height: 800 })
  p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.evaluateOnNewDocument((co: string) => {
    if (sessionStorage.getItem('m273s2')) return
    sessionStorage.setItem('m273s2', '1')
    localStorage.setItem('ather:shimmer:birthRune', 'star')
    localStorage.setItem('open.tutorial.v1', JSON.stringify({ v: 1, live: false, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait', 'rinquest'], b2: 'accepted', baitDay: null }))
    localStorage.setItem('open.companion.v1', co)
  }, JSON.stringify({ active: null, met, sentHome: true }))
  return p
}
const load = async (p: puppeteer.Page) => {
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=14`, { waitUntil: 'load', timeout: 180000 })
  await dismissStartCard(p, 90000)
  await p.waitForFunction(() => !!(window as any).__ather?.state && !!(window as any).__manamal, { timeout: 180000, polling: 1000 }); await sleep(4000)
}
const M = <T,>(p: puppeteer.Page, fn: string) => p.evaluate(`window.__manamal.${fn}`) as Promise<T>
const fav = (p: puppeteer.Page) => p.evaluate(() => { const f = (window as any).__manamalFav; return f ? { id: f.id, x: f.x, z: f.z, frames: f.frames, bad: f.bad } : null })
const inFormation = (p: puppeteer.Page) => p.evaluate(() => ((window as any).__formation?.members ?? []).filter((m: any) => m.kind === 'manamal').length) as Promise<number>
/** sample the fav until `frames` more of ITS frames have run (its clock = the frame clock, dt <= 0.05 s: swiftshader runs ~5 fps,
 *  so wall time says nothing; 1200 frames = 60 s of its life), capped at `ms` wall: distinct ground covered, every sample clear */
const stroll = async (p: puppeteer.Page, frames: number, ms: number) => {
  const pts: { x: number; z: number }[] = [], t0 = Date.now(), f0 = (await fav(p))?.frames ?? 0; let clear = true
  while (Date.now() - t0 < ms && ((await fav(p))?.frames ?? 0) - f0 < frames) { const f = await fav(p); if (f && Number.isFinite(f.x)) { pts.push({ x: f.x, z: f.z }); if (!favClear(f.x, f.z)) clear = false } await sleep(1000) }
  let span = 0; for (const a of pts) for (const b of pts) span = Math.max(span, Math.hypot(a.x - b.x, a.z - b.z))
  return { n: pts.length, span, clear, f: await fav(p) }
}

// ── A + B + C: Drifthorn owned
{
  const p = await page(['drifthorn']); await load(p)
  ok(await p.evaluate(() => (window as any).__ather.zone()) === 'plot', 'A. at home (the plot + its Green)')
  ok(await p.evaluate(() => (window as any).__manamalHelper === undefined), 'A. the on-cue helper is gone (no __manamalHelper)')
  const ps = await M<{ skill: string; id: string; chance: number }[]>(p, 'passives()'), table = await M<Record<string, { lesser: number }>>(p, 'table')
  ok(ps.length === 1 && ps[0].id === 'drifthorn' && ps[0].skill === 'forestry' && ps[0].chance === table.forestry.lesser && table.forestry.lesser === 0.05, `A. passive: ${JSON.stringify(ps)} (table forestry ${table.forestry?.lesser})`)
  const hits = await M<number>(p, 'roll("forestry", 600)'), none = await M<number>(p, 'roll("prospecting", 200)'), rolls = await M<Record<string, { n: number; hits: number; who: string }>>(p, 'rolls()')
  ok(hits >= 12 && hits <= 54 && none === 0 && rolls.forestry?.who === 'drifthorn' && rolls.forestry.n >= 600, `A. 600 Grovekin rolls hit ${hits} (~30 at 5%), prospecting ${none}; rolls ${JSON.stringify(rolls)}`)
  const f0 = await fav(p)
  ok(!f0 || (f0.id === null && f0.frames === 0), `A. no fav = nothing on the Green (${JSON.stringify(f0)})`)
  // B: the picker
  await p.keyboard.press('KeyP'); await sleep(1500)
  await p.evaluate(() => document.querySelector('[data-char-section="companion"]')?.scrollIntoView({ block: 'start' })); await sleep(1200)
  await p.screenshot({ path: `${out}/b-picker.png` }).catch(() => {})
  const cell = await p.$('[data-companion-grid] [data-cell="drifthorn"]')
  ok(!!cell, 'B. Drifthorn listed in the picker')
  if (cell) await cell.click()
  await sleep(800)
  const pick = await p.evaluate(() => ({ avatar: document.querySelector('[data-companion-avatar]')?.getAttribute('data-companion-avatar'), saved: JSON.parse(localStorage.getItem('open.companion.v1') ?? 'null')?.active }))
  ok(pick.avatar === 'drifthorn' && pick.saved === 'drifthorn', `B. picked as fav: ${JSON.stringify(pick)}`)
  await p.keyboard.press('Escape'); await sleep(1500)
  const s1 = await stroll(p, 1200, 420000)
  ok(s1.f?.id === 'drifthorn' && s1.n >= 10 && s1.span >= 3, `B. Drifthorn strolls the Green: ${s1.n} samples, ${s1.span.toFixed(1)} m covered, at (${s1.f?.x.toFixed(1)}, ${s1.f?.z.toFixed(1)})`)
  ok(s1.clear && s1.f?.bad === 0 && (s1.f?.frames ?? 0) > 50, `B. clear of every keep-out (node samples ${s1.clear}; page frames ${s1.f?.frames}, bad ${s1.f?.bad})`)
  ok(await inFormation(p) === 0, 'B. no Mana\'mal in the follow formation')
  await p.screenshot({ path: `${out}/b-green.png` }).catch(() => {})
  // C: reload
  await load(p)
  const s2 = await stroll(p, 600, 240000)
  ok(s2.f?.id === 'drifthorn' && s2.n >= 5 && s2.span >= 1 && s2.clear && s2.f?.bad === 0, `C. after reload: still the fav, strolling ${s2.span.toFixed(1)} m, clear ${s2.clear}, bad ${s2.f?.bad}`)
  await p.screenshot({ path: `${out}/c-reloaded.png` }).catch(() => {})
  await p.close()
}
// ── D: no Mana'mal
{
  const p = await page([]); await load(p)
  const ps = await M<unknown[]>(p, 'passives()'), h = await M<number>(p, 'roll("forestry", 200)')
  await sleep(4000); const f = await fav(p)
  ok(ps.length === 0 && h === 0 && (!f || (f.id === null && f.frames === 0)), `D. no Mana'mal: passives ${ps.length}, hits ${h}, Green ${JSON.stringify(f)}`)
  ok(await inFormation(p) === 0, 'D. no Mana\'mal in the follow formation')
  await p.close()
}
ok(errs.length === 0, `0 page errors (${errs.slice(0, 3).join(' | ')})`)
await br.close()
console.log(fails ? `M273 s2 check: ${fails} FAIL` : 'M273 s2 check: ALL PASS')
process.exit(fails ? 1 : 0)
