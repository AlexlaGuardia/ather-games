// ── BETA M6b: PROSPECTING, FOUND AND PLAYED (2026-11-17, world) ─────────────────────────────────────────────────────
// Twin of beta-m6a-rinning: fresh profile, keeper born through the real BE BORN tap, to the Wilds via the gate's fold map
// (the real waymark tap). Hooks: MOVEMENT (tp, look) and READING (stance(), crystal(), zone(), the bag/mined keys). NEVER
// mine(), never a granted item. A keeper is stowed by default; if not, a real held R stows. The CUT is a real mouse click.
// Records what a stranger SEES that points at prospecting (welcome card, journal, bag, the HUD prompt at a node).
//   npx tsx scripts/beta-m6b-prospect.mts [--url https://ather.games] [--out /tmp/m6b]
//   PASS = blankstone + raw_mana_shard in the bag, the node recorded mined, zero page errors.
// M446 s14: a live tutorial newborn holds no tools until Otto lights the spike (M68 s3a), so the stranger is seeded at Otto's tour
// stop and walks his REAL talk first (E, every 'And then?', the goodbye); PASS also needs prospecting = worn_spike from that talk.
// M446 s12: M185 s2 (a2a2ef31) turned every raw node into a mana seep, and a seep is a pool: shards only, no blankstone (prospecting.ts
// › minePlan); M185 s3 made the plain STONE the blankstone node. So the stranger now works TWO tier-1 nodes, a small seep (the old raw)
// then a stone, and the PASS keeps both halves: raw_mana_shard AND blankstone in the bag, BOTH nodes recorded mined. Each is the one
// the GAME holds (lib/game-node.mts › aimGameNode) when the offline pick is not.
import { collect } from './lib/loot.mts'
import puppeteer from 'puppeteer-core'
import { readFileSync, existsSync, mkdirSync } from 'node:fs'
import { GATE } from '../src/app/shimmer/open/ather/plot'
import { parseWilds, BIOME, type WildsMeta } from '../src/app/shimmer/open/ather/wilds'
import type { Zone } from '../src/app/shimmer/open/ather/forestry'
import { aimAt } from './lib/aim.mts'
import { aimGameNode } from './lib/game-node.mts'   // M446 s12
import { loneSeepNear } from './lib/lone-tree.mts'
import { passBirthKit } from './lib/birth-kit.mts'   // M407: the kit after the look
import { WK, presentMsg } from './lib/wilds-state.mts'   // M446 s11: v2 node-state keys (open.*.v1.ather2 / ather.nodes.v2.ather2)
import { WILDS_DIR } from './lib/wilds-data.mts'   // M446: the live (v2) Wilds data root
import { installGameClock, waitFor } from './lib/game-time.mts'   // M446 s13: the channel is waited on in GAME time (M487)
import { seedTutAt } from '../src/app/shimmer/open/ather/tutorial-script'   // M446 s14: the save at Otto's tour stop
import { friendBye } from '../src/app/shimmer/open/ather/glade-friend-talk'
import { ANSWERS } from '../src/app/shimmer/open/ather/greg-talk'
import { gladeAtVeil, veilDown } from './lib/veil.mts'
import { gateToWilds } from './lib/glade-gate.mts'
import { completeWalk } from './lib/walk.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', '/tmp/m6b')
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const D = WILDS_DIR
const index = JSON.parse(readFileSync(D + 'tiles.json', 'utf8')) as { tiles: { name: string; tx: number; ty: number; nodes: { i: number; j: number; zone?: Zone }[] }[] }
let pick: { tile: string; tx: number; ty: number; cx: number; cz: number; cy: number; s: number; sx: number; sz: number; sy: number; id: string } | null = null
// the NEAREST tile to the arrival tile that holds a small seep (M446 s12: the old raw node, M185 s2)
for (const t of [...index.tiles].sort((a, b) => Math.hypot(a.tx, a.ty) - Math.hypot(b.tx, b.ty))) {
  if (pick || !existsSync(D + t.name + '.bin')) continue
  const meta = JSON.parse(readFileSync(D + t.name + '.json', 'utf8')) as WildsMeta
  const b = readFileSync(D + t.name + '.bin'), bio = readFileSync(D + t.name + '.biome')
  const zm = new Map(t.nodes.map(n => [`${n.i},${n.j}`, n.zone ?? 'meadows']))
  const W = parseWilds(meta, new Int16Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)), new Uint8Array(bio), (i, j) => (zm.get(`${i},${j}`) ?? 'meadows') as Zone)
  for (const c of W.crystals) {
    if (pick || c.kind !== 'seep_s') continue
    for (let a = 0; a < 8 && !pick; a++) {
      const sx = c.x + Math.cos(a * Math.PI / 4) * 5, sz = c.z + Math.sin(a * Math.PI / 4) * 5, sy = W.heightAt(sx, sz)
      if (W.biomeAt(sx, sz) === BIOME.water || sy < meta.waterY + 0.6 || Math.abs(sy - c.y) > 1.2) continue
      if (W.trees.some(tr => Math.hypot(tr.x - sx, tr.z - sz) < 2.5) || W.crystals.some(o => o !== c && Math.hypot(o.x - sx, o.z - sz) < 2.5)) continue
      pick = { tile: t.name, tx: t.tx, ty: t.ty, cx: c.x, cz: c.z, cy: c.y, s: c.s, sx, sz, sy, id: c.id }
    }
  }
}
// M446 s12 (edesk 1207-150148): this bare parse picked a seep at the first-wilds edge (-490,-445) where the game holds no seep and no
// stone at all: the pick is loneSeepNear's (the game's parse args, 8 m clear, level 6 m east), stood 5 m east of it, when it has one
{ const L = loneSeepNear(); if (L) pick = { tile: L.tile, tx: L.ox / 1000, ty: L.oz / 1000, cx: L.lx, cz: L.lz, cy: L.y, s: L.s, sx: L.lx + 5, sz: L.lz, sy: L.TW.heightAt(L.lx + 5, L.lz), id: L.id } }
if (!pick) { console.log('no small seep with clear ground found'); process.exit(1) }
const P = pick, TM = 1000
const wx = P.sx + P.tx * TM, wz = P.sz + P.ty * TM, cwx = P.cx + P.tx * TM, cwz = P.cz + P.ty * TM
const dx = cwx - wx, dz = cwz - wz, yaw = Math.atan2(-dx, -dz), pitch = -Math.atan2(P.sy + 1.6 - (P.cy + 0.55 * P.s), Math.hypot(dx, dz))
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const ctx = await br.createBrowserContext()   // fresh profile
const p = await ctx.newPage(); await p.setViewport({ width: 1000, height: 640 })
const clk = await installGameClock(p)
// M446 s14: armed by the check right before ONE reload, so the seed lands before the page reads the save (and only that once)
await p.evaluateOnNewDocument((t: string) => { if (sessionStorage.getItem('m6b-seed')) { sessionStorage.removeItem('m6b-seed'); localStorage.setItem('open.tutorial.v1', t) } }, JSON.stringify(seedTutAt('tour-otto')))
const errs: string[] = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
const seen: Record<string, unknown> = {}, res: Record<string, unknown> = { url, node: { tile: P.tile, id: P.id } }
const text = () => p.evaluate(() => (document.body?.innerText ?? '').replace(/\s*\n\s*/g, ' | ').slice(0, 1200)).catch(() => '?')
const shot = (n: string) => p.screenshot({ path: `${out}/${n}.png` }).catch(() => {})
const tapText = async (re: RegExp) => {
  const box = await p.evaluate((src: string) => {
    const rx = new RegExp(src, 'i'); let best: DOMRect | null = null, area = Infinity
    for (const e of document.querySelectorAll<HTMLElement>('button, a, [role="button"], div, span')) {
      const t = (e.innerText ?? '').trim(); if (!t || !rx.test(t) || t.length > 60) continue
      const r = e.getBoundingClientRect(); if (r.width < 4 || r.height < 4) continue
      if (r.width * r.height < area) { area = r.width * r.height; best = r }
    }
    return best && { x: best.x + best.width / 2, y: best.y + best.height / 2 }
  }, re.source)
  if (!box) return false
  await p.mouse.click(box.x, box.y); return true
}
// headless draws a frame only when asked (a screenshot); the aim, the channel and the arrival ride frames
const tick = async (n = 3, ms = 150) => { for (let i = 0; i < n; i++) { await p.screenshot({ path: `${out}/_tick.png`, clip: { x: 0, y: 0, width: 64, height: 64 } }).catch(() => {}); if (ms) await sleep(ms) } }
const A = <T,>(f: string) => p.evaluate((f: string) => (window as any).__ather[f]?.(), f) as Promise<T>
const readBag = () => p.evaluate(() => (JSON.parse(localStorage.getItem('open.inv.v1') ?? '{"slots":[]}').slots as ({ id: string; n: number } | null)[]).filter(Boolean).map(s => `${s!.id}x${s!.n}`))
const clickCanvas = async () => { const c = await p.$('canvas'); const bx = await c?.boundingBox(); if (bx) await p.mouse.click(bx.x + bx.width / 2, bx.y + bx.height / 2) }

