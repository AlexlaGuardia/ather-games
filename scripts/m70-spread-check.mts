// BETA M70 s2: the SPREAD MAP on prod, 390x844, a FRESH profile. npx tsx scripts/m70-spread-check.mts [--url ...] [--out ...]
// Canon: CANON/game/shimmer-quest-glade-tutorial.md › the spread, as the player sees it (SIGNED). Lines compared with the canon
// file's own text, read here. The opening (born -> the gate) is the s1 check's.
//   1 the fold map's legend reads the three signed words (M235, athernyx 4b5b5d1: Unseen · Hollow ground · Clear); spread.map.first (Chamomile) on the first open, never again
//   2 a far zone is Unseen before the keeper goes there, Hollow ground once they stand in it (M235: zones start infected)
//   (M121: the FIRST section, the settlement's, reads Hollow ground on arrival: the story's)
//   3 the settlement's big one down -> its area Clear + 'This ground is clear.'
//   4 skipped game days (__ather.skipDays) -> the far area turns by M121's daily roll: Hollow ground + the grow toast with its place name
//   5 reload keeps every state; 0 page errors
import { fuseZones } from '../src/app/shimmer/open/ather/zones'
import { SUB } from '../src/app/shimmer/open/ather/nodes'
import puppeteer, { type Page } from 'puppeteer-core'
import { gateToWilds, GATE_PROMPT } from './lib/glade-gate.mts'   // M172 + M251 s2: E at the Glade's gate = the fold map's Wilds stop, or (First Steps) straight in
import { mkdirSync, readFileSync } from 'node:fs'
import { SETTLEMENT } from '../src/app/shimmer/open/ather/first-settlement'
import { ZONE_NAME } from '../src/app/shimmer/open/ather/forestry'
import { SETTLERS } from '../src/app/shimmer/open/ather/first-settlement'
import { INV_KEY } from '../src/app/shimmer/open/shared/inventory'
import { passBirthKit } from './lib/birth-kit.mts'   // M407: the kit after the look
import { WILDS_DIR } from './lib/wilds-data.mts'   // M446: the live (v2) Wilds data root
import { GLADE_LINES } from '../src/app/shimmer/open/ather/glade-tutorial-lines'
import { LEGEND } from '../src/app/shimmer/open/ather/spread-map'

