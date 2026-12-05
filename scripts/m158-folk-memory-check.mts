// m158-folk-memory-check (BETA M158 s1, world lane): settlement Moglins remember the keeper who visits and say their name.
// A fresh profile signed in as a TEST account (the client's /api/auth/session answer is faked at the network layer, as
// keeper-edit-check does: no server, cookie or real account is touched; the cloud lease 401s so nothing is pushed).
//   1. born, the keeper named 'Wren' (the M66 s3 name key), into the Wilds, E at a settlement: visit 1, the hello = the dream alone
//   2. RELOAD, same settlement, E: visit 2 (the garden key survived), the hello opens with the remembered greeting naming Wren
//   3. the name changed to a refused one, RELOAD, E: visit 3, the greeting says 'Keeper'
// WILDS: run on the EliteDesk (tools/edesk-check.sh), never in the box browser.
//   npx tsx scripts/m158-folk-memory-check.mts [--url https://ather.games]
import puppeteer from 'puppeteer-core'
import { mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { folkOf } from '../src/app/shimmer/open/ather/settlement-folk'
import { nearestSpot } from '../src/app/shimmer/open/ather/folk-spots'
import { builtFolkSpots } from '../src/app/shimmer/open/ather/settlement-lots'
import { REMEMBER } from '../src/app/shimmer/open/ather/folk-memory-lines'
import { fillKeeper } from '../src/app/shimmer/open/ather/folk-memory'
import { GREETS, moglinLine } from '../src/app/shimmer/open/ather/moglin-name-lines'
import type { Network } from '../src/app/shimmer/open/ather/network'
import { wildsAt } from './lib/wilds-tp.mts'

const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const URL_ = flag('--url', 'https://ather.games')
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: boolean, m: string) => { console.log(c ? '  ok  ' : '  FAIL', m); if (!c) fails++ }
const poll = async (fn: () => Promise<boolean>, ms = 60000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await fn().catch(() => false)) return true; await sleep(500) } return false }
const net = JSON.parse(readFileSync('public/open/ather2/network-s1.json', 'utf8')) as Network   // M396 s2: v2 IS the Wilds (v1 = ?wilds1=1 only)
const st = net.settlements.find(s => folkOf(s, net.season).some(f => f.dream))!
const folk = folkOf(st, net.season)
const again = (name: string) => (REMEMBER.again as readonly string[]).map(l => fillKeeper(l, name))
console.log(`M158 folk memory  url=${URL_}  settlement ${st.name} (${st.id})\n`)

const profile = mkdtempSync(join(tmpdir(), 'm158-'))
const b = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', userDataDir: profile,
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const p = await b.newPage(); await p.setViewport({ width: 1280, height: 800 })
const errs: string[] = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
await p.setRequestInterception(true)
p.on('request', r => r.url().includes('/api/auth/session')
  ? r.respond({ status: 200, contentType: 'application/json', body: JSON.stringify({ session: { user_id: 'm158-folk-memory-test', username: 'm158test', character_id: null, avatar: null } }) })
  : r.continue())
const tapText = async (re: RegExp) => {
  const box = await p.evaluate((src: string) => {
    const rx = new RegExp(src, 'i'); let best: DOMRect | null = null, area = Infinity
    for (const e of document.querySelectorAll<HTMLElement>('button, a, [role="button"], div, span')) {
      const t = (e.innerText ?? '').trim(); if (!t || !rx.test(t) || t.length > 40) continue
      const r = e.getBoundingClientRect(); if (r.width < 4 || r.height < 4) continue
      if (r.width * r.height < area) { area = r.width * r.height; best = r }
    }
    return best && { x: best.x + best.width / 2, y: best.y + best.height / 2 }
  }, re.source)
  if (!box) return false
  await p.mouse.click(box.x, box.y); return true
}
const gateUp = () => p.evaluate(() => !!document.querySelector('[data-panel="birth"]'))
const ready = async () => {
  await p.waitForFunction(() => !!(window as any).__ather?.travel, { timeout: 240000 })
  await sleep(6000)   // the owner resolves a few frames late
  if (!(await gateUp())) { await tapText(/^Tap to start$/); await sleep(800) }
}
const roster = () => p.evaluate(() => {
  for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i)!; const m = /^u:(.+):ather:roster\.v1$/.exec(k); if (m) return { owner: m[1], r: JSON.parse(localStorage.getItem(k)!) } }
  return null
})
const bubble = () => p.evaluate(() => document.querySelector('[data-talk-bubble]')?.firstElementChild?.textContent ?? '')
/** into the Wilds at the settlement, 2 m off its nearest Moglin facing it, E: returns the hello + the visit as the hook saw it */
const talk = async (leg: string) => {
  await wildsAt(p, st.x, st.z)
  await sleep(6000)
  const s0 = nearestSpot(builtFolkSpots(st, folk, net.season), st.x, st.z)!, L = Math.hypot(st.x - s0.x, st.z - s0.z), ux = L > 0.1 ? (st.x - s0.x) / L : 0, uz = L > 0.1 ? (st.z - s0.z) / L : 1
  await p.evaluate((x, z, y) => { const g = (window as any).__ather; g.tp(x, z, y); g.look(y, -Math.atan2(1.1, 2)) }, s0.x + ux * 2, s0.z + uz * 2, Math.atan2(ux, uz)); await sleep(1500)
  { const t0 = Date.now(); for (; Date.now() - t0 < 20000; await sleep(250)) if (((await p.evaluate(() => (window as any).__stage?.pending?.() ?? 0)) as number) === 0) break }
  await poll(() => p.evaluate(() => document.body.innerText.includes('talk to the folk')), 15000)
  await p.keyboard.press('KeyE'); await p.mouse.move(5, 5)
  const up = await poll(async () => !!(await p.$('[data-talk-choices]')) && !!(await bubble()), 30000)
  const on = await p.evaluate(() => (window as any).__folkTalk?.on ?? null) as string | null
  const f = folk.find(x => x.id === on)
  const mem = await p.evaluate(() => (window as any).__folkMemory ?? null) as { sid: string; n: number; name: string } | null
  const line = await bubble()
  console.log(`  [${leg}] on ${f?.name} · memory ${JSON.stringify(mem)} · "${line}"`)
  ok(up && !!f, `${leg}: E opens a talk with a Moglin of ${st.name}`)
  return { line, mem, f }
}

