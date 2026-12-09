// BETA M522 (Alex 12-09, walk 2 N1, ruled athernyx 2bb64f6): THE COURSER WAITS AT THE STATION, act 2 = the drive to the yard.
//   (A) a newborn with a passing run waits at Veyra's counter: E, click through her pass talk: Veyra hands the keys (lark 12-09c)
//   (B) act 2: keys worn, her own courser within 30 m of the Station door (no car by Kael's yard), the tracker 'Drive to the yard.'
//   (C) beside it: 'E · Get in', E = at the wheel; throttle: it drives off, straight down the yard's GPS trail (s2: nose to the yard)
//   (D) the drive leg: the car placed short of Kael's yard (the 1.37 km run stood in), driven in, out, walk into the yard:
//       the yard is reached (act 2 'arrived'), the box holds no second ring of keys, the courser parked where she left it
//   0 page errors. Non-owner (a newborn): runs on the EliteDesk.
//   npx tsx scripts/m522-courser-station-check.mts [--url https://ather.games] [--out docs/looks/m522-2026-12-09]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync, readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { dismissStartCard } from './lib/start-card.mts'
import { passBirthKit } from './lib/birth-kit.mts'
import { installGameClock, waitGameSeconds, waitFor } from './lib/game-time.mts'
import { makeRegion, type RegionMeta } from '../src/app/shimmer/open/region'
import { cleanEdits } from '../src/app/shimmer/open/ather/wilds-edits'
import { applyNyxLayer } from '../src/app/shimmer/world/nyx-builder'
import { fitBoreMouths } from '../src/app/shimmer/open/continent/passage-fit'
import { cutStationFor, toW, KEEPER_ST } from '../src/app/shimmer/open/continent/station-cut'
import { stationDoor, stationCourserSpot, pointAlong, AIM_ALONG } from '../src/app/shimmer/open/continent/station-courser'
import { planRoute, roadGraph } from '../src/app/shimmer/open/shared/gps-route'
import { shipyardSites, KAEL_SHIPYARD } from '../src/app/shimmer/open/business/shipyards'
import { plotToWorld, PLOT } from '../src/app/shimmer/open/business/shipyard-plots'
import { KEYS_HAND, ACT2_QUEST_DRIVE } from '../src/app/shimmer/open/shared/act2-courser-lines'
import { spineAt } from '../src/app/shimmer/open/shared/spine'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), out = flag('--out', 'docs/looks/m522-2026-12-09'); mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms)); let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails++ }
const errs: string[] = []
const meta = JSON.parse(readFileSync('public/open/continent.json', 'utf8')) as RegionMeta
const raw = gunzipSync(readFileSync('public/open/continent.bin.gz'))
const R = makeRegion(meta, new Int16Array(raw.buffer, raw.byteOffset, raw.byteLength / 2))
applyNyxLayer(R.meta as never, R.h, cleanEdits(await (await fetch(`${url}/shimmer/open/nyx-edits`, { cache: 'no-store' })).json()))
fitBoreMouths(R); const cut = cutStationFor(R)!
const F = cut.frame, door = stationDoor(F), [kx, kz] = toW(F, KEEPER_ST[0], KEEPER_ST[1])
const site = shipyardSites(R).find(q => q.key === KAEL_SHIPYARD)!
const gate = plotToWorld(site.plot.frame, 0, -PLOT / 2 - 12), yardIn = plotToWorld(site.plot.frame, 0, 0)
const d2 = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z)
// s2 (Alex 12-09 'face the yard'): the nose takes the yard's GPS trail (spine-courser.ts yardAim; the yard is behind the hall)
const at0 = stationCourserSpot(F), yardC = site.plot.frame
const trail = planRoute({ ground: (x, z) => R.groundAt(x, z), water: (x, z) => R.heightAt(x, z) < -0.15 && !R.deckAt(x, z), roads: roadGraph(R.meta.network) }, [at0.x, at0.z], [yardC.x, yardC.z])
const aim = pointAlong(trail.pts, AIM_ALONG)!, want = stationCourserSpot(F, aim)
const angOff = (a: number, b: number) => Math.abs(((a - b) * 180 / Math.PI + 540) % 360 - 180)
const br = await puppeteer.launch({ protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
try {
  const p: Page = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', e => errs.push(String(e).slice(0, 300)))
  const poll = async (f: () => Promise<boolean>, ms: number) => { const t = Date.now(); while (Date.now() - t < ms) { if (await f().catch(() => false)) return true; await sleep(600) } return false }
  await p.goto(`${url}/shimmer/open/ather?hour=13`, { waitUntil: 'load', timeout: 240000 })
  await dismissStartCard(p).catch(() => false)
  if (await poll(() => p.evaluate(() => !!document.querySelector('[data-panel="birth"]')), 90000)) {
    await p.evaluate(() => { const el = [...document.querySelectorAll('button,[role=button],div')].find(e => /^BE BORN/.test((e as HTMLElement).innerText?.trim() ?? '')) as HTMLElement | undefined; el?.click() })
    await poll(() => p.evaluate(() => !!document.querySelector('[data-creator-done]')), 45000)
    await (await p.$('[data-creator-done]'))?.click().then(() => passBirthKit(p))
  }
  ok(await poll(async () => /\/shimmer\/open\/continent/.test(p.url()), 120000), `a newborn is sent to the continent (${p.url()})`)
  await p.waitForFunction(() => !!(window as any).__drive && !!(window as any).__spine?.state(), { timeout: 240000 }).catch(() => {})
  // ── seat: a passing run, its verdict waiting at Veyra's desk (the course itself is m432's) ──
  const pass = { ...spineAt(1), intro: true, runs: 1, best: 40, last: 40, verdict: 'pass' }
  await p.evaluate((sp: string) => { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i)!; if (k.endsWith('open.spine.v1')) localStorage.setItem(k, sp) } }, JSON.stringify(pass))
  await p.goto(`${url}/shimmer/open/continent?hour=13`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!(window as any).__drive && !!(window as any).__spine?.state(), { timeout: 240000 }).catch(() => {})
  const clk = await installGameClock(p)
  await waitGameSeconds(clk, 2); await dismissStartCard(p).catch(() => false)
  const S = () => p.evaluate(() => (window as any).__spine.state())
  const car = () => p.evaluate(() => { const s = (window as any).__drive.state(), f = (window as any).__drive.foot(); return { x: s.x, z: s.z, yaw: s.yaw, mode: f.mode as string, px: f.px, pz: f.pz } })
  const shot = async (n: string) => { try { await p.screenshot({ path: `${out}/${n}` }) } catch { /* slow frame */ } }
  const text = () => p.evaluate(() => document.body.innerText.replace(/\s+/g, ' '))
  const tp = (x: number, z: number, yaw = 0) => p.evaluate((a: number, b: number, c: number) => (window as any).__drive.footTp(a, b, c), x, z, yaw)
  const worn = () => p.evaluate(() => { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i)!; if (k.endsWith('open.loadout.v1')) return JSON.parse(localStorage.getItem(k)!).keys ?? null } return null })
  ok((await S())?.act === 1 && (await S())?.verdict === 'pass', `seated: act 1, a pass waiting at the desk (${JSON.stringify(await S()).slice(0, 80)})`)
  { const c = await car(); ok(d2(c, door) > 300, `(A) before the pass: no courser at the Station (${d2(c, door).toFixed(0)} m off)`) }
  // ── (A) at the counter: E, click through the pass talk ──
  await tp(kx, kz, Math.atan2(F.fx, F.fz) + Math.PI); await waitGameSeconds(clk, 1.5)
  await p.keyboard.press('KeyE')
  const said: string[] = []
  ok((await waitFor(clk, () => p.evaluate(() => !!document.querySelector('[data-talk-bubble]')), { gameS: 6 })).ok, '(A) E at the counter: Veyra talks')
  await shot('a-pass-talk.png')
  for (let i = 0; i < 12; i++) {
    const t = await p.evaluate(() => { const b = document.querySelector('[data-talk-bubble]') as HTMLElement | null; const sc = document.querySelector('[data-talk-scene]') as HTMLElement | null; return b ? `${sc?.innerText ?? ''}|${b.innerText}`.replace(/\s+/g, ' ') : null })
    if (!t) break
    said.push(t); if (t.includes(KEYS_HAND.line)) await shot('a2-keys-hand.png')
    await p.evaluate(() => (document.querySelector('[data-talk-option]') as HTMLElement | null)?.click()); await waitGameSeconds(clk, 1)
  }
  console.log('talk:', JSON.stringify(said))
  ok(said.some(t => t.includes(KEYS_HAND.line) && t.includes(KEYS_HAND.scene!)), `(A) Veyra hands the keys: "${KEYS_HAND.line}" with its scene box`)
  // ── (B) act 2: worn keys, the courser outside the door ──
  ok((await waitFor(clk, async () => (await S())?.act === 2 && !!(await S())?.courser, { gameS: 6 })).ok, `(B) act 2, the courser hers (${JSON.stringify((await S())?.courser)})`)
  ok((await waitFor(clk, async () => (await worn()) === 'courser_keys', { gameS: 4 })).ok, `(B) the Courser keys worn (${await worn()})`)
  const at = await car()
  ok(d2(at, door) <= 30, `(B) the courser waits ${d2(at, door).toFixed(1)} m from the Station door (<= 30)`)
  ok(d2(at, gate) > 1000, `(B) no courser at Kael's yard (${(d2(at, gate) / 1000).toFixed(2)} km off)`)
  ok((await waitFor(clk, async () => (await text()).includes(ACT2_QUEST_DRIVE), { gameS: 6 })).ok, `(B) the tracker: "${ACT2_QUEST_DRIVE}"`)
  ok(angOff(at.yaw, want.yaw) < 3, `(B) s2: it faces the yard's trail (${angOff(at.yaw, want.yaw).toFixed(1)} deg off; ${angOff(want.yaw, at0.yaw).toFixed(1)} deg from 'straight out')`)
  await tp(door.x - F.fx * 1.5, door.z - F.fz * 1.5, Math.atan2(-F.fx, -F.fz) + Math.PI); await waitGameSeconds(clk, 1.5)
  await p.evaluate((x: number, z: number) => (window as any).__drive.look(Math.atan2(-(x - (window as any).__drive.foot().px), -(z - (window as any).__drive.foot().pz))), at.x, at.z)
  await waitGameSeconds(clk, 1); await shot('b-courser-outside-the-door.png')
  // ── (C) GET IN ──
  { const rx = Math.cos(at.yaw), rz = -Math.sin(at.yaw); await tp(at.x + rx * 1.8, at.z + rz * 1.8, at.yaw) }
  ok((await waitFor(clk, async () => /E · Get in/i.test(await text())   /* the prompt chip is CSS-uppercased: innerText reads 'E · GET IN' (m402-s3 uses /i too) */, { gameS: 4 })).ok, '(C) beside it: "E · Get in"')
  await shot('c-get-in.png')
  await p.keyboard.press('KeyE')
  ok((await waitFor(clk, async () => (await car()).mode === 'drive', { gameS: 4 })).ok, '(C) E: at the wheel')
  await p.evaluate(() => (window as any).__drive.input({ throttle: 1, steer: 0 })); await waitGameSeconds(clk, 3); await p.evaluate(() => (window as any).__drive.input(null))
  { const c = await car(); ok(d2(c, at) > 4, `(C) it drives off (${d2(c, at).toFixed(1)} m)`)
    const fx = -Math.sin(want.yaw), fz = -Math.cos(want.yaw), along = (c.x - at.x) * fx + (c.z - at.z) * fz, side = Math.abs((c.x - at.x) * -fz + (c.z - at.z) * fx)
    ok(along > 4 && side < Math.max(2, along * 0.25) && d2(c, aim) < d2(at, aim), `(C) s2: straight off down the yard's trail (${along.toFixed(1)} m along, ${side.toFixed(1)} m aside, ${d2(c, aim).toFixed(1)} m from its ${AIM_ALONG} m point)`) }
  await shot('c2-driving-off.png')
  // ── (D) the drive leg: placed 60 m short of Kael's gate (the run stood in), driven in, out, into the yard ──
  const sx = gate.x + (door.x - gate.x) / d2(gate, door) * 60, sz = gate.z + (door.z - gate.z) / d2(gate, door) * 60
  await p.evaluate((x: number, z: number, y: number) => (window as any).__drive.tp(x, z, y, 0), sx, sz, Math.atan2(-(gate.x - sx), -(gate.z - sz)))
  await p.evaluate(() => (window as any).__drive.input({ throttle: 1, steer: 0 })); await waitGameSeconds(clk, 3); await p.evaluate(() => (window as any).__drive.input({ throttle: 0, steer: 0, brake: 1 } as any)); await waitGameSeconds(clk, 2); await p.evaluate(() => (window as any).__drive.input(null))
  await shot('d-at-the-yard.png')
  await p.evaluate(() => (window as any).__drive.seat()); await waitGameSeconds(clk, 1.5)
  const parked = await car()
  ok(parked.mode === 'foot' && d2(parked, gate) < 80, `(D) out of the car by Kael's yard (${d2(parked, gate).toFixed(0)} m from the gate)`)
  ok((await waitFor(clk, async () => { const c = (await S())?.courser; return !!c && Math.hypot(c.x - parked.x, c.z - parked.z) < 1 }, { gameS: 3 })).ok, '(D) got out = parked there (the save)')
  await tp(yardIn.x, yardIn.z, 0)
  ok((await waitFor(clk, async () => (await S())?.arrived === true, { gameS: 8 })).ok, `(D) the yard is reached (act 2 arrived: ${(await S())?.arrived})`)
  await waitGameSeconds(clk, 2)
  const box = await p.evaluate(() => { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i)!; if (/mail/i.test(k)) { try { return JSON.stringify(JSON.parse(localStorage.getItem(k)!)) } catch { /* */ } } } return '' })
  ok(/spine:kael-rifle/.test(box) && !/spine:courser-keys/.test(box), `(D) the box: the rifle + the note, no second ring of keys (${box.slice(0, 160)})`)
  await shot('d2-in-the-yard.png')
  ok(errs.length === 0, `0 page errors (${errs.length}: ${errs.slice(0, 2).join(' | ')})`)
} finally { await br.close() }
console.log(fails ? `m522: ${fails} FAIL` : 'm522: ALL PASS'); process.exit(fails ? 1 : 0)