const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), out = flag('--out', '/tmp/m70s2')
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
// M446 s27: the EliteDesk has no athernyx checkout (EACCES on /root): there the signed lines come from the repo's generated mirror
// glade-tutorial-lines.ts (tools/gen/glade-tutorial-lines.py from the same canon file; spread-map.test holds it to canon word for word).
const CANON_FILE = '/root/athernyx/CANON/game/shimmer-quest-glade-tutorial.md'
let canon: string[] | null = null
try { canon = readFileSync(CANON_FILE, 'utf8').split('\n') } catch { console.log(`   canon file unreadable here: the signed lines from glade-tutorial-lines.ts (the generated mirror)`) }
const L = (id: string) => canon ? canon.find(l => l.startsWith(`- \`${id}\``))!.replace(/^- `[^`]+`\s*(\[[^\]]*\]\s*)?/, '').replace(/^[A-Z]+:\s*/, '') : GLADE_LINES[id]!.text
const tiles = (JSON.parse(readFileSync(WILDS_DIR + 'tiles.json', 'utf8')) as { tiles: { name: string; tx: number; ty: number; nodes: { id: string; x: number; z: number }[] }[] }).tiles
const fw = tiles.find(t => t.name === 'first-wilds')!
const FAR0 = fw.nodes.find(n => n.id === 'first-wilds:1,0')!   // ~690 m off the settlement, the far side of the tile
// M235: the map is keyed by ZONES (zones.ts); FAR = that section's zone
const FZ = fuseZones(tiles.flatMap(t => t.nodes.map((n: any) => ({ ...n, tile: t.name, x: n.x + t.tx * 1000, z: n.z + t.ty * 1000, gi: t.tx * SUB + n.i, gj: t.ty * SUB + n.j }))))
const FAR = { ...FAR0, id: FZ.zoneOf.get(FAR0.id)! }
const BIG0 = [...fw.nodes].sort((a, b) => Math.hypot(a.x - SETTLEMENT.x, a.z - SETTLEMENT.z) - Math.hypot(b.x - SETTLEMENT.x, b.z - SETTLEMENT.z))[0]
const BIG = { ...BIG0, id: FZ.zoneOf.get(BIG0.id)! }   // M235: its zone
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'] })
const errs: string[] = []
const poll = async (f: () => Promise<boolean>, ms = 60000) => { for (let t = 0; t < ms; t += 500) { if (await f().catch(() => false)) return true; await sleep(500) } return false }
try {
  const p: Page = await (await br.createBrowserContext()).newPage()
  await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  const A = (fn: string, ...args: unknown[]) => p.evaluate((f: string, a: unknown[]) => (window as any).__ather?.[f]?.(...a), fn, args)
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
  const bubble = () => p.evaluate(() => { const b = document.querySelector('[data-talk-bubble]'); if (!b) return null; const sc = b.querySelector('[data-talk-scene]')?.textContent ?? ''; return { line: (b.firstElementChild?.textContent ?? '').slice(sc.length), name: b.querySelector('[data-talk-name]')?.textContent ?? '' } }) as Promise<{ line: string; name: string } | null>
  const opts = () => p.evaluate(() => [...document.querySelectorAll<HTMLElement>('[data-talk-option]')].map(e => (e.textContent ?? '').replace(/^›/, '').replace(/short$/i, '').trim())) as Promise<string[]>
  const pickFirst = () => p.evaluate(() => { const b = document.querySelector<HTMLButtonElement>('[data-talk-option]'); b?.click(); return !!b })
  const tut = () => p.evaluate(() => { const k = Object.keys(localStorage).find(x => x.endsWith('open.tutorial.v1')); return JSON.parse(k ? localStorage.getItem(k) ?? 'null' : 'null') }) as Promise<{ m70: string; m70node: string | null; gifts: string[] } | null>
  const countIn = (id: string) => p.evaluate((k, i) => { const key = Object.keys(localStorage).find(x => x === k || x.endsWith(k)) ?? k; return ((JSON.parse(localStorage.getItem(key) ?? 'null')?.slots ?? []) as ({ id: string; n: number } | null)[]).reduce((a, x) => a + (x?.id === i ? x.n : 0), 0) }, INV_KEY, id) as Promise<number>
  const settlement = () => p.evaluate(() => (window as any).__settlement?.() ?? null) as Promise<{ y: number | null; lit: boolean; settlers: string[]; lamps: number } | null>
  const journalHas = async (t: string) => { await p.keyboard.press('KeyJ'); await sleep(900); const has = (await p.evaluate(() => document.body.innerText)).includes(t); await p.keyboard.press('KeyJ'); await sleep(500); return has }
  /** stand 2.2 m in front of a settler, facing them, press E; resolves once the talk is open */
  const talkTo = async (id: string) => {
    const s = SETTLERS.find(x => x.id === id)!, fx = Math.sin(s.yaw), fz = Math.cos(s.yaw), px = s.x + fx * 2.2, pz = s.z + fz * 2.2
    for (let k = 0; k < 3; k++) {
      await p.evaluate((x, z, y) => { const g = (window as any).__ather; g.tp(x, z, y); g.look?.(y, -Math.atan2(0.8, 2.2)) }, px, pz, Math.atan2(px - s.x, pz - s.z)); await sleep(1500)
      await p.keyboard.press('KeyE'); await p.mouse.move(5, 5)
      if (await poll(async () => !!(await p.$('[data-talk-choices]')), 6000)) return true
    }
    return false
  }
  /** read the talk line by line, picking the only answer each time; returns the lines + the labels */
  const readTalk = async () => {
    const lines: string[] = [], labels: string[] = []
    for (let k = 0; k < 12 && await p.$('[data-talk-choices]'); k++) {
      await poll(async () => !!(await bubble())?.line, 4000)
      const b = await bubble(), o = await opts(); lines.push(b?.line ?? ''); labels.push(o[0] ?? '')
      await pickFirst(); await sleep(700)
    }
    return { lines, labels }
  }

  // ── 1 · born -> the Glade -> the gate -> the settlement ──
  await p.goto(`${url}/shimmer/open/ather?hour=13&spine=0`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!(window as any).__ather?.state, { timeout: 240000 })
  ok(await poll(() => p.evaluate(() => !!document.querySelector('[data-panel="birth"]')), 90000), '1. fresh profile: the birth gate')
  await tapText(/^BE BORN/)
  ok(await poll(() => p.evaluate(() => !!document.querySelector('[data-creator-done]')), 45000), '1. the creator')
  await (await p.$('[data-creator-done]'))?.click().then(() => passBirthKit(p))
  ok(await poll(async () => (await A('zone')) === 'glade', 60000), `1. born in the Glade (zone ${await A('zone')})`)
  const gate = { x: -212, z: 212 }, sx = gate.x + 2.4, sz = gate.z - 0.4
  await A('gladeAt', sx, sz, Math.atan2(-(gate.x - sx), -(gate.z - sz)))
  await poll(() => p.evaluate((re: string) => new RegExp(re).test(document.body.innerText), GATE_PROMPT.source), 15000)
  await p.keyboard.press('KeyE'); await gateToWilds(p)   // M446 s27: a newborn's gate (First Steps, M251 s2) walks straight in, no map
  ok(await poll(async () => (await A('zone')) === 'wilds', 120000), `1. through the gate: the Wilds (zone ${await A('zone')})`)
  await sleep(6000)
  const SM = (fn: string, ...a: unknown[]) => p.evaluate((f: string, args: unknown[]) => { const s = (window as any).__spreadMap?.(); return s ? (typeof s[f] === 'function' ? s[f](...args) : s[f]) : null }, fn, a)
  ok(await poll(async () => ((await SM('seen')) as string[] | null)?.length! > 0, 30000), `0. the arrival's area is uncovered (${JSON.stringify(await SM('seen'))})`)
  const homeId = await SM('here') as string
  ok((await SM('state', homeId)) === 'hollow', `0. the settlement's area reads Hollow ground on arrival (M121) (${homeId}: ${await SM('state', homeId)})`)
  // ── 1 · the legend + the first look ──
  await A('open', 'gate'); await sleep(1500)
  const legend = await p.evaluate(() => (document.querySelector('[data-spread-legend]') as HTMLElement | null)?.innerText.replace(/\s+/g, ' ').trim() ?? null)
  // M446 s27: the signed legend is M235's three words (spread.map.legend, athernyx 4b5b5d1; the 11-24d four-word one is RETIRED), from the
  // canon file where readable, else spread-map's LEGEND() (lines-batch-24b.test holds it to that canon line word for word)
  const signedLegend = canon ? /`spread\.map\.legend` \[map legend, three states\] ([^*\n]+?) \*\(/.exec(canon.join('\n'))?.[1] : LEGEND().join(' · ')
  ok(!!signedLegend && legend === signedLegend, `1. legend word for word: "${legend}" (signed "${signedLegend}")`)
  const firstSay = `Chamomile: ${L('spread.map.first')}`
  ok(await poll(async () => (await p.evaluate(() => document.body.innerText)).includes(L('spread.map.first')), 6000), `1. spread.map.first on the first open ("${firstSay}")`)
  await p.screenshot({ path: `${out}/s2-1-map-390.png` })
  await p.keyboard.press('Escape'); await sleep(9000)
  await A('open', 'gate'); await sleep(2500)
  ok(!(await p.evaluate(() => document.body.innerText)).includes(L('spread.map.first')) && (await SM('first')) === true, '1. ...and never again')
  await p.keyboard.press('Escape'); await sleep(800)
  // ── 2 · unseen -> clear ──
  ok((await SM('state', FAR.id)) === 'unseen', `2. ${FAR.id} is Unseen before the keeper goes there (${await SM('state', FAR.id)})`)
  await p.evaluate((x, z) => (window as any).__ather.tp(x, z, 0), FAR.x, FAR.z + 45)
  ok(await poll(async () => (await SM('state', FAR.id)) === 'hollow', 30000), `2. stood in it: Hollow ground, it started infected (M235) (${await SM('state', FAR.id)}; here ${await SM('here')})`)
  // ── 3 · the big one down -> Clear + toast ──
  await p.evaluate((x, z) => (window as any).__ather.tp(x, z + 18, 0), BIG.x, BIG.z)
  ok(await poll(() => p.evaluate(() => !!(window as any).__ather.combat().champ), 60000), `3. ${BIG.id}'s champion wakes`)
  await poll(() => p.evaluate(() => (window as any).__ather.combat().champ?.state !== 'rise'), 90000)
  const breakIt = async () => {
    await p.evaluate(() => { const c = (window as any).__ather.combat(); c.keeper.hp = c.keeper.maxHp; const ch = c.champ; ch.hp = 1; ch.state = 'recover'; ch.t = 30 })
    await p.waitForFunction(() => {
      const c = (window as any).__ather.combat(), ch = c.champ
      if (!ch || ch.state === 'submerge') return true
      c.keeper.hp = c.keeper.maxHp; c.keeper.sinceShot = 99; c.keeper.ammo = 12; c.keeper.reloading = 0; c.keeper.bloom = 0
      c.rounds.push({ x: ch.x, y: ch.y + 1.7, z: ch.z + 6, vx: 0, vy: 0, vz: -40, life: 1, dmg: 10, crit: 16 })
      return false
    }, { timeout: 60000, polling: 400 })
  }
  await breakIt()
  await p.waitForFunction(() => { const ch = (window as any).__ather.combat().champ; return ch && ch.state !== 'submerge' }, { timeout: 90000 })
  await breakIt()
  await p.waitForFunction(() => { const ch = (window as any).__ather.combat().champ; return ch && ch.state !== 'submerge' && ch.bar === 2 }, { timeout: 90000 })
  await breakIt()
  ok(await poll(() => p.evaluate(() => !(window as any).__ather.combat().champ), 60000), '3. the big one is down')
  ok(await poll(async () => (await p.evaluate(() => document.body.innerText)).includes(L('spread.hud.clear')), 8000), `3. toast "${L('spread.hud.clear')}"`)
  ok(await poll(async () => (await SM('state', BIG.id)) === 'clear', 10000), `3. ${BIG.id} reads Clear (${await SM('state', BIG.id)})`)
  // ── 4 · neglect: skip 3 game days -> the far area grows ──
  await p.evaluate((x, z) => (window as any).__ather.tp(x, z, 0), SETTLEMENT.x + 3, SETTLEMENT.z + 3); await sleep(9000)
  const place = await SM('place', FAR.id) as string
  ok(Object.values(ZONE_NAME).includes(place), `4. the far area's place name is a real zone (${place})`)
  const toastNow = () => p.evaluate(() => (document.body.innerText.match(/Hollow ground is spreading near [^\n]*\./) ?? [''])[0])
  let days = 0, toast = ''
  await A('wmClear', FAR.id); await sleep(5000)   // M235: only a CLEARED zone can be taken back, never the one stood in
  for (; days < 600 && (await SM('state', FAR.id)) !== 'hollow'; days++) {
    await A('skipDays', 1); await sleep(350); toast ||= await toastNow()
    for (const id of (await SM('grey') ?? []) as string[]) if (id !== FAR.id) await A('wmClear', id)
  }
  ok((await SM('state', FAR.id)) === 'hollow' && days > 3, `4. the far cleared zone was taken back by the slow return, not in its grace days: ${FAR.id} reads Hollow ground after ${days} days`)
  ok(!!toast || await poll(async () => !!(toast = await toastNow()), 10000), `4. grow toast ("${toast}")`)
  ok(Object.values(ZONE_NAME).some(z => toast === L('spread.hud.grow').replace('{PLACE}', z)), `4. the toast names a real place: "${toast}"`)
  await A('open', 'gate'); await sleep(1500); await p.screenshot({ path: `${out}/s2-4-map-hollow-390.png` }); await p.keyboard.press('Escape')
  const before = { far: await SM('state', FAR.id), big: await SM('state', BIG.id), home: await SM('state', homeId), seen: ((await SM('seen')) as string[]).sort().join() }
  // ── 5 · reload ──
  await p.reload({ waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!(window as any).__ather?.state, { timeout: 240000 })
  ok(await poll(async () => (await A('zone')) === 'wilds', 120000), '5. reload: the Wilds')
  await poll(async () => (await SM('seen')) !== null, 60000); await sleep(5000)
  const after = { far: await SM('state', FAR.id), big: await SM('state', BIG.id), home: await SM('state', homeId), seen: ((await SM('seen')) as string[]).sort().join() }
  ok(JSON.stringify(after) === JSON.stringify(before), `5. reload keeps the states (${JSON.stringify(before)} -> ${JSON.stringify(after)})`)
  ok(errs.length === 0, `Z. page errors: ${errs.length} ${errs.slice(0, 3).join(' | ')}`)
} finally { await br.close() }
console.log(fails ? `FAIL (${fails})` : 'PASS'); process.exit(fails ? 1 : 0)
