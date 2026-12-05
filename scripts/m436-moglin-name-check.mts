// m436-moglin-name-check (BETA M436, world lane): settlement Moglins say the keeper's CHOSEN name (lark 12-04d A5, signed).
// A fresh profile signed in as a TEST account (the client's /api/auth/session answer is faked at the network layer, as
// m158-folk-memory-check does: no server, cookie or real account is touched; the cloud lease 401s so nothing is pushed).
//   1. born, keeper named 'Wren', E at the Digger's settlement (first visit): the hello = greet1/greet2/sit naming Wren + the dream
//   2. Goodbye: the leave line names Wren       3. E again (reopen): the return line
//   4. 'Who else lives here?' to the Digger, planks in the bag, the trade: the thanks line names Wren
//   5. the name removed, RELOAD, E: (M158's return-visit greeting takes rep 0) Goodbye -> leave says 'Keeper', reopen -> return 'Keeper'
// WILDS: run on the EliteDesk (tools/edesk-check.sh), never in the box browser.
//   npx tsx scripts/m436-moglin-name-check.mts [--url https://ather.games]
import puppeteer from 'puppeteer-core'
import { mkdtempSync, mkdirSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { folkOf } from '../src/app/shimmer/open/ather/settlement-folk'
import { nearestSpot } from '../src/app/shimmer/open/ather/folk-spots'
import { builtFolkSpots } from '../src/app/shimmer/open/ather/settlement-lots'
import { REMEMBER } from '../src/app/shimmer/open/ather/folk-memory-lines'
import { MOGLIN_NAME, GREETS, moglinLine } from '../src/app/shimmer/open/ather/moglin-name-lines'
import { DIGGER_SURE } from '../src/app/shimmer/open/ather/settlement-folk'
import { DIGGER_LABEL, DIGGER_TRADE } from '../src/app/shimmer/open/ather/digger-trade'
import { ASK } from '../src/app/shimmer/open/ather/folk-talk'
import { INV_KEY } from '../src/app/shimmer/open/shared/inventory'
import { fillKeeper } from '../src/app/shimmer/open/ather/folk-memory'
import { stallSpot } from '../src/app/shimmer/open/ather/burrfolk'
import type { Network } from '../src/app/shimmer/open/ather/network'
import { wildsAt } from './lib/wilds-tp.mts'

const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const URL_ = flag('--url', 'https://ather.games')
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const OUT = flag('--out', 'docs/looks/m436-2026-12-05'); mkdirSync(OUT, { recursive: true })
const ok = (c: boolean, m: string) => { console.log(c ? '  ok  ' : '  FAIL', m); if (!c) fails++ }
const poll = async (fn: () => Promise<boolean>, ms = 60000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await fn().catch(() => false)) return true; await sleep(500) } return false }
const net = JSON.parse(readFileSync('public/open/ather2/network-s1.json', 'utf8')) as Network   // M396 s2: v2 IS the Wilds (v1 = ?wilds1=1 only)
const st = net.settlements.find(s => s.id === DIGGER_SURE[0])!
const folk = folkOf(st, net.season)
const again = (name: string) => (REMEMBER.again as readonly string[]).map(l => fillKeeper(l, name))
console.log(`M436 Moglin names  url=${URL_}  settlement ${st.name} (${st.id})\n`)