await p.goto(`${URL_}/shimmer/open/ather?hour=13`, { waitUntil: 'load', timeout: 240000 }); await ready()
ok(await poll(gateUp, 30000), 'the birth gate shows')
ok(await tapText(/^BE BORN/), 'tapped BE BORN')
ok(await poll(async () => !(await gateUp()), 30000), 'born')
await sleep(2500); await tapText(/^Tap to start$/); await sleep(1000)
const r0 = await roster()
ok(!!r0 && r0.r.keepers.length === 1, `a roster with one keeper (${r0?.r?.active})`)
const owner = r0!.owner
await p.evaluate((o: string) => localStorage.setItem(`u:${o}:open.keeper.name.v1`, 'Wren'), owner)

// 1. first visit: nobody remembers you yet
const v1 = await talk('visit 1')
ok(v1.mem?.sid === st.id && v1.mem?.n === 1 && v1.mem?.name === 'Wren', `visit 1 counted for Wren (${JSON.stringify(v1.mem)})`)
// M436 (12-05) moved this assert: a first visit now opens with a signed NAMED greeting (greet1/greet2/sit), never M158's remembered one
ok(!!v1.f && GREETS.some(k => v1.line === `${moglinLine(k, 'Wren')} ${v1.f!.dream}`) && !again('Wren').some(g => v1.line.startsWith(g)), `visit 1: a named greeting + the dream, no remembered greeting ("${v1.line}")`)
const stored = await p.evaluate((o: string) => localStorage.getItem(`u:${o}:open.folkMemory.v1`), owner)
ok(!!stored && stored.includes(st.id) && stored.includes(r0!.r.active) && !stored.includes('Wren'), `the garden key holds the visit by keeper id, no name (${stored})`)

// 2. reload, come back: the Moglin says Wren's name
await p.reload({ waitUntil: 'load', timeout: 240000 }); await ready()
const v2 = await talk('visit 2')
ok(v2.mem?.n === 2, `after a reload: visit 2 (${v2.mem?.n})`)
ok(!!v2.f && again('Wren').some(g => v2.line === `${g} ${v2.f!.dream}`), `visit 2: the remembered greeting names Wren, then the dream ("${v2.line}")`)

// 3. a refused name: heard as 'Keeper'
await p.evaluate((o: string) => localStorage.setItem(`u:${o}:open.keeper.name.v1`, 'Dick Wren'), owner)
await p.reload({ waitUntil: 'load', timeout: 240000 }); await ready()
const v3 = await talk('visit 3')
ok(v3.mem?.n === 3 && v3.mem?.name === 'Keeper', `visit 3, a refused name is spoken as Keeper (${JSON.stringify(v3.mem)})`)
ok(!!v3.f && again('Keeper').some(g => v3.line === `${g} ${v3.f!.dream}`) && !v3.line.includes('Dick'), `visit 3: greeting says Keeper ("${v3.line}")`)

ok(errs.length === 0, `0 page errors${errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''}`)
await b.close()
console.log(`\n${fails ? 'FAIL' : 'PASS'} (${fails} failed)`)
process.exit(fails ? 1 : 0)
