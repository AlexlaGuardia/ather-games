// BETA M540 (Alex 12-10): the old first-load hints paragraph, folded into first-view MOMENT tips (the M517 tips system): a NEWBORN
// sees each hint once, at the moment it comes up, never at first load. This check (desktop 1280x800, no owner key, never the Wilds):
//   1. a fresh keeper on the spine is born -> the continent decides the newborn (open.hudTips.v1 newborn:true). The chip tips are
//      M517's (m517-hud-tips-check); this throwaway profile marks them seen so the moment tips are the only ones owed.
//   2. SEEDS the spine at act 5, Greg's ask answered (s1b: act 4 split=main points its marker at the Glade's gate, which then goes
//      STRAIGHT out ('E · the gate', no fold map), so the gate tip is rightly not owed there; from act 5 the gate IS the fold map)
//      -> the Ather page, in the Glade.
//   3. no moment tip at first load / under the Click-to-play card; set down away from Greg + the gate: still none.
//   4. set down at Greg -> the 'ground' tip (verbatim); 5. at the gate -> the 'gate' tip (verbatim); each once.
//   6. reload, at Greg + the gate again: no tip (saved per keeper).
// The Wilds (hollows + home), a tree (prune) and the bag are proven by the unit test (hud-tips.test.ts › momentsOf).
// Waits that gate an assert count GAME time (scripts/lib/game-time.mts).
//   npx tsx scripts/m540-moment-tips-check.mts [--url https://ather.games] [--out docs/looks/m540-s1-2026-12-10]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
import { passBirthKit } from './lib/birth-kit.mts'
import { dismissStartCard } from './lib/start-card.mts'
import { installGameClock, waitFor, waitGameSeconds } from './lib/game-time.mts'
import { HUD_TIPS, tipMs } from '../src/app/shimmer/open/shared/hud-tips'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), out = flag('--out', 'docs/looks/m540-s1-2026-12-10')
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms)); let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails++ }
const ARGS = ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--window-size=1280,800']
const CHIPS = ['clock', 'where', 'marks', 'deeds', 'gun']
// every change of the shown tip, from the first frame
const REC = `(() => { const w = window; w.__m540 = []
  const tick = () => { const el = document.querySelector('[data-hud="tip"]'), id = el ? el.getAttribute('data-tip-for') : null
    const last = w.__m540[w.__m540.length - 1]; if ((last ? last.id : null) !== id) w.__m540.push({ at: performance.now(), id, text: el ? el.textContent : null, moment: !!(el && el.hasAttribute('data-tip-moment')), card: !!document.querySelector('[data-click-play]') })
    requestAnimationFrame(tick) }
  requestAnimationFrame(tick); setInterval(tick, 250) })()`
type Rec = { at: number; id: string | null; text: string | null; moment: boolean; card: boolean }

