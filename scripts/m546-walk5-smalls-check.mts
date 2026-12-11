// BETA M546 (walk-5 smalls, /root/cortex/watch/m510-walk5-2026-12-11.md). Desktop 1280x800, no owner key, never the Wilds:
//   a (N3) a fresh keeper's first Ather load (the plot, the birth gate up): no 'Moonwell Glade' line (nor 'Your plot'), from the
//     first frame through the birth to the hop onto the continent (before: 'Your plot' g0.9, 'Moonwell Glade' g3.8, under the rune).
//   d (N5) act 4, the Rune Hold gate: 5 m off it facing AWAY, no 'E · Step through the gate' (the gate is out of frame); 5 m off
//     facing it, the prompt; standing in it (2 m), the prompt whatever the facing.
//   b the Glade map/compass mark on Greg is titled 'Greg' (the signed nameplate, GREG_PLATE), never 'Gregory'.
//   npx tsx scripts/m546-walk5-smalls-check.mts [--url https://ather.games] [--out docs/looks/m546-s1-2026-12-11]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
import { passBirthKit } from './lib/birth-kit.mts'
import { dismissStartCard } from './lib/start-card.mts'
import { installGameClock, waitFor, waitGameSeconds } from './lib/game-time.mts'
import { GATE_PROMPT } from '../src/app/shimmer/open/shared/spine-gate-lines'
import { GREG_PLATE } from '../src/app/shimmer/open/ather/greg-map-cutscene'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), out = flag('--out', 'docs/looks/m546-s1-2026-12-11')
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms)); let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails++ }
const ARGS = ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--window-size=1280,800']
// every HUD message line ([data-say]) seen on the Ather page, from the first frame, with whether the birth gate was up
const REC = `(() => { if (!location.pathname.includes('/shimmer/open/ather')) return; const w = window; w.__m546 = []; const t0 = performance.now()
  const tick = () => { for (const e of document.querySelectorAll('[data-say]')) { const t = (e.textContent || '').trim(); if (t && !w.__m546.some(r => r.text === t)) w.__m546.push({ t: Math.round(performance.now() - t0), text: t, kind: e.getAttribute('data-say'), birth: !!document.querySelector('[data-panel^="birth"]') }) }
    requestAnimationFrame(tick) }
  requestAnimationFrame(tick); setInterval(tick, 200) })()`
type Rec = { t: number; text: string; kind: string; birth: boolean }

