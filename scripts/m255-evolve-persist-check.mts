// BETA M255: AN EVOLVED SPIRIT STAYS EVOLVED WHEREVER SHE IS DRAWN. Alex 11-28: "i evolved noctyx and at some point it reverted but
// still has the elements". Her save kept pot.element; the Wilds walkers and her panel avatar drew spiritModelFor(species) = her BASE.
// A TEST keeper: a fresh NON-owner profile (seeded, every non-GET stubbed, nothing saved anywhere), hour 14, 390x844 (or --desktop).
// She is a Lepara evolved to Water = Lepnix (a PUBLIC form, so a non-owner draws it), her bar 3 water meals, following the keeper.
//  A plot: her rig is Lepnix (h = formLook rabbit/water), lepnix glb 200.
//  B reload: the save still says element water + 3 meals; her rig is still Lepnix.
//  C the Wilds: she walks out with the keeper AS LEPNIX (before the fix: her base Lepara's h).
//  D home, E at her -> Open: the panel's avatar draws Lepnix (data-spirit-look), beside her bar.
//  --line noctyx [--el mana|storm|earth|water] (M255 follow-up, Alex 11-28 "Make them public"): the same legs for a Noctyx evolved to
//    one element (Noctara / Noctarc / Noctore / Noctix, public since then), so a NON-owner's Noctyx draws her form on the plot, in the
//    Wilds follow trio and on her panel avatar.
//  0 page errors.   npx tsx scripts/m255-evolve-persist-check.mts [--desktop] [--url ..] [--shots dir] [--line noctyx --el storm]
// The cloud round trip (collectDoc -> applyDoc -> parseBook) is the unit test's: spirit-keeper-look.test.ts (no test account on prod).
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync } from 'fs'
import { dismissStartCard } from './lib/start-card.mts'
import { aimAt } from './lib/aim.mts'
import { formLook, spiritModelFor } from '../src/app/shimmer/open/ather/spirit-models'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), shots = flag('--shots', ''), desk = true /* M305 desktop only (was process.argv.includes('--desktop')) */, tag = desk ? 'desktop' : '390'
if (shots) mkdirSync(shots, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms)); let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails++ }
const NOCT = flag('--line', 'lepara') === 'noctyx', SP = NOCT ? 'bat' : 'rabbit', EL = NOCT ? flag('--el', 'storm') : 'water'
const FORM = formLook(SP as any, EL as any)!, BASE = spiritModelFor(SP as any)!, FN = FORM.name, BN = BASE.name
ok((NOCT ? /^noct/.test(FN) : FN === 'lepnix') && Math.abs(FORM.h - BASE.h) > 0.05, `the instrument: ${FN} h ${FORM.h.toFixed(3)} vs ${BN} h ${BASE.h.toFixed(3)} tell apart`)
const TUT = { v: 1, live: false, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait', 'rinquest'], b2: 'accepted', baitDay: null }
const errs: string[] = [], got: string[] = []
const br = await puppeteer.launch({ protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const KEEP = { x: -130, z: 108 }
try {
  const p: Page = await (await br.createBrowserContext()).newPage()
  await p.setViewport(desk ? { width: 900, height: 600 } : { width: 1280, height: 800 })
  p.on('pageerror', e => errs.push(String(e).slice(0, 200))); p.on('response', r => { if (/open\/spirits\//.test(r.url())) got.push(`${r.url().split('/').pop()!.split('?')[0]} ${r.status()}`) })
  const pots = { p0: { seed: `mana_seed_${SP}`, at: Date.now() - 20 * 86400000, v: 2, tends: [], bloomed: true, element: EL, meals: [EL, EL, EL] } }
  const pieces = [{ id: 'p0', item: 'spirit_planter', x: -134, z: 100, q: 0, placedAt: 1 }]
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument((s: any) => {
    const f = window.fetch.bind(window); window.fetch = (u, i) => ((i?.method ?? 'GET').toUpperCase() !== 'GET') ? Promise.resolve(new Response('{}', { status: 200 })) : f(u, i); navigator.sendBeacon = () => true
    if (sessionStorage.getItem('m255')) return; sessionStorage.setItem('m255', '1')
    localStorage.setItem('ather:shimmer:birthRune', 'star'); localStorage.setItem('open.inv.v1', JSON.stringify({ v: 1, slots: Array(32).fill(null), gifts: ['bait1'] }))
    localStorage.setItem('open.works.v1', JSON.stringify({ v: 1, rooms: [], chests: [], pieces: s.pieces })); localStorage.setItem('open.tutorial.v1', JSON.stringify(s.tut))
    localStorage.setItem('ather.grimoire.v1', JSON.stringify({ v: 1, pages: [{ species: s.sp, stage: 'seen', at: 1 }], pots: s.pots, met: [] }))
    localStorage.setItem('ather.spiritFollow.v1', JSON.stringify(['p0'])); localStorage.setItem('ather.spiritParty.v1', JSON.stringify(['p0']))
  }, { pieces, pots, tut: TUT, sp: SP })
  const load = async () => {
    await p.goto(`${url}/shimmer/open/ather?spine=0&hour=14`, { waitUntil: 'load', timeout: 240000 })
    await p.waitForFunction(() => !!(window as any).__ather?.state && !!(window as any).__ather?.travel, { timeout: 240000 }); await sleep(3000)
    await dismissStartCard(p).catch(e => console.log('   (start card: ' + String(e).slice(0, 120) + ')'))
    await p.evaluate((x, z) => (window as any).__ather.tp(x, z, 0), KEEP.x, KEEP.z)
  }
  const rig = (near?: { x: number; z: number }) => p.waitForFunction((n: any) => { const r = (window as any).__spiritModel?.rigs?.get('p0')
    return r && (!n || Math.hypot(r.x - n.x, r.z - n.z) < 40) ? { h: r.h, x: r.x, z: r.z } : null }, { timeout: 120000 }, near ?? null).then(h => h.jsonValue() as Promise<{ h: number; x: number; z: number }>).catch(() => null)
  const isForm = (r: { h: number } | null) => !!r && Math.abs(r.h - FORM.h) < 1e-6
  const shot = async (n: string) => { if (shots) await p.screenshot({ path: `${shots}/${tag}-${n}.png` }).catch(() => {}) }
  await load()
  const owner = await p.evaluate(() => fetch('/api/owner', { cache: 'no-store' }).then(r => r.json()).then(d => !!d.owner).catch(() => null))
  ok(owner === false, `${tag}: a NON-owner test keeper (/api/owner says ${owner})`)
  // A
  const a = await rig(); await sleep(2000)
  ok(isForm(a), `A ${tag} plot: she draws ${FN} (rig h ${a?.h.toFixed(3)}; ${FN} ${FORM.h.toFixed(3)}, base ${BASE.h.toFixed(3)})`)
  ok(got.some(g => new RegExp(`^${FN}.*\\.glb 200$`).test(g)), `A ${tag}: her ${FN} glb 200 (${[...new Set(got)].filter(g => g.startsWith(FN.slice(0, 3))).join(', ')})`)
  await shot('a-plot')
  // B
  await load()
  const saved = await p.evaluate(() => JSON.parse(localStorage.getItem('ather.grimoire.v1') ?? '{}').pots?.p0)
  ok(saved?.element === EL && saved?.meals?.length === 3, `B ${tag} reload: her save still element ${saved?.element}, ${saved?.meals?.length} meals`)
  const b = await rig(); await sleep(1500)
  ok(isForm(b), `B ${tag} reload: she still draws ${FN} (rig h ${b?.h.toFixed(3)})`)
  // C
  // travel() answers "The Wilds are still loading." and does nothing until the Wilds world is built (right after a reload): retry, and say what it answered.
  let inWilds = false
  for (let k = 0; k < 8 && !inWilds; k++) {
    await p.evaluate(() => (window as any).__ather.travel({ kind: 'waymark', w: { id: 'greg', tile: 'first-wilds', x: -300, y: 0, z: 300, biome: 2, made: 0 } }))
    inWilds = await p.waitForFunction(() => (window as any).__ather.zone() === 'wilds', { timeout: 15000 }).then(() => true).catch(() => false)
    if (!inWilds) console.log(`   (try ${k + 1}: not landed; page says "${await p.evaluate(() => /Wilds are still loading|not bound|DARK|dark/i.exec(document.body.innerText)?.[0] ?? '-').catch(() => '?')}")`)
  }
  if (!inWilds) { console.log(`   (the Wilds trip did not land: zone ${await p.evaluate(() => (window as any).__ather.zone()).catch(e => String(e).slice(0, 80))}, state ${await p.evaluate(() => JSON.stringify((window as any).__ather.state()).slice(0, 300)).catch(() => '?')})`); await shot('c-wilds-stuck') }
  ok(inWilds, `C ${tag}: the trip to the Wilds landed`)
  await sleep(4000)
  const kp = await p.evaluate(() => { const s = (window as any).__ather.state(); return { x: s.px as number, z: s.pz as number } }).catch(() => ({ x: -300, z: 300 }))
  const c = await rig(kp); await sleep(1500)
  ok(!!c, `C ${tag} the Wilds: she walks with the keeper (rig at ${c?.x.toFixed(1)}, ${c?.z.toFixed(1)}; keeper ${Number(kp.x).toFixed(1)}, ${Number(kp.z).toFixed(1)})`)
  ok(isForm(c), `C ${tag} the Wilds: she is STILL ${FN} (rig h ${c?.h.toFixed(3)}; base would be ${BASE.h.toFixed(3)})`)
  await shot('c-wilds')
  const savedC = await p.evaluate(() => JSON.parse(localStorage.getItem('ather.grimoire.v1') ?? '{}').pots?.p0)
  ok(savedC?.element === EL && savedC?.meals?.length === 3, `C ${tag}: her save untouched by the trip (${savedC?.element}, ${savedC?.meals?.length} meals)`)
  // D
  await p.evaluate(() => (window as any).__ather.travel({ kind: 'home' }))
  await p.waitForFunction(() => (window as any).__ather.zone() !== 'wilds', { timeout: 120000 }); await sleep(2500)
  await p.evaluate((x, z) => (window as any).__ather.tp(x, z, 0), KEEP.x, KEEP.z)
  let look: string | null = null, accent = ''
  for (let k = 0; k < 10 && !look; k++) {
    await sleep(3000)
    const t = await p.evaluate(() => { const r = (window as any).__spiritModel?.rigs?.get('p0'); return r ? { x: r.x, z: r.z, y: r.y, h: r.h } : null }) as { x: number; z: number; y: number; h: number } | null
    if (!t) continue
    await aimAt(p, t.x, t.z, t.y - (await p.evaluate((x, z) => (window as any).__ather.ground(x, z), t.x, t.z) as number) + t.h * 0.5, 4)
    await p.keyboard.press('e'); await sleep(900)
    const picked = await p.evaluate(() => { const b = [...document.querySelectorAll('[data-talk-option]')].find(x => (x.textContent ?? '').replace('›', '').trim().startsWith('Open')) as HTMLButtonElement | undefined; b?.click(); return !!b })
    if (!picked) { await p.keyboard.press('Escape'); await sleep(400); continue }
    await sleep(2500)
    const v = await p.evaluate(() => { const a = document.querySelector('[data-panel="spirit"] [data-spirit-avatar]'); return a ? { look: a.getAttribute('data-spirit-look'), accent: a.getAttribute('data-spirit-accent') ?? '' } : null })
    if (v) { look = v.look; accent = v.accent }
    await shot('d-panel')
    await p.keyboard.press('Escape'); await sleep(600)
  }
  ok(look === FN, `D ${tag} her panel's avatar draws ${FN} (data-spirit-look ${look}, accent ${accent || '-'})`)
  ok(!errs.length, `${tag}: 0 page errors${errs.length ? ': ' + errs.join(' | ') : ''}`)
} finally { await br.close() }
console.log(fails ? `\nFAIL ${fails}` : '\nALL PASS')
process.exit(fails ? 1 : 0)