const br = await puppeteer.launch({ executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ARGS, protocolTimeout: 600000 })
try {
  const p: Page = await (await br.createBrowserContext()).newPage()
  await p.setViewport({ width: 1280, height: 800 })
  const errs: string[] = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument(REC)
  const clk = await installGameClock(p)
  const ev = (s: string) => p.evaluate(s) as Promise<any>
  const poll = async (f: () => Promise<boolean>, ms: number) => { const t = Date.now(); while (Date.now() - t < ms) { if (await f().catch(() => false)) return true; await sleep(400) } return false }
  const recs = () => ev('window.__m540 || []') as Promise<Rec[]>
  const A = (fn: string, ...args: unknown[]) => p.evaluate((f: string, a: unknown[]) => (window as any).__ather?.[f]?.(...a), fn, args)
  const shot = async (n: string) => { try { await p.screenshot({ path: `${out}/${n}`, type: 'jpeg', quality: 80 }) } catch { /* slow frame */ } }

  // 1 · born on the spine -> the continent decides the newborn
  await p.goto(`${url}/shimmer/open/ather?spine=1&hour=13`, { waitUntil: 'load', timeout: 240000 })
  const tapText = (re: RegExp) => p.evaluate((src: string) => { const r = new RegExp(src); const el = [...document.querySelectorAll('button')].find(e => r.test((e as HTMLElement).innerText?.trim() ?? '')) as HTMLElement | undefined; el?.click(); return !!el }, re.source)
  if (await poll(() => p.evaluate(() => !!document.querySelector('[data-panel="birth"]')), 90000)) {
    await sleep(800); await tapText(/^BE BORN/)
    await poll(() => p.evaluate(() => !!document.querySelector('[data-creator-done]')), 45000); await sleep(800)
    await p.evaluate(() => (document.querySelector('[data-creator-done]') as HTMLElement | null)?.click()); await passBirthKit(p, 15000)
  }
  ok(await poll(async () => /\/shimmer\/open\/continent/.test(p.url()), 120000), `newborn on the spine is sent to the continent (${p.url()})`)
  ok(await poll(() => ev(`Object.keys(localStorage).some(k => k.endsWith('open.hudTips.v1') && /"newborn":true/.test(localStorage.getItem(k) || ''))`), 240000), 'decided a newborn at continent mount (open.hudTips.v1 newborn:true)')
  ok((await recs()).every(r => !r.id || !r.moment), 'no moment tip on the continent')
  // 2 · SEED (this throwaway profile only): the chip tips seen (M517's to prove), the spine at act 5 with Greg's ask answered (the
  // marker is on Brightstead's tower, no spot in the Glade, so the tutorial guide is off and the Glade's gate opens the fold map)
  const seeded = await p.evaluate((chips: string[]) => { let pre: string | null = null; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i)!; if (k.endsWith('open.spine.v1')) pre = k.slice(0, -'open.spine.v1'.length) }
    if (pre === null) return false
    localStorage.setItem(pre + 'open.hudTips.v1', JSON.stringify({ done: chips, newborn: true }))
    localStorage.setItem(pre + 'open.spine.v1', JSON.stringify({ v: 1, act: 5, done: false, intro: true, runs: 1, best: 30, last: 30, verdict: null, arrived: true, noteRead: true, inspected: true, drove: true, galeHaven: true, hollis: true, gifted: false, told: false, piece: 0, glade: true, split: 'tour', asked: true }))
    localStorage.setItem(pre + 'open.keeper.name.v1', 'Ash'); return true }, CHIPS)
  ok(seeded, 'seeded: chip tips seen, the spine at act 5, Greg asked (Glade gate = the fold map)')
  await p.goto(`${url}/shimmer/open/ather?spine=1&hour=13`, { waitUntil: 'load', timeout: 240000 })
  ok(await poll(async () => (await A('zone')) === 'glade', 240000), `the Ather page, in the Glade (zone ${await A('zone')})`)
  ok(await poll(() => p.evaluate(() => !!(window as any).__glade), 60000), 'the Glade is drawn')
  // 3 · first load: under the Click-to-play card and right after it, set down away from Greg + the gate: no moment tip
  const G = await p.evaluate(() => (window as any).__glade) as { greg: { x: number; z: number; yaw: number } }
  const gate = { x: -212, z: 212 }
  const away = { x: (G.greg.x + gate.x) / 2 + 12, z: (G.greg.z + gate.z) / 2 }
  await A('gladeAt', away.x, away.z, 0)
  await shot('a-first-load-card.jpg')
  const cardWatch = await waitGameSeconds(clk, 6, { minRealS: 8, capRealS: 300 })
  ok(cardWatch.ok && (await recs()).every(r => !r.id), `no tip at first load (${cardWatch.gameS.toFixed(0)} game s, card up: ${await ev('!!document.querySelector("[data-click-play]")')})`)
  await dismissStartCard(p).catch(() => false); await p.mouse.click(640, 400)
  await sleep(4000); console.log(`  (after the first click: ${p.url()}, zone ${await A('zone').catch(e => String(e).slice(0, 60))})`)
  await A('gladeAt', away.x, away.z, 0)
  const near0 = await A('near')
  const awayWatch = await waitGameSeconds(clk, 8, { minRealS: 10, capRealS: 300 })
  // lark 12-10d D7: the Ather page's Grey matter + Grimoire chips now carry first-view CHIP tips (they may show here); this leg's
  // meaning is unchanged: no MOMENT tip before a moment
  ok(awayWatch.ok && (await recs()).every(r => !r.id || !r.moment), `played, nothing in reach (near ${JSON.stringify(near0?.kind ?? null)}): no tip (${awayWatch.gameS.toFixed(0)} game s)`)
  // 4 · at Greg: the ground tip
  const faceAt = async (t: { x: number; z: number; yaw: number }, dist: number) => { const x = t.x + Math.sin(t.yaw) * dist, z = t.z + Math.cos(t.yaw) * dist
    await A('gladeAt', x, z, Math.atan2(-(t.x - x), -(t.z - z))) }
  // M546 N4 (Alex 12-11): the ground tip fires on DISTANCE (within 8 m of Greg), no aiming at him needed. This leg's meaning moved
  // from 'aimed at Greg 2 m off' to 'stood 6 m off Greg with my BACK to him' (so near is not Greg: the old trigger could not fire)
  const backTo = async (t: { x: number; z: number; yaw: number }, dist: number) => { const x = t.x + Math.sin(t.yaw) * dist, z = t.z + Math.cos(t.yaw) * dist
    await A('gladeAt', x, z, Math.atan2(-(t.x - x), -(t.z - z)) + Math.PI) }
  await backTo(G.greg, 6)
  const gIn = await waitFor(clk, async () => (await recs()).some(r => r.id === 'ground'), { gameS: 20, capRealS: 400, pollMs: 400 })
  const nearG = await A('near')
  const gRec = (await recs()).find(r => r.id === 'ground')
  ok(nearG?.kind !== 'greg', `M546 N4 6 m off Greg, back turned: not aimed at him (near ${JSON.stringify(nearG?.kind ?? null)})`)
  ok(gIn.ok && gRec?.text === HUD_TIPS.ground && !!gRec?.moment, `M546 N4 6 m off Gregory, not aimed: the ground tip, verbatim (${JSON.stringify(gRec?.text)})`)
  await shot('b-ground-tip-1280.jpg')
  // walk on to the gate (the ground tip runs its time even when Greg is out of reach), then the gate tip
  await A('gladeAt', gate.x + 2.4, gate.z - 0.4, Math.atan2(-(-2.4), -(0.4)))
  const tIn = await waitFor(clk, async () => (await recs()).some(r => r.id === 'gate'), { gameS: 40, capRealS: 600, pollMs: 400 })
  const nearT = await A('near'), prT = await p.evaluate(() => [...document.querySelectorAll('[data-hud="prompt"],[data-prompt]')].map(e => e.textContent).join(' | '))
  const tRec = (await recs()).find(r => r.id === 'gate')
  ok(tIn.ok && tRec?.text === HUD_TIPS.gate && !!tRec?.moment, `at the gate (near ${nearT?.kind}, prompt ${JSON.stringify(prT).slice(0, 80)}): the gate tip, verbatim (${JSON.stringify(tRec?.text)})`)
  await shot('c-gate-tip-1280.jpg')
  // one at a time, each once
  const shown = (await recs()).filter(r => r.id).map(r => r.id)
  { const rs = await recs(), t0 = rs[0]?.at ?? 0; console.log(`  (tip timeline: ${rs.map(r => `${((r.at - t0) / 1000).toFixed(1)}s ${r.id ?? '-'}${r.card ? '(card)' : ''}`).join(' > ')})`) }
  // a hold (the set-down teleport, a shot) HIDES the up tip and step() keeps its run, so one showing can record as X > - > X. One
  // showing = X's segments back to back (no other tip between) and their visible time under 1.5x its tipMs (a 2nd showing doubles it).
  const once = async (id: 'ground' | 'gate') => { const rs = await recs(), now = await p.evaluate(() => performance.now()); let seen = 0, vis = 0, runs = 0, last: string | null = null
    rs.forEach((r, i) => { if (r.id && r.id !== last) { last = r.id; if (r.id === id) runs++ } if (r.id === id) { seen++; vis += ((rs[i + 1]?.at ?? now) - r.at) } })
    return { ok: seen >= 1 && runs === 1 && vis < 1.5 * tipMs(id), vis: Math.round(vis), runs } }
  const og = await once('ground'), ot = await once('gate')
  ok(og.ok && ot.ok, `each tip once (${shown.join(',')}; ground ${og.runs} run ${og.vis} ms visible, gate ${ot.runs} run ${ot.vis} ms, cap 1.5x tipMs)`)
  ok(await ev('document.querySelectorAll(\'[data-hud="tip"]\').length <= 1'), 'one tip plate at most')
  // lark 12-10d D7 (signed): the two chip tips, word for word
  // BETA M551 (walk 6 N4): a moment tip owed now goes BEFORE the chip tips, so a chip tip the ground/gate tips jumped can come after
  // them: wait for both (game time) before the verbatim read (the read itself is unchanged)
  await waitFor(clk, async () => { const rs = await recs(); return rs.some(r => r.id === 'greyMatter') && rs.some(r => r.id === 'grimoire') }, { gameS: 30, capRealS: 500, pollMs: 400 })
  for (const id of ['greyMatter', 'grimoire'] as const) { const r = (await recs()).find(x => x.id === id); ok(r?.text === HUD_TIPS[id] && !r?.moment, `D7 ${id} chip tip, verbatim (${JSON.stringify(r?.text)})`) }
  await waitFor(clk, async () => !(await recs()).slice(-1)[0]?.id, { gameS: 20, capRealS: 400, pollMs: 400 })
  const saved = await ev(`(() => { const k = Object.keys(localStorage).find(k => k.endsWith('open.hudTips.v1')); return k ? JSON.parse(localStorage.getItem(k)) : null })()`)
  ok(!!saved?.done?.includes('ground') && !!saved?.done?.includes('gate'), `both saved as seen (${JSON.stringify(saved?.done)})`)
  // 6 · reload: at Greg + the gate again: nothing
  await p.reload({ waitUntil: 'load', timeout: 240000 })
  ok(await poll(async () => (await A('zone')) === 'glade', 240000), 'reloaded, in the Glade')
  await dismissStartCard(p).catch(() => false); await p.mouse.click(640, 400)
  const G2 = await p.evaluate(() => (window as any).__glade) as { greg: { x: number; z: number; yaw: number } } | null
  await faceAt(G2?.greg ?? G.greg, 2); await waitGameSeconds(clk, 8, { minRealS: 8, capRealS: 300 })
  await A('gladeAt', gate.x + 2.4, gate.z - 0.4, Math.atan2(2.4, -0.4)); await waitGameSeconds(clk, 8, { minRealS: 8, capRealS: 300 })
  ok((await recs()).every(r => !r.id), `after a reload, at Greg + the gate: no tip (${JSON.stringify((await recs()).filter(r => r.id))})`)
  ok(errs.length === 0, `no page errors (${errs.slice(0, 2).join(' | ')})`)
} finally { await br.close() }
console.log(fails ? `FAILS ${fails}` : 'ALL PASS')
process.exit(fails ? 1 : 0)
