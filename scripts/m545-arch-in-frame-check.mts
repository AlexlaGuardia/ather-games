// BETA M545 (m510-walk5 N1): Greg's T12 says "If you know the way, my garden's gate is right there." with the scene "Past him, an
// arch of stone and leaf. It hums." The keeper used to land 5 m in front of Greg FACING him, with the Glade's arch ~170 m off
// 92 deg to the left (off the 1280 frame, and past the night fog). Now the gate hop lands with the arch past his shoulder and its
// light fog-free. Desktop 1280x800, no owner key.
//   1. a fresh keeper on the spine is born -> the continent; SEED act 4, Hollis met (as m539-gate-hop-check)
//   2. through the Rune Hold gate (GATE_URL); T11 opens by itself; walk the talk to T12 line 2 (the 'right there' line)
//   3. AT that line: window.__gladeGate.view() (glade-gate.tsx: the arch light's NDC in the live camera + the first mesh on the
//      line to it) -> asserts in frame, in front, nothing nearer in the way; a shot. Night (hour=23, the walk's) by default.
//   npx tsx scripts/m545-arch-in-frame-check.mts [--url https://ather.games] [--hour 23] [--out docs/looks/m545-s1-2026-12-11]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
import { passBirthKit } from './lib/birth-kit.mts'
import { dismissStartCard } from './lib/start-card.mts'
import { installGameClock, waitFor } from './lib/game-time.mts'
import { ANSWERS } from '../src/app/shimmer/open/ather/greg-talk'
import { GO_ON } from '../src/app/shimmer/open/ather/spine-greg'
import { T11, T11_SCENE, WHERE_BOUND, WHERE_ANSWER, T12, T12_SCENE } from '../src/app/shimmer/open/shared/spine-gate-lines'
const GATE_URL = '/shimmer/open/ather?spinegate=1'   // = continent/spine-gate.tsx GATE_URL
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), hour = flag('--hour', '23'), out = flag('--out', 'docs/looks/m545-s1-2026-12-11')
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms)); let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails++ }
const ARGS = ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--window-size=1280,800']
type View = { x: number; y: number; z: number; dist: number; by: string | null } | null