const br = await puppeteer.launch({ executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ARGS, protocolTimeout: 600000 })
try {
  const p: Page = await (await br.createBrowserContext()).newPage()
  await p.setViewport({ width: 1280, height: 800 })
  const errs: string[] = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument(REC)
  const clk = await installGameClock(p)
  const poll = async (f: () => Promise<boolean>, ms: number) => { const t = Date.now(); while (Date.now() - t < ms) { if (await f().catch(() => false)) return true; await sleep(400) } return false }
  const A = (fn: string, ...args: unknown[]) => p.evaluate((f: string, a: unknown[]) => (window as any).__ather?.[f]?.(...a), fn, args)
  const shot = async (n: string) => { try { await p.screenshot({ path: `${out}/${n}`, type: 'jpeg', quality: 80 }) } catch { /* slow frame */ } }
  const tapText = (re: RegExp) => p.evaluate((src: string) => { const r = new RegExp(src); const el = [...document.querySelectorAll('button')].find(e => r.test((e as HTMLElement).innerText?.trim() ?? '')) as HTMLElement | undefined; el?.click(); return !!el }, re.source)
  const says = () => p.evaluate(() => (window as any).__m546 || []) as Promise<Rec[]>

  // a · a fresh keeper's first load: the plot under the birth gate
  await p.goto(`${url}/shimmer/open/ather?spine=1&hour=13`, { waitUntil: 'load', timeout: 240000 })
  const gateUp = await poll(() => p.evaluate(() => !!document.querySelector('[data-panel="birth"]')), 90000)
  ok(gateUp, 'a fresh keeper: the birth gate is up on the first load')
  // the walk saw 'Moonwell Glade' 3 s after 'Your plot': hold well past that with the gate up
  const watch = await waitGameSeconds(clk, 8, { minRealS: 10, capRealS: 300 })
  await shot('a-first-load-birth.jpg')
  const pre = await says()
  console.log(`  lines under the gate: ${JSON.stringify(pre)}`)
  ok(watch.ok && !pre.some(r => /Moonwell Glade/i.test(r.text)), `no 'Moonwell Glade' line on the first load (${watch.gameS.toFixed(0)} game s, ${pre.length} lines)`)
  ok(!pre.some(r => /your plot/i.test(r.text)), `no 'Your plot' line under the birth gate either`)
  if (gateUp) {
    await sleep(800); await tapText(/^BE BORN/)
    await poll(() => p.evaluate(() => !!document.querySelector('[data-creator-done]')), 45000); await sleep(800)
    await p.evaluate(() => (document.querySelector('[data-creator-done]') as HTMLElement | null)?.click()); await passBirthKit(p, 15000)
  }
  let lastAther: Rec[] = []
  const toCont = await poll(async () => { if (/\/shimmer\/open\/ather/.test(p.url())) lastAther = await says().catch(() => lastAther); return /\/shimmer\/open\/continent/.test(p.url()) }, 120000)
  ok(toCont, `born: sent on to the continent (${p.url()})`)
  ok(!lastAther.some(r => /Moonwell Glade/i.test(r.text)), `no 'Moonwell Glade' line through the birth either (${JSON.stringify(lastAther.map(r => r.text))})`)

  // d · act 4: the Rune Hold gate's prompt only with the gate in frame
  await p.waitForFunction(() => !!(window as any).__spine?.state(), { timeout: 240000 }).catch(() => {})
  const pfx = await p.evaluate(() => { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i)!; if (k.endsWith('open.spine.v1')) return k.slice(0, -'open.spine.v1'.length) } return null })
  ok(pfx !== null, 'the throwaway keeper has a spine')
  const seed = (s: object) => p.evaluate((pre: string, v: string) => { localStorage.setItem(pre + 'open.spine.v1', v); localStorage.setItem(pre + 'open.keeper.name.v1', 'Ash') }, pfx ?? '', JSON.stringify(s))
  const base = { v: 1, done: false, intro: true, runs: 1, best: 30, last: 30, verdict: null, arrived: true, noteRead: true, inspected: true, drove: true, galeHaven: true, hollis: true, gifted: false, told: false, piece: 0 }
  await seed({ ...base, act: 4, glade: false, split: null })
  await p.goto(`${url}/shimmer/open/continent?at=rune-hold&hour=13`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!(window as any).__drive && !!(window as any).__spineGate, { timeout: 240000 }).catch(() => {})
  await dismissStartCard(p).catch(() => false)
  const gate = await p.evaluate(() => (window as any).__spineGate?.at()) as { x: number; z: number } | undefined
  ok(!!gate, `the gate stands on the square (${JSON.stringify(gate)})`)
  if (gate) {
    const face = await p.evaluate(() => (window as any).__spineGate.face()) as number
    const promptUp = () => p.evaluate((t: string) => (document.body.textContent ?? '').includes(t), `E · ${GATE_PROMPT}`)
    const near = () => p.evaluate(() => (window as any).__spineGate.near() === true)
    // yaw = atan2(keeper - gate) faces the gate (m402-s4's convention); + PI faces away
    const standAt = async (d: number, toward: boolean) => { const x = gate.x + Math.sin(face) * d, z = gate.z + Math.cos(face) * d
      const yaw = Math.atan2(x - gate.x, z - gate.z) + (toward ? 0 : Math.PI)
      // the idle camera (shared/idle-mode.ts) turns an untouched view and hands back its own look when input comes: bump it out of
      // idle first, then stand + face, twice (a restore landing between would undo the first)
      // (the edesk runs ~2 fps: the restore lands a frame AFTER the key, so let game time pass before standing), and keep it out
      // of idle with a key each poll (awake())
      await p.keyboard.press('ShiftLeft'); await waitGameSeconds(clk, 0.5, { minRealS: 1, capRealS: 30 })
      await p.evaluate((x: number, z: number, yaw: number) => (window as any).__drive.footTp(x, z, yaw, 0), x, z, yaw)
      await p.keyboard.press('ShiftLeft'); await waitGameSeconds(clk, 0.5, { minRealS: 1, capRealS: 30 }) }   // a frame for the new view to reach the gate's reach test
    const awake = async () => { await p.keyboard.press('ShiftLeft') }
    await standAt(5, false)
    let awayAny = false; const awayW = await waitFor(clk, async () => { await awake(); if (await near()) awayAny = true; return false }, { gameS: 3, capRealS: 120, pollMs: 300 })
    await shot('d-gate-5m-away.jpg')
    const nAway = await near(), pAway = await promptUp()
    console.log(`  away: ${JSON.stringify(await p.evaluate(() => (window as any).__spineGate.seen?.()))}`)
    ok(awayW.gameS >= 3 && !awayAny && !nAway && !pAway, `5 m off the gate facing AWAY (out of frame): no prompt (near ${nAway}, prompt ${pAway}, in reach at any poll ${awayAny}, ${awayW.gameS.toFixed(1)} game s)`)
    await standAt(5, true)
    const seenOk = await waitFor(clk, async () => { await awake(); return (await near()) && (await promptUp()) }, { gameS: 10, capRealS: 120, pollMs: 300 })
    await shot('d-gate-5m-facing.jpg')
    console.log(`  facing: ${JSON.stringify(await p.evaluate(() => (window as any).__spineGate.seen?.()))}`)
    ok(seenOk.ok, `5 m off the gate facing it (in frame): "E · ${GATE_PROMPT}"`)
    await standAt(2, false)
    const inOk = await waitFor(clk, async () => (await near()) && (await promptUp()), { gameS: 10, capRealS: 120, pollMs: 300 })
    ok(inOk.ok, 'standing IN the gate (2 m), facing out: the prompt still shows')
  }

  // b · the Glade's map mark on Greg: the signed nameplate
  await seed({ ...base, act: 5, glade: true, split: 'tour', asked: true })
  // First Steps (M146) hides every compass/map mark but its step's: this throwaway keeper has done them, so the Glade's own marks show
  const fsDone = await p.evaluate(() => { let n = 0; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i)!; if (k.endsWith('open.tutorial.v1')) { try { const t = JSON.parse(localStorage.getItem(k) || 'null'); if (t) { t.fs = 'done'; localStorage.setItem(k, JSON.stringify(t)); n++ } } catch { /* skip */ } } } return n })
  console.log(`  First Steps marked done in ${fsDone} tutorial save(s)`)
  await p.goto(`${url}/shimmer/open/ather?spine=1&hour=13`, { waitUntil: 'load', timeout: 240000 })
  ok(await poll(async () => (await A('zone')) === 'glade', 240000), `the Ather page, in the Glade (zone ${await A('zone')})`)
  const marksOk = await poll(async () => ((await A('marks')) as { title: string }[] | undefined)?.some(m => m.title === GREG_PLATE) ?? false, 60000)
  const marks = ((await A('marks')) ?? []) as { title: string }[]
  console.log(`  guide: ${JSON.stringify(await p.evaluate(() => (window as any).__tutBeat?.()))}`)
  ok(marksOk && GREG_PLATE === 'Greg' && !marks.some(m => /gregory/i.test(m.title)), `the Glade's mark on Greg reads '${GREG_PLATE}' (${JSON.stringify(marks.map(m => m.title))})`)
  const glade = await says()
  ok(glade.some(r => /Moonwell Glade/i.test(r.text)), `a born keeper arriving in the Glade still gets its 'Moonwell Glade' line (${JSON.stringify(glade.map(r => r.text))})`)
  await dismissStartCard(p).catch(() => false); await p.keyboard.press('KeyM'); await sleep(2500); await shot('b-glade-map.jpg'); await p.keyboard.press('KeyM')
  console.log(`  page errors: ${errs.length} ${errs.slice(0, 3).join(' | ')}`)
} finally { await br.close() }
console.log(fails ? `${fails} FAIL` : 'ALL PASS')
process.exit(fails ? 1 : 0)
