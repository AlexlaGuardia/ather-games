// BETA M402 s3 (world, 12-04): THE TUTORIAL SPINE, act 3 = the Courser home, behind ?spine=1. Acts 1-2 are walked as s2's
// check does, then: act 1 E at the parked Courser does NOT get in (walked) -> ... -> act 3: the Courser waits at Kael's gate,
// marker on it -> near it (keys in the pack) T8's prompt -> E gets in, the drive hint -> a short scripted throttle, then the car is
// stood by the Station (a teleport: the 1.4 km drive itself is not run here) -> drove, marker on Veyra -> T9 + T10 at her desk
// (scene boxes with the chosen name, the Player's "No.") -> the map opens, "Map updated. Gale Haven.", Gale Haven's shops marked
// (uncovered) -> act 4, marker on the Rune Hold gate; Veyra's T10 bark. Also s2's quest-line fix: at the ship the quest reads
// "here" and the marker spot is < 50 m from the walker. (B) NO flag: born in the Glade, no spine.
//   npx tsx scripts/m402-s3-courser-check.mts [--url https://ather.games] [--out docs/looks/m402-s3-2026-12-04]
// s3b (play, 12-04, ruling athernyx 8b95b77): the keys open the keeper's OWN courser: act 3 grants it into the save (spine.courser)
// parked by Kael's gate; she drives a little, gets out = parked there; a RELOAD stands her on foot by it, at the parked spot, still
// hers; she drives it home; it is parked by the Station; the act-4 reload keeps it.
// ---- s2's header, kept:
// BETA M402 s2 (world, 12-04): THE TUTORIAL SPINE, act 2 = Kael's shipyard, behind ?spine=1. Act 1 is walked as s1's check does
// (fast run only), then: walk into Kael's yard (T5) -> the mailbox holds rifle + keys + note (once) -> Take all (rifle OWNED, keys in
// the bag) -> the note opens; close it (T7) -> the ship is outlined, marker on it -> E at the ship (T8) -> act 3, marker on Veyra.
// (B) NO flag: born in the Glade, no spine, no spine mail.
// ---- s1's header, kept:
// (A) ?spine=1, a fresh keeper: born -> sent to the continent at Rune Hold (the Station), spine act 1, marker on Veyra; T1 at her
//     desk (signed lines); a deliberately SLOW run (over par) -> T3 run-again at the desk, still act 1; 'Again.' -> a FAST run
//     (gates in order, 4 plates shot) -> T2 + T4 ALT at the desk -> act 2, the marker on Kael's yard.
// (B) NO flag, a fresh keeper: born in the Glade (today's tutorial), no spine.
// The run is scripted: the walker is stood in each gate in turn (__drive.footTp) and the plates are shot through the course's
// hit-scan probe (__course.shoot). Continent at 1280x800; run on the EliteDesk (tools/edesk-check.sh) or the box.
//   npx tsx scripts/m402-s1-course-check.mts [--url https://ather.games] [--out docs/looks/m402-s1-2026-12-03]
// s4 (play, 12-11, M554 neighbours): leg A is STALE since 052ddc437 (T1 = the opening's briefing, no desk shortcut: m402-s1 fixed
// in a650f5639) and M522 (act 2 keys at Veyra's pass, not the mailbox: m402-s1 93d7d4a57, m422-keys-check). Edesk 1211-224757:
// 'T1 at the desk' FAIL, then the act-2 mailbox asserts, then a throw. Not M553/M554. Until A is rewritten for today's spine,
// `--legs b` runs (B) alone (the Glade birth, the part the Glade opening rows can move). (B) runs ?spine=0 since M457 (see B).
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
import { dismissStartCard } from './lib/start-card.mts'
import { passBirthKit } from './lib/birth-kit.mts'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { makeRegion, type RegionMeta } from '../src/app/shimmer/open/region'
import { doorsCached } from '../src/app/shimmer/open/business/doors'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), out = flag('--out', 'docs/looks/m402-s3-2026-12-04'); mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms)); let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails++ }
const poll = async (f: () => Promise<boolean>, ms: number) => { const t = Date.now(); while (Date.now() - t < ms) { if (await f().catch(() => false)) return true; await sleep(600) } return false }
const PAR = 32
const LEGS = flag('--legs', 'ab')   // s4: 'b' = only (B), the no-flag Glade birth
const errs: string[] = []
const br = await puppeteer.launch({ protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--window-size=1280,800'] })

async function born(p: Page) {
  await dismissStartCard(p).catch(() => false)
  const tapText = (re: RegExp) => p.evaluate((src: string) => { const r = new RegExp(src); const el = [...document.querySelectorAll('button,[role=button],div')].find(e => r.test((e as HTMLElement).innerText?.trim() ?? '')) as HTMLElement | undefined; el?.click(); return !!el }, re.source)
  if (await poll(() => p.evaluate(() => !!document.querySelector('[data-panel="birth"]')), 90000)) {
    await tapText(/^BE BORN/)
    await poll(() => p.evaluate(() => !!document.querySelector('[data-creator-done]')), 45000)
    await (await p.$('[data-creator-done]'))?.click().then(() => passBirthKit(p))
  }
}
try {
  if (LEGS.includes('a')) {   // s4 (play 12-11): --legs b runs only (B); leg A is STALE (see the header)
  const p: Page = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', e => errs.push(String(e).slice(0, 300)))
  await p.goto(`${url}/shimmer/open/ather?spine=1&hour=13`, { waitUntil: 'load', timeout: 240000 })
  await born(p)
  ok(await poll(async () => /\/shimmer\/open\/continent/.test(p.url()), 120000), `newborn on the spine is sent to the continent (${p.url()})`)
  await p.waitForFunction(() => !!(window as any).__drive && !!(window as any).__spine && !!(window as any).__course, { timeout: 240000 }).catch(() => {})
  await dismissStartCard(p).catch(() => false)
  const S = () => p.evaluate(() => (window as any).__spine?.state())
  const T = () => p.evaluate(() => (window as any).__spine?.target())
  const tp = (x: number, z: number, yaw = 0, dy?: number) => p.evaluate((a: number, b: number, c: number, d: number | null) => d === null ? (window as any).__drive.footTp(a, b, c) : (window as any).__drive.footTp(a, b, c, d), x, z, yaw, dy ?? null)
  const text = () => p.evaluate(() => document.body.innerText)
  const shot = async (n: string) => { try { await p.screenshot({ path: `${out}/${n}` }) } catch { /* slow frame */ } }
  // ── act 1, as s1's check (fast run only) ──
  const meta = JSON.parse(readFileSync('public/open/continent.json', 'utf8')) as RegionMeta
  const raw = gunzipSync(readFileSync('public/open/continent.bin.gz'))
  const R = makeRegion(meta, new Int16Array(raw.buffer, raw.byteOffset, raw.byteLength / 2))
  const station = doorsCached(R, 'rune-hold').find(d => d.key === 'front:station')!
  const sfx = Math.cos(station.b.yaw), sfz = Math.sin(station.b.yaw), syaw = Math.atan2(sfx, sfz)
  const talkTo = async (until: RegExp) => {
    await tp(station.at.x + sfx * 0.8, station.at.z + sfz * 0.8, syaw)
    await poll(async () => await p.evaluate(() => (window as any).__market?.reach()) === 'front:station', 20000)
    await p.keyboard.press('KeyE')
    return poll(async () => until.test(await text()), 8000)
  }
  const click = (label: string) => p.evaluate((l: string) => { const b = [...document.querySelectorAll('[data-talk-option]')].find(e => (e as HTMLElement).innerText.replace(/^\s*›?\s*/, '').trim() === l) as HTMLElement | undefined; b?.click(); return !!b }, label)
  const through = async (last: string, n: number) => { for (let i = 0; i < n; i++) { await click('…'); await sleep(350) } await click(last); await sleep(600) }
  const car = () => p.evaluate(() => { const s = (window as any).__drive.state(); const f = (window as any).__drive.foot(); return { x: s.x, z: s.z, y: s.y, mode: f.mode } })
  { const c0 = await car()
    await tp(c0.x + 2.2, c0.z, 0); await sleep(1500); await p.keyboard.press('KeyE'); await sleep(2500)
    ok((await car()).mode === 'foot' && !/E · Get in/i.test(await text()), `act 1: E at the parked Courser does not get in (walked; ${JSON.stringify(await car())})`) }
  ok(await talkTo(/Three stops on the path\./), 'act 1: T1 at the desk')
  await through('…', 3)
  const course = await p.evaluate(() => (window as any).__course.course())
  const g = course.gates
  await tp(g[0].x, g[0].z, Math.atan2(-course.fx, -course.fz))
  await poll(async () => !!(await p.evaluate(() => (window as any).__course.run())), 6000)
  const nextIs = () => p.evaluate(() => (window as any).__course.run()?.next ?? -1)
  for (let i = 1; i < g.length - 1; i++) { await tp(g[i].x, g[i].z, Math.atan2(-course.fx, -course.fz)); await poll(async () => (await nextIs()) > i, 10000) }
  for (let k = 0; k < 4; k++) await p.evaluate((id: number) => (window as any).__course.shoot(id), k)
  await sleep(300); await tp(g[g.length - 1].x, g[g.length - 1].z, 0)
  await poll(async () => !(await p.evaluate(() => (window as any).__course.run())), 6000)
  ok((await S())?.verdict === 'pass', `act 1: fast run passes (${JSON.stringify(await p.evaluate(() => (window as any).__course.last()))})`)
  ok(/par 0:32 · plates 4\/4/.test(await text()), 'finish label: par shown m:ss (signed label)')
  await talkTo(/Not bad\./); await through('…', 3)
  const a2 = await S()
  ok(a2?.act === 2 && !a2.arrived && (await T()) === 'yard', `act 2, marker on Kael's yard (${await T()})`)

  // ── act 2: walk into the yard ──
  await p.waitForFunction(() => !!(window as any).__spineYard && !!(window as any).__mailbox?.at(), { timeout: 60000 }).catch(() => {})
  const at = await p.evaluate(() => (window as any).__mailbox.at()) as { x: number; z: number; y: number; stand: { x: number; z: number; yaw: number } }
  const box = () => p.evaluate(() => ((window as any).__mail?.box() ?? []).map((m: any) => m.mid)) as Promise<string[]>
  ok((await box()).length === 0, 'before the yard: the mailbox is empty')
  // the yard is far from Rune Hold: the ground there streams in after the jump, so stand again until the walker is on the yard floor
  const standAt = async (x: number, z: number, yaw: number, until: () => Promise<boolean>, ms = 60000) => { const t0 = Date.now()
    while (Date.now() - t0 < ms) { await tp(x, z, yaw, -0.3); if (await poll(until, 8000)) return true } return false }
  ok(await standAt(at.stand.x, at.stand.z, at.stand.yaw, async () => (await S())?.arrived === true), 'T5: walking into the yard arrives (spine.arrived)')
  if (!(await S())?.arrived) console.log('  diag foot:', JSON.stringify(await p.evaluate(() => (window as any).__drive.foot?.())), 'box', JSON.stringify(at))
  ok(await poll(async () => /Nobody home\. He comes and goes\./.test(await text()), 8000), 'T5: "Nobody home. He comes and goes."')
  await sleep(1500); await shot('a-yard-arrive.png')
  ok(JSON.stringify(await box()) === '["spine:kael-rifle","spine:courser-keys","spine:kael-note"]', `the mailbox has 3: ${JSON.stringify(await box())}`)
  ok((await T()) === 'mailbox' && /Look around the yard\./.test(await text()), `marker on the mailbox, quest "Look around the yard." (${await T()})`)
  ok(await standAt(at.stand.x, at.stand.z, at.stand.yaw, () => p.evaluate(() => (window as any).__mailbox.reach() === true), 30000), 'in reach of the box')
  ok(/Mailbox\. Something's in it\./.test(await text()), 'T6 prompt: "Mailbox. Something\'s in it."')
  await p.keyboard.press('KeyE')
  ok(await poll(async () => p.evaluate(() => document.querySelectorAll('[data-panel="mailbox"] [data-mail]').length === 3), 15000), 'E opens the mailbox: 3 entries listed')
  await sleep(800); await shot('b-mailbox-three.png')
  await p.click('[data-mail-take-all] button')
  ok(await poll(async () => p.evaluate(() => !!document.querySelector('[data-panel="kael-note"]')), 15000), 'Take all: the note opens')
  ok(await poll(() => p.evaluate(() => !document.querySelector('[data-panel="mailbox"]')), 8000), 'the mailbox panel gave way to the note')
  ok((await box()).length === 0, 'the box is empty')
  const kit = await p.evaluate(() => { let rifle = false, keys = 0
    for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i)!
      if (k.endsWith('open.loadout.v1')) { const l = JSON.parse(localStorage.getItem(k)!); rifle ||= l.guns?.includes('charred-rifle') && l.primary === 'charred-rifle' }
      if (k.endsWith('open.inv.v1')) for (const s of JSON.parse(localStorage.getItem(k)!).slots) { if (s?.id === 'courser_keys') keys += s.n; if (s?.id === 'charred-rifle') keys += 100 } }
    return { rifle, keys } })
  ok(kit.rifle && kit.keys === 1, `rifle OWNED + worn as primary, Courser keys in the bag, no rifle in the bag (${JSON.stringify(kit)})`)
  const note = await p.evaluate(() => (document.querySelector('[data-note-body]') as HTMLElement)?.innerText ?? '')
  ok(/If you're reading this, I'm not back yet\./.test(note) && /Fallen Cap/.test(note) && /Tell her you don't know\./.test(note) && /— Kael/.test(note), "Kael's note reads the signed text")
  await shot('c-kael-note.png')
  await p.click('[data-note-close] button')
  ok(await poll(async () => (await S())?.noteRead === true, 8000), 'closing the note = read (T7)')
  ok(await poll(async () => (await T()) === 'ship', 4000) && /Kael's gone\. Find out what's wrong with the ship\./.test(await text()), `T7 quest, marker on the ship (${await T()})`)
  // the guide re-points on its own half-second tick (a few fps here): wait for it
  const beatIs = async (b: string) => { await poll(async () => (await p.evaluate(() => (window as any).__tutBeat?.()))?.beat === b, 8000); return p.evaluate(() => (window as any).__tutBeat?.()) }
  const b2 = await beatIs('spine:ship')
  ok(b2?.beat === 'spine:ship', `the '!' + trail points at the ship (${b2?.beat})`)
  const st = await p.evaluate(() => (window as any).__spineYard.stand())
  ok(await standAt(st.x, st.z, 0, async () => (await p.evaluate(() => (window as any).__spineYard.at().ship)) === true, 30000), 'at the outlined ship: in reach')
  await sleep(1500); await shot('d-ship-outlined.png')
  { const f = await p.evaluate(() => (window as any).__drive.foot()), sp = await p.evaluate(() => (window as any).__spine.spot('ship'))
    const d = Math.hypot(f.px - sp.x, f.pz - sp.z)
    ok(d < 50 && /Kael's gone\. Find out what's wrong with the ship\. · here/.test(await text()), `s2 fix: at the ship the quest line measures from the walker: ${d.toFixed(1)} m, reads "here"`) }
  await p.keyboard.press('KeyE')
  ok(await poll(async () => (await S())?.act === 3, 8000), 'E at the ship (T8) -> act 3')
  ok(/It's not going anywhere like this\./.test(await text()) && /Take the Courser back to Veyra\. Tell her\./.test(await text()), 'T8 narration + quest back to Veyra')
  // s3: act 3's marker is the Courser now (s2's 'marker on Veyra' moved to after the drive, below)
  // ── act 3 (s3): the Courser home ──
  ok(/Take the Courser back to Veyra\. Tell her\./.test(await text()) && (await T()) === 'courser', `act 3: quest + marker on the Courser (${await T()})`)
  const stDesk = await p.evaluate(() => (window as any).__spine.spot('veyra'))
  ok(await poll(async () => { const c = await car(); return Math.hypot(c.x - stDesk.x, c.z - stDesk.z) > 1000 }, 10000), `the Courser waits by Kael's yard, ${(Math.hypot((await car()).x - stDesk.x, (await car()).z - stDesk.z) / 1000).toFixed(2)} km from the Station`)
  const own0 = (await S())?.courser, cc0 = await car()
  ok(!!own0 && Math.hypot(cc0.x - own0.x, cc0.z - own0.z) < 3, `s3b: the keeper's OWN courser is in the save, parked where the car stands (${JSON.stringify(own0)})`)
  const b4 = await beatIs('spine:courser')
  ok(b4?.beat === 'spine:courser', `the '!' + trail points at the Courser (${b4?.beat})`)
  await shot('e-act3-courser.png')
  // the keeper's name for the scene boxes (the birth kit may leave none: set one the way the roster does)
  const who = await p.evaluate(() => { let pre = ''; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i)!; if (k.endsWith('open.spine.v1')) pre = k.slice(0, -'open.spine.v1'.length) }
    const have = localStorage.getItem(pre + 'open.keeper.name.v1'); if (!have) localStorage.setItem(pre + 'open.keeper.name.v1', 'Ash'); return localStorage.getItem(pre + 'open.keeper.name.v1') })
  console.log('  keeper name:', who)
  const c1 = await car()
  ok(await standAt(c1.x + 2.2, c1.z, 0, async () => /Your Courser\. Keys are in your pack\./.test(await text()), 30000), 'T8 prompt by the Courser: "Your Courser. Keys are in your pack."')
  // M422 (Alex 12-04): keys in the pack are not enough: no 'E · Get in' until they are WORN (P · Character · Keys)
  ok(!/E · Get in/i.test(await text()), 'M422: keys only in the pack: no "E · Get in"')
  await p.keyboard.press('KeyP'); await poll(() => p.evaluate(() => !!document.querySelector('[data-slot-id="keys"]')), 10000)
  await p.click('[data-slot-id="keys"] > button'); await sleep(400)
  await p.click('[data-slot-id="keys"] [data-option="courser_keys"]').catch(() => {}); await sleep(400)
  await p.keyboard.press('KeyP'); await sleep(800)
  ok(await poll(async () => /E · Get in/i.test(await text()), 10000), 'with the keys WORN: "E · Get in"')
  await sleep(800); await shot('f-courser-keys.png')
  await p.keyboard.press('KeyE')
  ok(await poll(async () => (await car()).mode === 'drive', 8000), 'E: at the wheel (keys in the pack)')
  ok(await poll(async () => /W \/ S drive · A D steer · Space handbrake · E get out/.test(await text()), 6000), 'the drive hint shows (driving mini tutorial)')
  ok(await poll(async () => (await T()) === 'station', 4000), `at the wheel the marker is the Station (${await T()})`)
  await p.evaluate(() => (window as any).__drive.input({ throttle: 1, steer: 0 })); await sleep(4000)
  const sp1 = await p.evaluate(() => (window as any).__drive.state()); await p.evaluate(() => (window as any).__drive.input(null))
  ok(Math.hypot(sp1.vx, sp1.vz) > 1 || Math.hypot(sp1.x - c1.x, sp1.z - c1.z) > 3, `she drives (moved ${Math.hypot(sp1.x - c1.x, sp1.z - c1.z).toFixed(1)} m)`)
  await shot('g-driving.png')
  // s3b: get out here = parked here; a reload finds it where she left it, on foot beside it, still hers
  await p.evaluate(() => (window as any).__drive.input({ throttle: 0, steer: 0, handbrake: true })); await poll(async () => { const s = await p.evaluate(() => (window as any).__drive.state()); return Math.hypot(s.vx, s.vz) < 0.5 }, 8000)
  await p.evaluate(() => (window as any).__drive.input(null)); await sleep(500)
  await p.evaluate(() => (window as any).__drive.seat()); ok(await poll(async () => (await car()).mode === 'foot', 6000), 's3b: E = got out')
  const parked = await p.evaluate(() => (window as any).__drive.state())
  ok(await poll(async () => { const o = (await S())?.courser; return !!o && Math.hypot(o.x - parked.x, o.z - parked.z) < 1 }, 5000) && Math.hypot(parked.x - own0!.x, parked.z - own0!.z) > 0.5, `s3b: got out = parked there in the save (${JSON.stringify((await S())?.courser)})`)
  await p.reload({ waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!(window as any).__spine && !!(window as any).__drive, { timeout: 240000 }).catch(() => {})
  await sleep(5000)
  { const c = await car(), o = (await S())?.courser
    ok((await S())?.act === 3 && !!o && c.mode === 'foot' && Math.hypot(c.x - o.x, c.z - o.z) < 2 && Math.hypot(c.x - parked.x, c.z - parked.z) < 2, `s3b: reload = on foot, her courser where she parked it, still hers (${JSON.stringify({ c, o })})`) }
  await shot('g2-reload-own-courser.png')
  { const c = await car()
    ok(await standAt(c.x + 2.2, c.z, 0, async () => /E · Get in/i.test(await text()), 30000), 's3b: after the reload the keys still get her in')
    await p.keyboard.press('KeyE'); ok(await poll(async () => (await car()).mode === 'drive', 8000), 's3b: at the wheel of her own courser again') }
  // the 1.4 km run to the Station is stood in: the car is placed by the Station, stopped, at the wheel
  const sx = station.at.x + sfx * 25, sz = station.at.z + sfz * 25
  for (let i = 0; i < 6 && !(await S())?.drove; i++) { await p.evaluate((x: number, z: number, y: number) => (window as any).__drive.tp(x, z, y, 0), sx, sz, Math.atan2(-(station.at.x - sx), -(station.at.z - sz))); await poll(async () => (await S())?.drove === true, 8000) }
  ok((await S())?.drove === true && (await S())?.act === 3, 'stopped at the Station at the wheel: drove (still act 3)')
  { const o = (await S())?.courser; ok(!!o && Math.hypot(o.x - sx, o.z - sz) < 10, `s3b: home, her courser parked by the Station (${JSON.stringify(o)})`) }
  ok(await poll(async () => (await T()) === 'veyra', 4000), `marker on Veyra (${await T()})`)
  // the map, BEFORE T10: Gale Haven not uncovered
  await p.evaluate(() => (document.querySelector('[data-map="mini"]') as HTMLElement)?.click())
  ok(await poll(async () => p.evaluate(() => !!document.querySelector('[data-map="base"]')), 8000), 'the map opens (minimap click)')
  const marks0 = await p.evaluate(() => document.querySelector('[data-map="base"]')?.getAttribute('data-shop-marks') ?? '')
  ok(!/gale-haven/.test(marks0), 'before T10 Gale Haven is not on the map')
  await p.keyboard.press('Escape'); await sleep(800)
  if (await p.evaluate(() => !!document.querySelector('[data-map="base"]'))) { await p.keyboard.press('KeyM'); await sleep(800) }
  ok(!(await p.evaluate(() => !!document.querySelector('[data-map="base"]'))), 'map closed')
  await p.evaluate(() => (window as any).__drive.seat()); await poll(async () => (await car()).mode === 'foot', 6000)
  ok(await talkTo(/Did he say where\?/), 'T9 at the desk: "Did he say where?"')
  const t9 = await text()
  ok(t9.includes(`She sees ${who} coming and puts the pen down.`) && !/the Player/.test(t9), `T9 scene with the chosen name (${who})`)
  await sleep(600); await shot('h-t9.png')
  ok(await click('No.'), 'the Player answers "No."'); await sleep(600)
  ok(/No\. He wouldn't\. Not to me\./.test(await text()), 'T9: "No. He wouldn\'t. Not to me."')
  for (let i = 0; i < 4; i++) { await click('…'); await sleep(450) }
  ok(/Hollis will tell you what it needs\. The parts are in Gale Haven\./.test(await text()), 'T10.1: Hollis, Gale Haven (lark 12-10d D1 re-sign)')
  await click('…'); await sleep(600)
  const t10 = await text()
  ok(/Nobody asks what's on the other side of the old gate\. I'd not make a habit of it\./.test(t10), 'T10.3: the old gate\'s warning (12-10d D1; T10.2 cut)')
  ok(t10.includes(`She taps the map on her desk, once, in a place ${who} can't read.`), 'T10 scene with the chosen name')
  await shot('i-t10.png')
  await click('…')
  // BETA M553 F3: T10 uncovers Gale Haven and says so; the map no longer opens by itself (M opens it)
  ok(await poll(async () => /Map updated\. Gale Haven\./.test(await text()), 5000), '"Map updated. Gale Haven."')
  await sleep(2500); ok(!(await p.evaluate(() => !!document.querySelector('[data-map="base"]'))), 'M553 F3: T10 done, the map did NOT open by itself')
  await p.keyboard.press('KeyM')
  ok(await poll(async () => p.evaluate(() => !!document.querySelector('[data-map="base"]')), 8000), 'M opens the map')
  const marks1 = await p.evaluate(() => document.querySelector('[data-map="base"]')?.getAttribute('data-shop-marks') ?? '')
  ok(/front:gunshop:gale-haven/.test(marks1), `Gale Haven uncovered on the map (its shops marked: ${marks1.split(',').filter(k => /gale/.test(k)).join(',')})`)
  await sleep(1200); await shot('j-map-gale-haven.png')
  const s4 = await S()
  ok(s4?.act === 4 && s4.galeHaven, `spine = act 4 (${JSON.stringify({ act: s4?.act, drove: s4?.drove, galeHaven: s4?.galeHaven })})`)
  ok(await poll(async () => (await T()) === 'hollis', 4000), `marker on Hollis's shop first (M523 F4) (${await T()})`)
  await p.keyboard.press('Escape'); await sleep(800)
  if (await p.evaluate(() => !!document.querySelector('[data-map="base"]'))) { await p.keyboard.press('KeyM'); await sleep(800) }
  const b5 = await beatIs('spine:hollis')
  ok(b5?.beat === 'spine:hollis', `the '!' + trail points at Hollis's shop (M523 F4) (${b5?.beat})`)
  await shot('k-act4-gate.png')
  ok(await talkTo(/Hollis\. Then the gate\. Go on\./), 'act 4: Veyra\'s T10 bark')
  await click('…'); await sleep(400)
  await p.reload({ waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!(window as any).__spine && !!(window as any).__drive, { timeout: 240000 }).catch(() => {})
  await sleep(3000)
  ok((await S())?.act === 4 && (await S())?.galeHaven === true, 'a reload: still act 4, Gale Haven kept')
  ok(!!(await S())?.courser, `s3b: act 4 reload: the courser is still hers (${JSON.stringify((await S())?.courser)})`)
  { const o = (await S())?.courser, c = await car()
    ok(!!o && c.mode === 'foot' && Math.hypot(c.x - o.x, c.z - o.z) < 2, `s3c: act 4 reload = on foot by her courser where she parked it (${JSON.stringify(c)} vs ${JSON.stringify(o)})`) }
  ok(errs.length === 0, `0 page errors (spine)${errs.length ? ': ' + errs.join(' | ') : ''}`)

  }

  // ── (B) no flag: today's tutorial ──
  const q: Page = await (await br.createBrowserContext()).newPage(); await q.setViewport({ width: 1280, height: 800 })
  const errs2: string[] = []; q.on('pageerror', e => errs2.push(String(e).slice(0, 300)))
  // s4: MEANING MOVED with M457 (635381d3e, 12-06): every newborn starts on the spine with no flag; the old Glade tutorial is now
  // the explicit OFF, ?spine=0 (spine-store.ts deviceFlag). 'No flag' here = ?spine=0; the assert (born in the Glade, no spine) is unchanged.
  await q.goto(`${url}/shimmer/open/ather?spine=0&hour=13`, { waitUntil: 'load', timeout: 240000 })
  await q.waitForFunction(() => !!(window as any).__ather?.state, { timeout: 240000 })
  await born(q)
  ok(await poll(async () => (await q.evaluate(() => (window as any).__ather?.zone?.())) === 'glade', 90000), 'no flag: born in the Glade (today\'s tutorial)')
  await sleep(4000)
  ok(/\/shimmer\/open\/ather/.test(q.url()) && !(await q.evaluate(() => { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i)!; if ((k.includes('open.spine') && !k.endsWith('open.spine.flag')) || (k.endsWith('open.mail.v1') && localStorage.getItem(k)!.includes('spine:'))) return true } return false })), `?spine=0: no spine, no spine mail (the device flag open.spine.flag aside: a toggle, not progress) (${q.url()})`)
  ok(errs2.length === 0, `0 page errors (no flag)${errs2.length ? ': ' + errs2.join(' | ') : ''}`)
} finally { await br.close() }
console.log(fails ? `${fails} FAIL` : 'ALL PASS'); process.exit(fails ? 1 : 0)