const br = await puppeteer.launch({ executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ARGS, protocolTimeout: 600000 })
try {
  const p: Page = await (await br.createBrowserContext()).newPage()
  await p.setViewport({ width: 1280, height: 800 })
  const errs: string[] = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  const clk = await installGameClock(p)
  const poll = async (f: () => Promise<boolean>, ms: number) => { const t = Date.now(); while (Date.now() - t < ms) { if (await f().catch(() => false)) return true; await sleep(400) } return false }
  const A = (fn: string) => p.evaluate((f: string) => (window as any).__ather?.[f]?.(), fn)
  const bubble = () => p.evaluate(() => { const b = document.querySelector('[data-talk-bubble]'); if (!b) return null; const sc = b.querySelector('[data-talk-scene]')?.textContent ?? ''; return (b.firstElementChild?.textContent ?? '').slice(sc.length) }) as Promise<string | null>
  const scene = () => p.evaluate(() => document.querySelector('[data-talk-bubble] [data-talk-scene]')?.textContent ?? '') as Promise<string>
  const pick = async (label: string) => { const r = await p.evaluate((l: string) => { const b = [...document.querySelectorAll<HTMLButtonElement>('[data-talk-option]')].find(e => (e.textContent ?? '').replace(/^›/, '').trim() === l); b?.click(); return !!b }, label); await sleep(800); return r }
  const hear = async (want: string) => { await poll(async () => (await bubble()) === want, 15000); return (await bubble()) ?? '' }

  // 1 · born on the spine -> the continent, then SEED act 4 (Hollis met, not yet through the gate)
  await p.goto(`${url}/shimmer/open/ather?spine=1&hour=${hour}`, { waitUntil: 'load', timeout: 240000 })
  await dismissStartCard(p).catch(() => false)
  const tapText = (re: RegExp) => p.evaluate((src: string) => { const r = new RegExp(src); const el = [...document.querySelectorAll('button')].find(e => r.test((e as HTMLElement).innerText?.trim() ?? '')) as HTMLElement | undefined; el?.click(); return !!el }, re.source)
  if (await poll(() => p.evaluate(() => !!document.querySelector('[data-panel="birth"]')), 90000)) {
    await sleep(800); await tapText(/^BE BORN/)
    await poll(() => p.evaluate(() => !!document.querySelector('[data-creator-done]')), 45000); await sleep(800)
    await p.evaluate(() => (document.querySelector('[data-creator-done]') as HTMLElement | null)?.click()); await passBirthKit(p, 15000)
  }
  ok(await poll(async () => /\/shimmer\/open\/continent/.test(p.url()), 120000), `newborn on the spine is sent to the continent (${p.url()})`)
  const seeded = await p.evaluate(() => { let pre: string | null = null; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i)!; if (k.endsWith('open.spine.v1')) pre = k.slice(0, -'open.spine.v1'.length) }
    if (pre === null) return false
    localStorage.setItem(pre + 'open.spine.v1', JSON.stringify({ v: 1, act: 4, done: false, intro: true, runs: 1, best: 30, last: 30, verdict: null, arrived: true, noteRead: true, inspected: true, drove: true, galeHaven: true, hollis: true, gifted: false, told: false, piece: 0, glade: false }))
    return true })
  ok(seeded, 'seeded: the spine at act 4, Hollis met, the Glade not reached')

  // 2 · through the gate (the gate's E = window.location.href = GATE_URL), T11 by itself, then the talk to T12 line 2
  await p.goto(`${url}${GATE_URL}&hour=${hour}`, { waitUntil: 'load', timeout: 240000 })
  await dismissStartCard(p).catch(() => false)
  const up = await waitFor(clk, async () => (await A('zone')) === 'glade' && (await scene()) === T11_SCENE, { gameS: 90, capRealS: 600, pollMs: 400 })
  ok(up.ok, `the Glade: T11 opens on its own (${JSON.stringify(await scene())})`)
  await pick(GO_ON); ok((await hear(T11[0])) === T11[0], 'T11 line 1')
  await pick(ANSWERS.more); ok((await hear(T11[1])) === T11[1], 'T11 line 2')
  await pick(ANSWERS.more); ok((await hear(WHERE_BOUND)) === WHERE_BOUND, 'where bound?')
  await pick(WHERE_ANSWER); ok((await hear(T12[0])) === T12[0], 'T12 line 1')
  await pick(ANSWERS.more); ok((await hear(T12[1])) === T12[1] && (await scene()) === T12_SCENE, `T12 line 2, the 'right there' line + its arch scene`)

  // 3 · AT the 'right there' line: where is the arch in the camera?
  await sleep(1500)
  const views: View[] = []
  for (let i = 0; i < 3; i++) { views.push(await p.evaluate(() => (window as any).__gladeGate?.view?.() ?? null)); await sleep(700) }
  const v = views[views.length - 1]
  for (const w of views) console.log(`  arch view: ${w ? `ndc (${w.x.toFixed(2)}, ${w.y.toFixed(2)}, ${w.z.toFixed(3)}) dist ${w.dist.toFixed(1)} m, in the way: ${w.by}` : 'no probe'}`)
  console.log(`  keeper yaw ${(await A('yaw'))?.toFixed?.(3)}, still on the line: ${JSON.stringify(await bubble())}`)
  await p.screenshot({ path: `${out}/a-right-there-${hour}h.jpg`, type: 'jpeg', quality: 80 })
  ok(!!v, 'the Glade gate probe answers (window.__gladeGate.view)')
  ok(!!v && v.z < 1 && Math.abs(v.x) < 0.95 && Math.abs(v.y) < 0.95, `the arch is IN the 1280x800 frame at the 'right there' line (ndc ${v ? `${v.x.toFixed(2)}, ${v.y.toFixed(2)}, z ${v.z.toFixed(3)}` : '-'})`)
  ok(!!v && v.by === null, `nothing stands between the lens and the arch (${v?.by})`)
  ok(views.every(w => !!w && w.z < 1 && Math.abs(w.x) < 0.95), 'it stays in frame while the line is up (3 samples)')
  ok(errs.length === 0, `no page errors (${errs.slice(0, 2).join(' / ')})`)
} finally { await br.close() }
console.log(fails ? `${fails} FAIL` : 'ALL PASS'); process.exit(fails ? 1 : 0)
