// BETA M72 = M251 s2b: THE SKIP PATH'S TWO TOOL QUESTS on prod (390x844 touch, anonymous fresh newborn, keyless).
// A newborn walks straight to the gate and downs the big one unasked; Chamomile thanks; back in the Glade:
//   1. the two quests appear (journal: tool-bonn + tool-otto beside First Steps), the director is on tool-bonn with ONE guide (the '!')
//   2. Bonn: the SIGNED skip lines in order (batch 11-28a § 3), the pruner handed + lit; still tool-bonn (the try step), still ONE guide
//   3. the first cut with it: her signed done line, the quest closes, tool-otto with ONE guide
//   4. Otto: the same with the spike and a stone; then the director moves on to home; both tools held; 0 page errors
//   npx tsx scripts/m72-skip-quests-check.mts [--url https://ather.games] [--out docs/looks/m72-2026-11-28]
import puppeteer, { type Page } from 'puppeteer-core'
import { veilDown, gladeAtVeil } from './lib/veil.mts'   // gladeAt = a full arrival (veil <= 6 s, keys ignored): wait it out, never a fixed settle
import { mkdirSync } from 'node:fs'
import { dismissStartCard } from './lib/start-card.mts'
import { aimAt } from './lib/aim.mts'
import { installGameClock, waitFor } from './lib/game-time.mts'   // M446 s22: the champion leg waits in GAME time (M487)
import { CHAMP2 } from '../src/app/shimmer/open/ather/champ2'   // M446 s22: champ2 body dims from the game's own dials (node-check's rule)
import { GLADE_LINES } from '../src/app/shimmer/open/ather/glade-tutorial-lines'
import { SETTLERS, SETTLEMENT, pickTarget } from '../src/app/shimmer/open/ather/first-settlement'
import { gladeKeepers } from '../src/app/shimmer/open/ather/glade-cluster'
import { setGladePeople } from '../src/app/shimmer/open/ather/glade-people'
import { SKIP_SCRIPT } from '../src/app/shimmer/open/ather/glade-friend-talk'
import { gladeNodes, withOttoStone, OTTO_STONE_ID } from '../src/app/shimmer/open/ather/glade-nodes'
import { parseGladeLayer } from '../src/app/shimmer/open/ather/glade-layer'
import { passBirthKit } from './lib/birth-kit.mts'   // M407: the kit after the look
import { learnLevel, nodeNameAt } from '../src/app/shimmer/open/ather/prospect-learn'
import { seedTutAt } from '../src/app/shimmer/open/ather/tutorial-script'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), out = flag('--out', 'docs/looks/m72-2026-11-28')
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms)), L = (id: string) => GLADE_LINES[id]?.text ?? `<${id}>`
let fails = 0
const ok = (c: unknown, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const poll = async (f: () => Promise<unknown>, ms = 60000) => { for (let t = 0; t < ms; t += 500) { if (await f().catch(() => false)) return true; await sleep(500) } return false }
const T0 = Date.now()
const layer = parseGladeLayer(await (await fetch(`${url}/shimmer/open/glade-edits`, { cache: 'no-store' })).json()); setGladePeople(layer.props)
// M446 s21 probe flags (defaults unchanged): --newborn = no skillTo (a TRUE fresh keeper, Prospecting 1) and no mana refills on Otto's
// leg; --otto-pick nearest = the crystal nearest Otto (the stone 'beside us' a player would try), not the check's pick
const SEED_SKIP = process.argv.includes('--seed-skip'), NEWBORN = process.argv.includes('--newborn'), OTTO_PICK = flag('--otto-pick', '')
const ottoAt = gladeKeepers().find(x => x.id === 'otto')
// M504: the game's own nodes = the layer + the level-1 stone it seeds beside Otto (glade-nodes.ts withOttoStone)
const nodes = withOttoStone(gladeNodes(layer.props ?? [], () => 0), ottoAt ?? null, () => 0)
const tree = nodes.trees.find(t => t.kind === 'goldwood') ?? nodes.trees[0], stone = OTTO_PICK === 'nearest' && ottoAt ? [...nodes.crystals].sort((a, b) => Math.hypot(a.x - ottoAt.x, a.z - ottoAt.z) - Math.hypot(b.x - ottoAt.x, b.z - ottoAt.z))[0] : (nodes.crystals.find(c => c.kind === 'raw') ?? nodes.crystals[0])
if (ottoAt) console.log(`glade crystals by distance from Otto: ${[...nodes.crystals].map(c => `${c.kind}@${Math.hypot(c.x - ottoAt.x, c.z - ottoAt.z).toFixed(1)}m(P${learnLevel(c.kind)}, a P1 keeper reads '${nodeNameAt(c.kind, 1)}')`).sort((a, b) => parseFloat(a.split('@')[1]) - parseFloat(b.split('@')[1])).join(' · ')}`)
console.log(`glade nodes: tree ${tree?.id}, stone ${stone?.id}`)
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'] })
const errs: string[] = []
let reached = 'start'
try {
  const p: Page = await (await br.createBrowserContext()).newPage()
  const clk = await installGameClock(p)
  await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  const A = (fn: string, ...args: unknown[]) => p.evaluate((f: string, a: unknown[]) => (window as any).__ather?.[f]?.(...a), fn, args)
  const frame = () => p.evaluate('new Promise(r => { let k = 3; (function t() { if (--k <= 0) r(0); else requestAnimationFrame(t) })() })')
  const tut = async () => p.evaluate(() => { const k = Object.keys(localStorage).find(x => x.endsWith('open.tutorial.v1')); return k ? JSON.parse(localStorage.getItem(k)!) : null }) as Promise<any>
  const tb = () => p.evaluate(() => (window as any).__tutBeat?.() ?? null) as Promise<{ on: boolean; beat: string | null; n: number; kind: string; guides: string[] } | null>
  const journal = () => p.evaluate(() => { const j = (window as any).__journal?.(); return j ? j.entries.filter((e: any) => !e.struck).map((e: any) => ({ id: e.id, title: e.title, note: e.note })) : [] }) as Promise<{ id: string; title: string; note: string }[]>
  const line = () => p.evaluate(() => { const b = document.querySelector('[data-talk-bubble]'); if (!b) return ''; const sc = b.querySelector('[data-talk-scene]')?.textContent ?? ''; return (b.firstElementChild?.textContent ?? '').slice(sc.length) }) as Promise<string>
  const scene = () => p.evaluate(() => document.querySelector('[data-talk-bubble] [data-talk-scene]')?.textContent ?? '') as Promise<string>
  const opts = () => p.evaluate(() => [...document.querySelectorAll('[data-talk-option]')].map(e => (e.textContent ?? '').trim())) as Promise<string[]>
  const pick = async () => { await p.evaluate(() => (document.querySelector('[data-talk-option]') as HTMLElement | null)?.click()); await sleep(700) }
  const says = () => p.evaluate(() => [...document.querySelectorAll<HTMLElement>('[data-say]')].map(e => (e.textContent ?? '').trim())) as Promise<string[]>
  const zone = (z: string, ms = 120000) => poll(async () => (await A('zone')) === z, ms)
  /** the director's beat + the guides that actually drew (each guide reports itself) */
  const oneGuide = async (tag: string, want: string, ms = 15000) => {
    await poll(async () => (await tb())?.beat === want, ms); await sleep(1800)
    const r = await tb(), got = [...(r?.guides ?? [])].sort().join(',')
    ok(r?.beat === want && r.kind === 'bang' && got === 'bang,compass', `${tag}: beat ${r?.n} ${r?.beat} (want ${want}), guides drawn [${got}] = exactly the one '!' (+ its compass glare, M350 12-01; m251-director KIND_SET)`)
    await p.screenshot({ path: `${out}/${tag}.png` }).catch(() => {})
    return r
  }
  // ── born ──
  await p.goto(`${url}/shimmer/open/ather?hour=13&spine=0`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!(window as any).__ather?.state, { timeout: 240000 })
  // M501 s4 (learn the trade): a fresh keeper knows only Prospecting-1 kinds; this check's keeper knows them all (M446 s20)
  if (!NEWBORN) await p.evaluate(() => (window as any).__ather.skillTo?.('prospecting', 30))
  await poll(() => p.evaluate(() => !!document.querySelector('[data-panel="birth"]')), 90000)
  for (let k = 0; k < 3 && !(await p.$('[data-creator-done]')); k++) { await p.evaluate(() => { let b: HTMLElement | null = null; for (const e of document.querySelectorAll<HTMLElement>('button, a, [role="button"]')) if (/^BE BORN/i.test((e.innerText ?? '').trim())) b = e; b?.click() }); await poll(() => p.evaluate(() => !!document.querySelector('[data-creator-done]')), 30000) }
  await (await p.$('[data-creator-done]'))?.click().then(() => passBirthKit(p))
  await sleep(1500); try { await dismissStartCard(p) } catch (e) { console.log('start card:', String(e).slice(0, 120)) }
  ok(await zone('glade', 60000), 'born in the Glade'); await sleep(2500); reached = 'born'
  const t0 = await tut(); ok(t0?.live && !t0.greg.welcome && t0.gifts.length === 0, `a fresh newborn (gifts [${t0?.gifts}])`)
  // --seed-skip (probe): the game's own skip-path seed (seedTutAt 'tool-bonn' = back from Chamomile's thanks, no tour) written over
  // this newborn's save + a reload, instead of the Wilds run (12-08 the champion leg times out on the EliteDesk, 2 of 2)
  if (SEED_SKIP) {
    const seeded = seedTutAt('tool-bonn')
    await p.evaluate((sd: string) => { const k = Object.keys(localStorage).find(x => x.endsWith('open.tutorial.v1')); if (!k) throw new Error('no tut key'); localStorage.setItem(k, JSON.stringify({ ...JSON.parse(localStorage.getItem(k)!), ...JSON.parse(sd) })) }, JSON.stringify(seeded))
    await p.reload({ waitUntil: 'load', timeout: 240000 }); await p.waitForFunction(() => !!(window as any).__ather?.state, { timeout: 240000 })
    await sleep(1500); try { await dismissStartCard(p) } catch {}
    ok(await zone('glade', 60000), 'seeded skipper back in the Glade'); await sleep(3000); reached = 'thanked'
  } else {
  // ── straight to the gate (no Greg, no tour) ──
  { const gt = { x: -212, z: 212 }, sx = gt.x + 2.4, sz = gt.z - 0.4; await veilDown(p); await A('gladeAt', sx, sz, Math.atan2(-(gt.x - sx), -(gt.z - sz)))
    await poll(() => p.evaluate(() => /E · the gate/.test(document.body.innerText)), 15000); await p.keyboard.press('KeyE') }
  ok(await zone('wilds'), 'straight through the gate: the Wilds'); await poll(() => p.evaluate(() => (window as any).__settlement?.()?.y != null), 60000); await sleep(2500); reached = 'wilds'
  // ── the big one, unasked (the M146 B path) ──
  const near = pickTarget((await A('nodes')) as any[])!
  await p.evaluate((x, z) => (window as any).__ather.tp(x, z + 18, 0), near.x, near.z)
  ok((await waitFor(clk, () => p.evaluate(() => !!(window as any).__ather.combat().champ), { gameS: 20, capRealS: 420 })).ok, 'its champion wakes')
  await waitFor(clk, () => p.evaluate(() => (window as any).__ather.combat().champ?.state !== 'rise'), { gameS: 20, capRealS: 420 })
  // ★ M446 s22 (edesk 12-08, 2 of 2 timed out here): the default champion is champ2 since 2c0af3f02 (Alex 12-07, M357/M358): a bar
  // break = a stagger / tear free, NEVER 'submerge', so the old wait (until state === 'submerge') could not end. node-check's s15 rule:
  // drop it to 1 hp and fire real rounds at its chest (champ2 dims) until the bar ticks over, or it is gone on the last bar. GAME time.
  const breakIt = async (from: number) => {
    await p.evaluate(() => { const c = (window as any).__ather.combat(); c.keeper.hp = c.keeper.maxHp; const ch = c.champ; ch.hp = 1; if (!ch.tearing) { ch.state = 'recover'; ch.t = 30 } })
    const r = await waitFor(clk, () => p.evaluate((from: number, D: any) => {
      const c = (window as any).__ather.combat(), ch = c.champ
      if (!ch || ch.bar > from) return true
      c.keeper.hp = c.keeper.maxHp; c.keeper.sinceShot = 99; c.keeper.ammo = 12; c.keeper.reloading = 0; c.keeper.bloom = 0; if (ch.hp > 1) ch.hp = 1
      const d = ch.root === 0 ? D.loose : D.rooted, fx = Math.sin(ch.yaw), fz = Math.cos(ch.yaw)
      const a = c.champ2 || ch.root !== undefined ? { x: ch.x + fx * d.bodyZ, y: ch.y + d.bodyY, z: ch.z + fz * d.bodyZ } : { x: ch.x, y: ch.y + 1.7, z: ch.z }
      c.rounds.push({ x: a.x, y: a.y, z: a.z + 6, vx: 0, vy: 0, vz: -40, life: 1, dmg: 10, crit: 16 })
      return false
    }, from, { rooted: { bodyY: CHAMP2.bodyY, bodyZ: CHAMP2.bodyZ }, loose: CHAMP2.loose }), { gameS: 40, capRealS: 420, pollMs: 400 })
    if (!r.ok) {
      const ch = await p.evaluate(() => { const c = (window as any).__ather.combat(), ch = c.champ; return ch && { state: ch.state, hp: ch.hp, bar: ch.bar, root: ch.root, tearing: ch.tearing } })
      throw new Error(`champion bar ${from} never broke (${r.gameS.toFixed(1)} game s; ${JSON.stringify(ch)})`)
    }
  }
  // between bars: let the break play out (torn free, the stagger run down), in game time
  const settle = () => waitFor(clk, () => p.evaluate(() => { const ch = (window as any).__ather.combat().champ
    return !ch || (ch.state !== 'submerge' && ch.root !== 1 && !ch.tearing && ch.state !== 'recover') }), { gameS: 30, capRealS: 420 })
  await breakIt(0); await settle()
  await breakIt(1); await settle()
  await breakIt(2)
  ok((await waitFor(clk, async () => (await tut())?.m70 === 'down', { gameS: 20, capRealS: 300 })).ok, 'the big one down, nobody asked (m70 down)'); reached = 'down'
  // ── Chamomile thanks ──
  await p.evaluate((x, z) => (window as any).__ather.tp(x, z, 0), SETTLEMENT.x + 3, SETTLEMENT.z + 3); await sleep(3000)
  { const s = SETTLERS.find(x => x.id === 'chamomile')!, px = s.x + Math.sin(s.yaw) * 2.2, pz = s.z + Math.cos(s.yaw) * 2.2
    for (let tr = 0; tr < 4; tr++) { await p.evaluate((x, z, y) => { const g = (window as any).__ather; g.tp(x, z, y); g.look?.(y, -Math.atan2(0.8, 2.2)) }, px, pz, Math.atan2(px - s.x, pz - s.z)); await sleep(1800); await p.keyboard.press('KeyE'); if (await poll(async () => (await opts()).length > 0, 6000)) { for (let i = 0; i < 16 && (await opts()).length; i++) await pick(); break } } }
  if ((await opts()).length || await A('panel')) await p.keyboard.press('Escape'); await sleep(600)   // never an Esc with nothing open (= Options)
  ok(await poll(async () => (await tut())?.m70 === 'thanked', 10000), 'Chamomile thanks (m70 thanked)'); reached = 'thanked'
  const tw = await tut(); ok(!tw.gifts.includes('pruner') && !tw.gifts.includes('spike'), `no tool yet (gifts [${tw.gifts}])`)
  // ── home to the Glade: the two quests ──
  await A('travel', { kind: 'glade' }); ok(await zone('glade'), 'back in the Glade'); await sleep(3000)
  }
  const j1 = await journal()
  ok(j1.some(e => e.id === 'tool-bonn' && e.note === L('quest.b1.skip.bonn')) && j1.some(e => e.id === 'tool-otto' && e.note === L('quest.b1.skip.otto')), `the two quests appear in the journal, signed steps (${j1.map(e => `${e.id}:${e.title}`).join(' | ')})`)
  await oneGuide('01-tool-bonn', 'tool-bonn'); reached = 'tool-bonn'
  // ── Bonn ──
  const walkTo = async (id: string) => { const f = gladeKeepers().find(x => x.id === id)!; const x = f.x + Math.sin(f.yaw) * 1.8, z = f.z + Math.cos(f.yaw) * 1.8, yaw = Math.atan2(-(f.x - x), -(f.z - z)); await gladeAtVeil(p, A, x, z, yaw, 1500); await A('look', yaw, -0.15); await sleep(1200) }
  const talkTo = async (id: string) => {
    for (let tr = 0; tr < 4; tr++) { await walkTo(id); await p.keyboard.press('KeyE'); if (await poll(async () => (await opts()).length > 0, 5000)) break }
    const ls: string[] = [], sc: string[] = []
    for (let i = 0; i < 12 && (await opts()).length; i++) { await poll(async () => !!(await line()), 4000); ls.push(await line()); sc.push(await scene()); if (i === 0) await p.screenshot({ path: `${out}/talk-${id}-${ls.length}.png` }).catch(() => {}); await pick() }
    // M72: Esc only while a talk/panel is still up. With nothing open, Esc (mouse free in headless) opens Options, which
    // rightly holds every channel at 0% (11-28 run: Otto's stone "stalled" 120 s under the Options menu)
    if ((await opts()).length || await A('panel')) await p.keyboard.press('Escape'); await sleep(800)
    return { ls, sc }
  }
  /** M501 s4: an unidentified node asks first; the probe logs the ask and takes 'Start anyway' (the primary, last button) */
  const askOk = async (f: string) => {
    const t = await p.evaluate(() => { const e = document.querySelector('[data-panel="nodeask"]'); if (!e) return null; const q = e.querySelector('[data-node-ask]'); const r = { text: (q?.textContent ?? '').trim(), unknown: q?.getAttribute('data-unknown') === '1' }; const bs = e.querySelectorAll<HTMLElement>('button'); bs[bs.length - 1]?.click(); return r }) as { text: string; unknown: boolean } | null
    if (t) console.log(`   ${f}: node asks first (unknown ${t.unknown}): "${t.text}" -> Start anyway`)
    return !!t
  }
  const work = async (node: 'tree' | 'crystal', n: { id: string; x: number; z: number }, f: 'bonn' | 'otto') => {
    if (node === 'crystal') console.log(`   ${f}: working ${n.id} (${(n as any).kind}) at Prospecting ${await A('skillTo', 'prospecting', 0)} mana ${await A('mana')}`)
    const h = node === 'tree' ? 1.2 : 0.5, aimed = async () => node === 'tree' ? (await A('aim')) === n.id : ((await A('crystal')) as { id: string } | null)?.id === n.id
    let on = false
    const menu = () => p.evaluate(() => !!document.querySelector('[data-panel="options"]')) as Promise<boolean>
    ok(!(await menu()), `${f}: no Options menu over the work`)
    for (let k = 0; k < 4 && !on; k++) {
      if (!(NEWBORN && f === 'otto')) await A('setMana', 100); await gladeAtVeil(p, A, n.x, n.z + 4.5, 0, 2500)
      for (let i = 0; i < 12 && !(await aimed()); i++) { await aimAt(p, n.x, n.z, h); await frame(); await sleep(300) }
      if (!(await aimed())) continue
      await A(node === 'tree' ? 'prune' : 'mine')
      if (await askOk(f)) await sleep(300)
      on = await poll(async () => !!(await A('chan')), 6000)
    }
    if (node === 'crystal') console.log(`   ${f}: the aimed node reads '${await A('crystalName')}'`)
    ok(on, `${f}: the ${node} ${n.id} worked with the new tool (stance ${JSON.stringify(await A('stance'))})`)
    const doneLine = `${f === 'bonn' ? 'Bonn' : 'Otto'}: ${L(`${f}.b1.skip.done`)}`
    let heard = false
    let tick = 0, lastSay = ''
    const closed = await poll(async () => {
      if (!(NEWBORN && f === 'otto')) await A('setMana', 100); const sy = await says(); if (sy.some(s => s.includes(doneLine))) heard = true
      if ((await tut())?.skip?.[f] === 'done') return true
      const ch = await A('chan') as { id: string; done: number } | null
      if (sy.join(' / ') !== lastSay) { lastSay = sy.join(' / '); console.log(`   says: ${lastSay.slice(0, 200)}`) }
      if (++tick % 10 === 0) console.log(`   ${f} wait ${tick / 2}s: mana ${await A('mana')} chan ${JSON.stringify(ch)} gather ${JSON.stringify(await A('gather'))} panel ${JSON.stringify(await A('panel'))} talk ${(await opts()).length} cut ${await p.evaluate(() => !!document.querySelector('[data-cutscene]'))} options ${await menu()} vis ${await p.evaluate(() => document.visibilityState)}`)
      if (!ch && tick % 6 === 0) { for (let i = 0; i < 6 && !(await aimed()); i++) { await aimAt(p, n.x, n.z, h); await frame(); await sleep(200) } await A(node === 'tree' ? 'prune' : 'mine'); await askOk(f) }   // let go early (a toast says why): work it again
      return false
    }, 120000)
    if (!heard) heard = await poll(async () => (await says()).some(s => s.includes(doneLine)), 3000)
    ok(closed, `${f}: the first ${node === 'tree' ? 'cut' : 'break'} closes the quest (skip.${f} done)`)
    ok(heard, `${f}: says the signed done line "${doneLine}"`)
    await p.screenshot({ path: `${out}/${f}-done.png` }).catch(() => {})
  }
  const b = await talkTo('bonn')
  ok(b.ls.join('|') === SKIP_SCRIPT.bonn.map(L).join('|'), `Bonn: the signed skip lines in order (${b.ls.length}/${SKIP_SCRIPT.bonn.length})${b.ls.join('|') === SKIP_SCRIPT.bonn.map(L).join('|') ? '' : ' ' + b.ls.join(' | ')}`)
  ok(b.sc.includes(L('bonn.b1.skip.gift.scene')), 'Bonn: the hand-over carries the signed scene')
  const tb1 = await tut(); ok(tb1.gifts.includes('pruner') && !!((await A('tools')) as any)?.forestry, `the pruner handed and lit (gifts [${tb1.gifts}])`)
  await oneGuide('02-tool-bonn-try', 'tool-bonn'); reached = 'bonn-gift'
  if (tree) await work('tree', tree, 'bonn'); else ok(false, 'no Glade tree in the live layer')
  await oneGuide('03-tool-otto', 'tool-otto'); reached = 'tool-otto'
  // ── Otto ──
  const o = await talkTo('otto')
  ok(o.ls.join('|') === SKIP_SCRIPT.otto.map(L).join('|'), `Otto: the signed skip lines in order (${o.ls.length}/${SKIP_SCRIPT.otto.length})${o.ls.join('|') === SKIP_SCRIPT.otto.map(L).join('|') ? '' : ' ' + o.ls.join(' | ')}`)
  ok(o.sc.includes(L('otto.b1.skip.gift.scene')), 'Otto: the hand-over carries the signed scene')
  const to1 = await tut(); ok(to1.gifts.includes('spike') && !!((await A('tools')) as any)?.prospecting, `the spike handed and lit (gifts [${to1.gifts}])`)
  const tryG = await oneGuide('04-tool-otto-try', 'tool-otto') as any, ost = nodes.crystals.find(c => c.id === OTTO_STONE_ID)
  // M504 (Alex RULED 12-08): the try step's '!' stands on the level-1 stone beside Otto, not on Otto
  ok(!!ost && !!tryG?.spot && Math.hypot(tryG.spot.x - ost.x, tryG.spot.z - ost.z) < 0.5, `M504: Otto's try '!' is on his stone (spot ${JSON.stringify(tryG?.spot)}, stone ${ost ? `${ost.x.toFixed(1)},${ost.z.toFixed(1)}` : '-'})`)
  const jT = (await p.evaluate(() => (window as any).__journal?.()?.entries?.find((e: any) => e.id === 'tool-otto')?.where ?? null)) as { x: number; z: number } | null
  ok(!!ost && !!jT && Math.hypot(jT.x - ost.x, jT.z - ost.z) < 0.5, `M504: the journal's compass on the stone (${JSON.stringify(jT)})`)
  if (stone) await work('crystal', stone, 'otto'); else ok(false, 'no Glade stone in the live layer')
  ok(await poll(async () => (await tb())?.beat === 'home', 10000), `then home to Greg (beat ${(await tb())?.beat})`); reached = 'home'
  const tz = await tut(), tools = (await A('tools')) as any
  ok(tz.gifts.includes('pruner') && tz.gifts.includes('spike') && !!tools?.forestry && !!tools?.prospecting, 'the newborn ends with both tools')
  ok(!(await journal()).some(e => e.id.startsWith('tool-')), 'both quests leave the journal')
  await p.screenshot({ path: `${out}/05-home.png` }).catch(() => {})
} catch (e) { fails++; console.log('STOPPED:', String(e).slice(0, 300)) } finally { await br.close() }
ok(errs.length === 0, `page errors ${errs.length} ${errs.slice(0, 3).join(' | ')}`)
console.log(`reached: ${reached} · ${fails ? `FAIL ${fails}` : 'PASS'} · ${Math.round((Date.now() - T0) / 1000)} s`); process.exit(fails ? 1 : 0)