// 1 · the door, the birth gate, the real BE BORN tap
await p.goto(`${url}/shimmer/open/ather?spine=0`, { waitUntil: 'load', timeout: 240000 })
await p.waitForFunction(() => !!(window as any).__ather?.state, { timeout: 240000 }); await sleep(4000)
seen.gate = await text()
res.born = await tapText(/^BE BORN/); await sleep(6000)
// M29 (11-19): the keeper creator ('Who are you?') follows the birth; a stranger takes the default with a real tap on Looks good
for (let i = 0; i < 20; i++) { const b = await p.$('[data-creator-done]'); if (b) { await b.click().then(() => passBirthKit(p)); await sleep(2500); break } await sleep(500) }
res.creatorPassed = !(await p.$('[data-creator-done]'))
await clickCanvas(); await sleep(1500)
seen.welcomeCard = await text(); await shot('1-welcome')
res.bagAtBirth = await readBag()
// 2 · the bag + journal a stranger can open (I, J)
await p.keyboard.press('KeyI'); await sleep(1500); seen.bagPanel = await text(); await shot('2-bag'); await p.keyboard.press('KeyI'); await sleep(600)
await p.keyboard.press('KeyJ'); await sleep(1500); seen.journal = await text(); await shot('3-journal'); await p.keyboard.press('KeyJ'); await sleep(600)
// 3 · M446 s14 (s13 proof, edesk 1207-153358: tools()=[] at the node, tutorial live, gifts=[]): M68 s3a keeps a live tutorial
// keeper's spike socket EMPTY until Otto lights it (glade-tutorial.ts › socketLit). So the stranger gets the spike the game's own
// way: the tutorial save as it stands when Otto's tour stop begins (tutorial-script.ts › seedTutAt('tour-otto'), the way
// glade-friends / m351 seed Greg's send), then the REAL talk: set down in front of Otto in the Glade, the prompt, a real E, every
// "And then?" clicked, his goodbye. PASS now also needs the Worn Spike lit by that talk.
res.tutBorn = await p.evaluate(() => { try { const t = JSON.parse(localStorage.getItem('open.tutorial.v1') ?? 'null'); return t && { live: t.live, gifts: t.gifts, heard: t.heard } } catch { return 'unreadable' } })
await p.evaluate(() => sessionStorage.setItem('m6b-seed', '1'))
await p.reload({ waitUntil: 'load', timeout: 240000 })
await p.waitForFunction(() => !!(window as any).__ather?.state, { timeout: 240000 }); await sleep(3000)
const J = (k: string, ...a: unknown[]) => p.evaluate((k: string, a: unknown[]) => (window as any).__ather[k]?.(...a), k, a)
const gw = (pred: () => Promise<boolean>, gameS: number) => waitFor(clk, async () => { await tick(1, 0); return pred() }, { gameS, minRealS: 5, capRealS: 300 })
res.tutSeeded = await p.evaluate(() => JSON.parse(localStorage.getItem('open.tutorial.v1') ?? 'null')?.heard)
if ((await J('zone')) !== 'glade') await J('travel', { kind: 'glade' })
res.inGlade = (await gw(async () => (await J('zone')) === 'glade' && !!(await p.evaluate(() => (window as any).__glade?.keepers)), 30)).ok
const otto = ((await p.evaluate(() => (window as any).__glade?.keepers ?? [])) as { id: string; x: number; z: number; yaw: number }[]).find(k => k.id === 'otto')
res.ottoTalk = []
if (otto) {
  const ox = otto.x + Math.sin(otto.yaw) * 2, oz = otto.z + Math.cos(otto.yaw) * 2
  for (let t = 0; t < 3; t++) {
    await completeWalk(p)   // a walkthrough card swallows keys: finish it with its own key, never Esc (M351 s3)
    await gladeAtVeil(p, J, ox, oz, Math.atan2(-(otto.x - ox), -(otto.z - oz)), 1500)
    if ((await gw(async () => { const n = await J('near') as { kind?: string; f?: string } | null; return n?.kind === 'friend' && n.f === 'otto' }, 8)).ok) break
  }
  seen.ottoPrompt = (await text()).match(/E · Otto/)?.[0] ?? null
  await veilDown(p); await p.keyboard.press('KeyE')
  for (let i = 0; i < 24; i++) {
    const opts = await gw(async () => (await p.$$('[data-talk-option]')).length > 0, 10)
    if (!opts.ok) break
    const labels = await p.$$eval('[data-talk-option]', es => es.map(e => (e.textContent ?? '').replace(/^\s*›\s*/, '').trim()))
    const bye = labels.indexOf(friendBye('otto')), more = labels.indexOf(ANSWERS.more), k = bye >= 0 ? bye : more
    if (k < 0) { (res.ottoTalk as string[]).push(`stuck on [${labels.join(' / ')}]`); break }
    ;(res.ottoTalk as string[]).push(labels[k])
    const els = await p.$$('[data-talk-option]'); await els[k].click(); await tick(2, 400)
    if (bye >= 0) break
  }
}
res.spike = (await J('tools') as Record<string, { toolId: string } | undefined>)?.prospecting?.toolId ?? null
res.tutAfterOtto = await p.evaluate(() => { const t = JSON.parse(localStorage.getItem('open.tutorial.v1') ?? 'null'); return t && { heard: t.heard, gifts: t.gifts } })
await shot('3b-after-otto')
// to the Wilds the way the game says: the Glade's gate (straight out while First Steps runs, else its fold map: lib/glade-gate.mts)
for (let i = 0; i < 3 && (await J('zone')) !== 'wilds'; i++) {
  const g = { x: -212, z: 212 }, sx = g.x + 2.4, sz = g.z - 0.4   // the Glade gate, as m351 / m251-newborn-walk stand at it
  await completeWalk(p); await gladeAtVeil(p, J, sx, sz, Math.atan2(-(g.x - sx), -(g.z - sz)), 1500)
  await gw(async () => /E · the gate/.test(await text()), 8)
  if (i === 0) seen.atGate = await text()
  await p.keyboard.press('KeyE'); res.travelTapped = (await gateToWilds(p)) || res.travelTapped
  if (i === 0) { seen.foldMap = await text(); await shot('4-foldmap') }
  await gw(async () => (await J('zone')) === 'wilds', 20)
}
if ((await A<string>('zone')) !== 'wilds') { console.log(JSON.stringify({ res, seen, errs }, null, 1)); console.log('FAIL (never reached the Wilds)'); await br.close(); process.exit(1) }
await sleep(4000); await clickCanvas(); await sleep(1500); await shot('4b-wilds-arrival')
// 4 · movement: to the node (tp + look at it); the tile streams in around the keeper
await p.evaluate((a) => { const x = (window as any).__ather; x.tp(a.wx, a.wz, a.yaw); x.look(a.yaw, a.pitch) }, { wx, wz, yaw, pitch })
let aimed: any = null
for (let i = 0; i < 40 && !aimed; i++) { await sleep(1500); await p.evaluate((a) => (window as any).__ather.look(a.yaw, a.pitch), { yaw, pitch }); await tick(3); aimed = await A('crystal') }
// M446 s12: the offline id is often not one the game holds: aim at the game's nearest small seep instead (s6 lib)
if (aimed?.id !== P.id) { const G = await aimGameNode(p, cwx, cwz, 'seep_s'); res.seepSwapped = G?.id ?? 'none held'; if (G) { P.id = G.id; aimed = await A('crystal') } }
res.aimed = aimed; res.stance = (await A<any>('stance'))?.kind
seen.hudAtNode = await text(); await shot('5-at-node'); res.lockAtNode = await p.evaluate(() => !!document.pointerLockElement)
// M446 s13 probe (edesk 1207-152822: locked, stowed, aimed, four clicks, chan() never began): M68 s3a keeps a LIVE tutorial keeper's
// spike socket empty until Otto lights it (rinsticks.ts › loadTools / glade-tutorial.ts › socketLit). Say what the newborn holds.
res.toolsAtNode = await p.evaluate(() => Object.keys((window as any).__ather.tools?.() ?? {})); res.tutAtNode = await p.evaluate(() => { try { const t = JSON.parse(localStorage.getItem('open.tutorial.v1') ?? 'null'); return t && { live: t.live, gifts: t.gifts, heard: t.heard } } catch { return 'unreadable' } })
// 5 · the player's own acts: stowed (hold R if not), then a real click on the node
if (res.stance !== 'stowed') { await p.keyboard.down('KeyR'); await sleep(1200); await tick(2); await p.keyboard.up('KeyR'); await sleep(500); res.stance = (await A<any>('stance'))?.kind; res.stowedByR = true; seen.hudAfterR = await text() }
// the crosshair stays where the aim left it (a swapped node was aimed by aimGameNode, not the offline yaw/pitch)
const aimAgain = async () => { if (res.seepSwapped === undefined) await p.evaluate((a) => (window as any).__ather.look(a.yaw, a.pitch), { yaw, pitch }) }
const minedId = (nid: string) => p.evaluate((id: string, k: string) => { const s = localStorage.getItem(k); return s === null ? null : Object.keys(JSON.parse(s)).includes(id) }, nid, WK('open.mined.v1'))
const mined = () => minedId(P.id)   // M446 s11: v2 key; null = absent (fails ===true loud)
const attempts: string[] = []
// M446 s13 (edesk 1207-151122: seep aimed, 'Click or E · prospect', four clicks, no work record at all): the game works a node only on a
// click while the pointer is LOCKED (page.tsx mousedown: !locked -> return), and a click on a node being worked LETS GO. So: lock
// first (a click on the canvas, as a player does), ONE click, then wait in GAME time for chan() to end (a 1-3 fps box gives the
// 3 game-second seep a tenth of a wall-clock wait); click again only when nothing is being worked and the node is not yet mined.
const lockNow = () => p.evaluate(() => !!document.pointerLockElement)
const lock = async () => { for (let i = 0; i < 4 && !(await lockNow()); i++) { await clickCanvas(); await tick(2) } return lockNow() }
const work = async (label: string, isMined: () => Promise<boolean | null>, aim: () => Promise<void>) => {
  const log: Record<string, unknown>[] = []
  for (let c = 0; c < 4 && !(await isMined()); c++) {
    const locked = await lock(); await aim(); await tick(3); if (c === 0) seen[`hudBefore_${label}`] = await text()
    await p.mouse.click(500, 320); attempts.push(`click ${label}`); await tick(2)
    if (c === 0) seen[`toastNow_${label}`] = (await text()).split(' | ').slice(-4).join(' | ')   // M446 s13: the word the click got, before it fades
    const began = await A<{ id: string } | null>('chan')
    const w = await waitFor(clk, async () => { await tick(1, 0); return !(await A('chan')) }, { gameS: 30, minRealS: 2, capRealS: 400 })
    log.push({ locked, began: began?.id ?? null, ended: w.ok, gameS: +w.gameS.toFixed(1), realS: +w.realS.toFixed(0) })
    if (c === 0) await shot(`6-burst-${label}`)
    seen[`toastAfter_${label}`] = await text(); await tick(2, 300)
  }
  return log
}
res.seepWork = await work('seep', async () => !!(await mined()), aimAgain)
// M446 s14 (edesk 1207-154210): a small seep grows back in ~2 real minutes (prospecting.ts save() drops the expired entry), so read
// its record HERE, while it is held, the way the stone's is read right after the stone; the end-of-run read is kept as info only
res.mined = await mined()
// the first prospecting XP opens the skills walkthrough block (walkthrough.ts W7 'Press "U" to open your skills'): it holds the
// pointer lock and every click until its own key is pressed, so the stranger does what the card says before the stone
res.walkAfterSeep = await completeWalk(p, { closeAfter: true })
await tick(4); await shot('7-after'); await collect(p, () => tick(1))   // M141: walk over what fell
// M446 s12: the stone (blankstone since M185 s3), the nearest the game holds to the seep, the same real click
const S = await aimGameNode(p, cwx, cwz, 'stone'); res.stone = S?.id ?? 'none held'
if (S) res.stoneWork = await work('stone', async () => !!(await minedId(S.id)), async () => {})
await tick(4); await shot('7b-after-stone'); await collect(p, () => tick(1))
res.stoneMined = S ? await minedId(S.id) : false
res.attempts = attempts; res.bag = await readBag(); res.minedAtEnd = await mined(); res.pageErrors = errs.slice(0, 3)
console.log(JSON.stringify({ res, seen }, null, 1))
const bag = res.bag as string[]
const pass = res.born === true && res.spike === 'worn_spike' && bag.some(x => x.startsWith('blankstone')) && bag.some(x => x.startsWith('raw_mana_shard')) && res.mined === true && res.stoneMined === true && errs.length === 0
console.log(pass ? 'PASS' : 'FAIL'); await br.close(); process.exit(pass ? 0 : 1)