const profile = mkdtempSync(join(tmpdir(), 'm436-'))
const b = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', userDataDir: profile,
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const p = await b.newPage(); await p.setViewport({ width: 1280, height: 800 })
const errs: string[] = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
await p.setRequestInterception(true)
p.on('request', r => r.url().includes('/api/auth/session')
  ? r.respond({ status: 200, contentType: 'application/json', body: JSON.stringify({ session: { user_id: 'm436-moglin-name-test', username: 'm436test', character_id: null, avatar: null } }) })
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
const talk = async (leg: string, at?: string) => {   // at: aim at this Moglin's spot (else the one nearest the centre)
  await wildsAt(p, st.x, st.z, { tol: 6 })   // a staging point only (the tp below stands her by the Moglin); after a reload she can slide ~3 m off the plaza centre
  await sleep(6000)
  await p.evaluate((x, z) => (window as any).__ather.tp(x, z), st.x, st.z); await sleep(4000)
  await p.mouse.click(200, 420); await sleep(800)   // as m108's Digger leg: focus the canvas before E
  const spots = builtFolkSpots(st, folk, net.season), s0 = (at && spots.find(q => q.id === at)) || nearestSpot(spots, st.x, st.z)!, L = Math.hypot(st.x - s0.x, st.z - s0.z), ux = L > 0.1 ? (st.x - s0.x) / L : 0, uz = L > 0.1 ? (st.z - s0.z) / L : 1
  await p.evaluate((x, z, y) => { const g = (window as any).__ather; g.tp(x, z, y); g.look(y, -Math.atan2(1.1, 2)) }, s0.x + ux * 2, s0.z + uz * 2, Math.atan2(ux, uz)); await sleep(1500)
  { const t0 = Date.now(); for (; Date.now() - t0 < 20000; await sleep(250)) if (((await p.evaluate(() => (window as any).__stage?.pending?.() ?? 0)) as number) === 0) break }
  // the game's folk stand where IT drew them: a lot Moglin moves to its trade blueprint's door once that blueprint loads (async,
  // settlement-lots setTradeBlueprint), which Node's builtFolkSpots (the blockout door) cannot know. Re-aim at the drawn spot.
  { const t0 = Date.now(); let d: { x: number; z: number } | null = null
    for (; Date.now() - t0 < 15000 && !d; await sleep(500)) d = await p.evaluate((sid: string, id: string) => (((window as any).__folk?.drawn?.()?.[sid] ?? []) as { id: string; x: number; z: number }[]).find(q => q.id === id) ?? null, st.id, s0.id)
    if (d && Math.hypot(d.x - s0.x, d.z - s0.z) > 0.5) {
      console.log(`  [${leg}] ${s0.id} drawn at (${d.x.toFixed(1)}, ${d.z.toFixed(1)}), ${Math.hypot(d.x - s0.x, d.z - s0.z).toFixed(1)} m off the blockout door: re-aimed`)
      const L2 = Math.hypot(st.x - d.x, st.z - d.z), vx = L2 > 0.1 ? (st.x - d.x) / L2 : 0, vz = L2 > 0.1 ? (st.z - d.z) / L2 : 1
      await p.evaluate((x, z, y) => { const g = (window as any).__ather; g.tp(x, z, y); g.look(y, -Math.atan2(1.1, 2)) }, d.x + vx * 2, d.z + vz * 2, Math.atan2(vx, vz)); await sleep(1500)
    } else if (!d) console.log(`  [${leg}] ${s0.id} not in __folk.drawn after 15 s: aiming at the computed spot`)
  }
  const hint = await poll(() => p.evaluate(() => document.body.innerText.includes('talk to the folk')), 15000)
  if (!hint) console.log(`  [${leg}] no 'talk to the folk' hint · ${JSON.stringify(await p.evaluate((id: string) => { const a = (window as any).__ather, f = (window as any).__folk
    return { zone: a?.zone?.(), near: a?.near?.() ?? null, ground: a?.wmGround?.(), keeper: f?.keeper?.(), drawn: f?.drawn?.()?.[id] ?? null, drawnIds: Object.keys(f?.drawn?.() ?? {}), stance: a?.stance?.(), aim: a?.aim?.(), panel: a?.panel?.(), vis: document.visibilityState,
      prompt: [...document.querySelectorAll<HTMLElement>('div,span')].map(e => e.innerText ?? '').find(t => /^E · /.test(t) && t.length < 80) ?? null } }, st.id))} · aimed at ${JSON.stringify(s0)}`)
  await p.keyboard.press('KeyE'); await p.mouse.move(5, 5)
  const up = await poll(async () => !!(await p.$('[data-talk-choices]')) && !!(await bubble()), 30000)
  const on = await p.evaluate(() => (window as any).__folkTalk?.on ?? null) as string | null
  const f = folk.find(x => x.id === on)
  const mem = await p.evaluate(() => (window as any).__folkMemory ?? null) as { sid: string; n: number; name: string } | null
  const line = await bubble()
  console.log(`  [${leg}] on ${f?.name} · memory ${JSON.stringify(mem)} · "${line}"`)
  if (!f) console.log(`  [${leg}] DIAG aimed ${JSON.stringify(s0)} · stall(node) ${JSON.stringify(stallSpot(st))} · ${JSON.stringify(await p.evaluate((id: string) => { const f = (window as any).__folk, a = (window as any).__ather; return { keeper: f?.keeper?.(), drawn: f?.drawn?.()?.[id] ?? null, stalls: f?.stalls?.(), zone: a?.zone?.(), near: a?.near?.() ?? null, village: Object.keys(localStorage).filter(k => /village/.test(k)).map(k => k + '=' + localStorage.getItem(k)!.slice(0, 200)) } }, s0.id))}`)
  ok(up && !!f, `${leg}: E opens a talk with a Moglin of ${st.name}`)
  return { line, mem, f }
}

type Said = { key: string; line: string; at: number }
const saidLog = () => p.evaluate(() => (window as any).__moglinSaid ?? []) as Promise<Said[]>
const lastSaid = async (key: string, after = 0) => (await saidLog()).filter(x => x.key === key && x.at >= after).at(-1) ?? null
const pick = (label: string) => p.evaluate(l => { const b = [...document.querySelectorAll<HTMLButtonElement>('[data-talk-option]')].find(e => (e.textContent ?? '').replace(/^›/, '').replace(/short$/i, '').trim() === l); b?.click(); return !!b }, label)
const talkName = () => p.evaluate(() => document.querySelector('[data-talk-bubble] [data-talk-name]')?.textContent ?? '')
const hudHas = (t: string, ms = 6000) => poll(async () => (await p.evaluate(() => document.body.innerText)).includes(t), ms)
const closeTalk = async (leg: string, name: string) => {
  const t0 = await p.evaluate(() => Date.now())
  ok(await pick(ASK.bye), `${leg}: picked "${ASK.bye}"`)
  ok(await poll(async () => !(await p.$('[data-talk-choices]')), 8000), `${leg}: the talk closed`)
  const want = moglinLine('leave', name), s = await lastSaid('leave', t0)
  ok(s?.line === want && await hudHas(want), `${leg}: leave line "${want}" said + on the HUD (${JSON.stringify(s)})`)
}
const reopen = async (leg: string) => {
  await sleep(800); await p.keyboard.press('KeyE'); await p.mouse.move(5, 5)
  const up = await poll(async () => !!(await p.$('[data-talk-choices]')) && !!(await bubble()), 20000)
  const line = await bubble(); console.log(`  [${leg}] "${line}"`); ok(up, `${leg}: E reopens the talk`); return line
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

// 1. first visit, first talk: a named greeting
const v1 = await talk('visit 1')
const g1 = (await saidLog()).find(x => (GREETS as readonly string[]).includes(x.key))
ok(!!v1.f && !!g1 && v1.line === `${moglinLine(g1.key as 'greet1', 'Wren')} ${v1.f.dream}`, `1. the hello = ${g1?.key} naming Wren + the dream ("${v1.line}")`)
await p.screenshot({ path: `${OUT}/1-greet.png` })
// 2. Goodbye: leave
await closeTalk('2', 'Wren'); await p.screenshot({ path: `${OUT}/2-leave.png` })
// 3. reopen: return
const l3 = await reopen('3 reopen')
ok(!!v1.f && l3 === `${moglinLine('return', 'Wren')} ${v1.f.dream}`, `3. reopened: the return line naming Wren + the dream ("${l3}")`)
await p.screenshot({ path: `${OUT}/3-return.png` })
// 4. the Digger's trade: thanks
const dig = folk.find(f => f.profession === 'digger')!
await p.evaluate((k: string, id: string) => { const key = Object.keys(localStorage).find(x => x.endsWith(k))!; const inv = JSON.parse(localStorage.getItem(key)!); const i = inv.slots.findIndex((x: unknown) => !x); inv.slots[i] = { id, n: 4 }; localStorage.setItem(key, JSON.stringify(inv)) }, INV_KEY, DIGGER_TRADE.want.id)
await p.reload({ waitUntil: 'load', timeout: 240000 }); await ready()
await talk('4 to the Digger', dig.id)   // straight at the Digger, as m108's toDigger: from the centre the Burrfolk stall can take the aim
for (let k = 0; k < folk.length && (await talkName()) !== dig.name; k++) { if (!(await pick(ASK.others))) break; await sleep(800) }
ok((await talkName()) === dig.name, `4. talking to the Digger ${dig.name}`)
const t4 = await p.evaluate(() => Date.now())
ok(await pick(DIGGER_LABEL.trade), `4. picked "${DIGGER_LABEL.trade}"`)
const want4 = moglinLine('thanks', 'Wren')
ok(await hudHas(DIGGER_LABEL.done) && (await lastSaid('thanks', t4))?.line === want4 && await hudHas(want4), `4. traded; thanks "${want4}" said + on the HUD`)
await p.screenshot({ path: `${OUT}/4-thanks.png` })
await closeTalk('4', 'Wren')
// 5. no name: 'Keeper'
await p.evaluate((o: string) => localStorage.removeItem(`u:${o}:open.keeper.name.v1`), owner)
await p.reload({ waitUntil: 'load', timeout: 240000 }); await ready()
const v5 = await talk('5 no name')
ok(v5.mem?.name === 'Keeper' && !v5.line.includes('Wren'), `5. no keeper name: spoken as Keeper (${JSON.stringify(v5.mem)})`)
await closeTalk('5', 'Keeper')
const l5 = await reopen('5 reopen')
ok(!!v5.f && l5 === `${moglinLine('return', 'Keeper')} ${v5.f.dream}`, `5. reopened: "Back again, Keeper..." + the dream ("${l5}")`)
await p.screenshot({ path: `${OUT}/5-keeper.png` })
void MOGLIN_NAME; void REMEMBER; void fillKeeper; void again

ok(errs.length === 0, `0 page errors${errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''}`)
await b.close()
console.log(`\n${fails ? 'FAIL' : 'PASS'} (${fails} failed)`)
process.exit(fails ? 1 : 0)
