// ── BETA M244 PUBLIC (2026-11-28, sprites-M244-public): AWAKENED LINES GO PUBLIC (21 lines; Vulnara held; unmodelled closed) ──
// A NON-OWNER fresh keeper (no owner cookie, seeded save, ?spirits=3d) with three bloomed second forms, each with EVERY key met
// (Steep, the same stat gate as her first evolution via a seeded stat record, bond 255):
//  A. Croakarc (frog, Storm), Steep 8 Storm -> pure Ace = Arcvik. Her panel opens -> she awakens by herself (autoAwaken), the save
//     holds awakened=ace, and the garden draws arcvik-rigged.glb. (A walker, not the hovering Luminarc: E aim is reliable on her.)
//  B. Vulnara (fox, Mana), Steep 4 Mana + 3 Earth -> would be Vulnarok: HELD, she does NOT awaken, no vulnarok glb.
//  C. Lumebear (water-bear, Mana), Steep 8 Mana: unmodelled line, she does NOT awaken.
//  0 page errors. FAIL before = prod's AWAKEN_PUBLIC_LINES is empty (A does not awaken).
// M264 (play, 11-28): A's awakening is a MOMENT: the M254 evolution moment plays once for her (build > ... > done), her panel avatar
//  shows Croakarc while the shell builds and Arcvik after, then the caption AWAKEN_WORDS.awakened('Arcvik') shows. RELOAD: she is
//  still Arcvik (save + garden + panel) and the moment does NOT replay (plays 0). FAIL before = no moment (plays 0), no caption.
//   npx tsx scripts/m244-public-check.mts [--phone] [--url https://ather.games] [--out docs/looks/m244-public-2026-11-28]
//   --query evofx=0 = extra URL params (React #177 hunt: the pre-M264 instant swap; the M264 moment asserts then fail by design)
import puppeteer from 'puppeteer-core'
import { mkdirSync } from 'fs'
import { BLOOM_MS } from '../src/app/shimmer/open/ather/spirit-seeds'
import { seedOf } from '../src/app/shimmer/open/ather/seed-items'
import { formBar, type FormElement } from '../src/app/shimmer/spirits/second-form-gate'
import { recStatOf } from '../src/app/shimmer/open/ather/second-form-view'
import type { StatRec } from '../src/app/shimmer/open/ather/spirit-stats'
import type { Species } from '../src/app/shimmer/spirits/spirit'
import { aimAt } from './lib/aim.mts'
import { dismissStartCard } from './lib/start-card.mts'
import { capturePageErrors } from './lib/page-errors.mts'
import { AWAKEN_WORDS } from '../src/app/shimmer/open/ather/spirit-awaken'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const phone = process.argv.includes('--phone')
const url = flag('--url', 'https://ather.games'), out = flag('--out', 'docs/looks/m244-public-2026-11-28') + (phone ? '/390' : '/desk')
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
let notePE = (_: string) => {}
const ok = (c: boolean, m: string) => { notePE(`after: ${m.slice(0, 80)}`); console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails++ }
type Sub = { leg: string; sp: Species; el: FormElement; meals: FormElement[]; id: string; x: number; z: number }
const rep = (e: FormElement, n: number) => Array(n).fill(e) as FormElement[]
const SUBS: Sub[] = [
  { leg: 'A', sp: 'frog', el: 'storm', meals: rep('storm', 8), id: 'pub-a', x: -130, z: 102.5 },
  { leg: 'B', sp: 'fox', el: 'mana', meals: [...rep('mana', 4), ...rep('earth', 3)], id: 'pub-b', x: -124, z: 102.5 },
  { leg: 'C', sp: 'water-bear', el: 'mana', meals: rep('mana', 8), id: 'pub-c', x: -136, z: 102.5 },
]
/** the smallest growth count whose stat clears her own-element bar (the same gate as her first evolution) */
const statRec = (s: Sub): StatRec => {
  for (let grown = 0; grown < 400; grown++) { const rec: StatRec = { form: 'second', g: {}, plays: 0, grown }; if (formBar(s.sp, s.el, recStatOf(s.sp, rec)).met) return rec }
  throw new Error(`no growth clears ${s.sp} ${s.el}`)
}
const stats = Object.fromEntries(SUBS.map(s => [s.id, statRec(s)]))
const at = Date.now() - BLOOM_MS - 60000
const pots = Object.fromEntries(SUBS.map(s => [s.id, { seed: seedOf(s.sp), at, bloomed: true, element: s.el, meals: s.meals, bond: 255 }]))
const pieces = SUBS.map(s => ({ id: s.id, item: 'spirit_planter', x: s.x, z: s.z, q: 0, placedAt: 1 }))
const pages = SUBS.map(s => ({ species: s.sp, stage: 'seen', at: 1 }))
const KEEP = { x: -130, z: 106 }
const br = await puppeteer.launch({ protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
try {
  const p = await (await br.createBrowserContext()).newPage(); await p.setViewport(phone ? { width: 390, height: 844 } : { width: 1440, height: 900 })
  const errs: string[] = []; const pe = capturePageErrors(p, errs, phone ? '390' : 'desk'); notePE = pe.note
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument((seed: string) => {
    if (sessionStorage.getItem('m244p')) return; sessionStorage.setItem('m244p', '1')
    const d = JSON.parse(seed)
    localStorage.setItem('ather:shimmer:birthRune', 'star')
    localStorage.setItem('open.inv.v1', JSON.stringify({ v: 1, slots: Array(32).fill(null), gifts: ['bait1'] }))
    localStorage.setItem('open.works.v1', JSON.stringify({ v: 1, rooms: [], chests: [], pieces: d.pieces }))
    localStorage.setItem('ather.grimoire.v1', JSON.stringify({ v: 1, pages: d.pages, met: [], pots: d.pots }))
    localStorage.setItem('ather.spiritStats.v1', JSON.stringify(d.stats))
    localStorage.setItem('ather.spiritParty.v1', JSON.stringify(d.party))
  }, JSON.stringify({ pieces, pages, pots, stats, party: SUBS.map(s => s.id) }))
  const shot = async (n: string) => { pe.note(`shot ${n}`); try { await p.screenshot({ path: `${out}/${n}.png` }) } catch { /* slow frame */ } }
  await p.goto(`${url}/shimmer/open/ather?hour=14&spirits=3d${flag('--query', '') ? '&' + flag('--query', '') : ''}`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!(window as any).__ather?.state, { timeout: 240000 }); await sleep(2500)
  try { await dismissStartCard(p) } catch { /* best effort */ }
  const owner = await p.evaluate(() => fetch('/api/owner', { cache: 'no-store' }).then(r => r.json()).then(d => !!d.owner).catch(() => false))
  ok(!owner, '0 NOT the owner (a player)')
  await p.evaluate((x, z) => (window as any).__ather.tp(x, z, 0), KEEP.x, KEEP.z)
  for (let i = 0; i < 90; i++) { await sleep(500); if (await p.evaluate(() => !!(window as any).__spiritModel?.trots?.frog)) break }
  const urls = () => p.evaluate(() => Object.keys((window as any).__spiritModel?.urls ?? {})) as Promise<string[]>
  const saved = () => p.evaluate(() => JSON.parse(localStorage.getItem('ather.grimoire.v1') ?? 'null')?.pots ?? {}) as Promise<Record<string, { awakened?: string }>>
  const opts = () => p.evaluate(() => [...document.querySelectorAll('[data-talk-option]')].length)
  async function openPanel(sp: Species): Promise<boolean> {
    for (let k = 0; k < 16; k++) {
      await sleep(2000)
      const t = await p.evaluate(s => { const q = (window as any).__spiritModel?.trots?.[s]; return q ? { x: q.x, z: q.z, y: q.y, h: q.h } : null }, sp) as { x: number; z: number; y: number; h: number } | null
      if (!t) continue
      await p.evaluate((x, z) => (window as any).__ather.tp(x, z, 0), t.x, t.z + 2.5); await sleep(800)
      await aimAt(p, t.x, t.z, t.y - (await p.evaluate((x, z) => (window as any).__ather.ground(x, z), t.x, t.z) as number) + t.h * 0.5, 4)
      await p.keyboard.press('e'); await sleep(900)
      if (await opts()) {
        const picked = await p.evaluate(() => { const b = [...document.querySelectorAll('[data-talk-option]')].find(x => (x.textContent ?? '').replace('›', '').trim().startsWith('Open')) as HTMLButtonElement | undefined; b?.click(); return !!b })
        if (picked) {
          for (let i = 0; i < 20; i++) { await sleep(500); if (await p.evaluate(s => document.querySelector('[data-panel="spirit"] [data-spirit-sheet]')?.getAttribute('data-spirit-sheet') === s, sp)) return true }
          console.log(`  (${sp}: another spirit answered: ${await p.evaluate(() => document.querySelector('[data-spirit-sheet]')?.getAttribute('data-spirit-sheet'))}; retry)`)
        }
      }
      await p.keyboard.press('Escape'); await sleep(400)
    }
    return false
  }
  const u0 = await urls()
  ok(!u0.some(u => /arcvik|vulnarok/.test(u)), `0 nobody is awakened on load (${u0.join()})`)
  ok(!!(await p.evaluate(() => !!document.querySelector('[data-awaken-dev]'))) === false, '0 no owner dev block anywhere')
  for (const s of SUBS) {
    // M264: record her moment from before her panel opens: phase, her panel avatar's look, the caption lines (every 40 ms, 60 s cap)
    if (s.leg === 'A') await p.evaluate((id: string) => { const w = window as any; w.__m264rec = []; const t0 = performance.now()
      const iv = setInterval(() => { const m = w.__evolveMoment, av = document.querySelector('[data-panel="spirit"] [data-spirit-avatar]')
        w.__m264rec.push({ t: performance.now() - t0, ph: m?.phase?.[id] ?? null, av: av?.getAttribute('data-spirit-look') ?? null, cap: [...document.querySelectorAll('[data-say="caption"]')].map(e => e.textContent ?? '') })
        if (performance.now() - t0 > 60000) clearInterval(iv) }, 40) }, s.id)
    const opened = await openPanel(s.sp)
    ok(opened, `${s.leg} ${s.sp}: her panel opens`)
    await sleep(1500)
    await shot(`${s.leg}-${s.sp}-panel`)
    const aw = (await saved())[s.id]?.awakened
    if (s.leg === 'A') ok(aw === 'ace', `A Croakarc, keys met: she awakens by herself into Ace (save ${aw})`)
    if (s.leg === 'A') {
      await sleep(4500)   // the moment is 2.7 s, then the caption
      await shot('A-m264-after-moment')
      const rec = await p.evaluate(() => (window as any).__m264rec ?? []) as { t: number; ph: string | null; av: string | null; cap: string[] }[]
      const m = await p.evaluate((id: string) => { const q = (window as any).__evolveMoment; return { plays: q?.plays?.[id] ?? 0, frames: q?.frames?.[id] ?? 0, phase: q?.phase?.[id] ?? null } }, s.id)
      const phases = [...new Set(rec.map(r => r.ph).filter(Boolean))]
      ok(m.plays === 1 && m.frames > 0 && m.phase === 'done', `A M264: her awakening plays the evolution moment ONCE (plays ${m.plays}, ${m.frames} frames, phases ${phases.join(' > ')})`)
      const avB = rec.filter(r => r.ph === 'build' && r.av).map(r => r.av!), avA = rec.filter(r => r.ph === 'done' && r.av).map(r => r.av!)
      ok(avB.length > 0 && avB.every(x => !/arcvik/i.test(x)) && avA.length > 0 && avA.every(x => /arcvik/i.test(x)), `A M264: shell builds on her second form, she comes out Arcvik (avatar ${[...new Set(avB)].join('/')} -> ${[...new Set(avA)].join('/')})`)
      const want = AWAKEN_WORDS.awakened('Arcvik'), capAt = rec.find(r => r.cap.includes(want)), doneAt = rec.find(r => r.ph === 'done')
      ok(!!capAt && (!doneAt || capAt.t >= doneAt.t - 200), `A M264: then the caption "${want}" (at ${capAt?.t.toFixed(0)} ms; moment done at ${doneAt?.t.toFixed(0)} ms)`)
    }
    else ok(opened && !aw, `${s.leg} ${s.sp}: keys met but she does NOT awaken (save ${aw ?? 'none'})`)
    ok(!(await p.evaluate(() => !!document.querySelector('[data-awaken-dev]'))), `${s.leg} no owner dev block in a player's panel`)
    await p.keyboard.press('Escape'); await sleep(800)
  }
  let u1: string[] = []
  for (let i = 0; i < 60; i++) { await sleep(1000); u1 = await urls(); if (u1.some(u => u.includes('arcvik'))) break }
  ok(u1.some(u => u.includes('arcvik-rigged.glb')), `A the garden draws Arcvik for a player (${u1.join()})`)
  ok(!u1.some(u => /vulnarok|vulnamyr|vulnalys|vulnavex/.test(u)), 'B no Vulnara awakened model drawn')
  const t = await p.evaluate(() => { const q = (window as any).__spiritModel?.trots?.frog; return q ? { x: q.x, z: q.z } : null }) as { x: number; z: number } | null
  if (t) { await p.evaluate((x, z) => (window as any).__ather.tp(x, z, 0), t.x, t.z + 3.5); await sleep(1500); await aimAt(p, t.x, t.z, 1, 4); await sleep(1500) }
  await shot('A-arcvik-garden')
  // M264: RELOAD (the seed runs once per tab: sessionStorage): she stays awakened and the moment does not replay
  await p.reload({ waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!(window as any).__ather?.state, { timeout: 240000 }); await sleep(2500)
  try { await dismissStartCard(p) } catch { /* best effort */ }
  ok((await saved())['pub-a']?.awakened === 'ace', `R M264 after reload: her save still says ace`)
  await p.evaluate((x, z) => (window as any).__ather.tp(x, z, 0), KEEP.x, KEEP.z)
  let u2: string[] = []
  for (let i = 0; i < 90; i++) { await sleep(1000); u2 = await urls(); if (u2.some(u => u.includes('arcvik'))) break }
  ok(u2.some(u => u.includes('arcvik-rigged.glb')), `R M264 after reload: the garden draws Arcvik (${u2.filter(u => /arcvik|croakarc/.test(u)).join()})`)
  const reopened = await openPanel('frog')
  if (reopened) { await sleep(4000); await shot('R-arcvik-panel') }
  const look = await p.evaluate(() => document.querySelector('[data-panel="spirit"] [data-spirit-avatar]')?.getAttribute('data-spirit-look') ?? null)
  ok(reopened && /arcvik/i.test(look ?? ''), `R M264 after reload: her panel shows ${look}`)
  const m2 = await p.evaluate(() => { const q = (window as any).__evolveMoment; return q?.plays?.['pub-a'] ?? 0 })
  const cap2 = await p.evaluate(() => [...document.querySelectorAll('[data-say="caption"]')].map(e => e.textContent ?? ''))
  ok(m2 === 0 && !cap2.includes(AWAKEN_WORDS.awakened('Arcvik')), `R M264 after reload: no replay (moment plays ${m2}, caption ${cap2.length ? cap2.join('|') : 'none'})`)
  ok(errs.length === 0, `0 page errors ${errs.join(' | ')}`)
  pe.dump(`${out}/page-errors.json`)
} finally { await br.close() }
console.log(fails ? `${fails} FAIL` : 'ALL PASS')
process.exit(fails ? 1 : 0)
