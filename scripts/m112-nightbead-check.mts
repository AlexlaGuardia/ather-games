// ── BETA M112 NIGHTBEAD = MANA: WILD VINES + NIGHTBEAD JAM (Magii #20554/#20557 RULED-AFK 074b3c2), DESKTOP 1280x800, OWNER ──
// EliteDesk only (leg W renders the Wilds):   tools/edesk-check.sh scripts/m112-nightbead-check.mts [--url ...] [--out ...]
// Two legs, each its own browser (m261's lesson: a Wilds leg then a garden leg in one process never reached a working station):
//  W. the Wilds: a wild NIGHTBEAD vine patch (forage.ts nightbeadSpots, id fn:...) stands in the WOODS under canopy (biome woods,
//     canopyAt >= NIGHTBEAD_CANOPY, read in the page); E at it -> +2 Nightbead (save id dewdrop) in the bag, the spot reads picked.
//  J. the garden: a Cauldron Nook lists Nightbead Jam; with no Shard Salt it is refused; with the salt, Make spends 3 Nightbeads + 1
//     salt -> +1 Nightbead Jam. The Jam in hand, E on a bloomed fox (Steep 2/10 Water): her Steep 2 -> 2 + Mana slots (all Mana),
//     bond 0 -> the Jam's bond. 0 page errors.
// RED before M112 dist-nightbead: no fn: spot exists (W) and the Nook lists no jam row (J).
//   npx tsx scripts/m112-nightbead-check.mts [--leg w|j] [--url https://ather.games] [--out docs/looks/m112-nightbead-2026-11-30]
import puppeteer from 'puppeteer-core'
import { existsSync, mkdirSync, readFileSync } from 'fs'
import { BLOOM_MS } from '../src/app/shimmer/open/ather/spirit-seeds'
import { NIGHTBEAD_CANOPY, type IndexTile } from '../src/app/shimmer/open/ather/forage'
import { NIGHTBEAD_JAM, preserveOf } from '../src/app/shimmer/open/ather/infusions'
import { aimAt } from './lib/aim.mts'
import { dismissStartCard } from './lib/start-card.mts'
import { WILDS_DIR } from './lib/wilds-data.mts'   // M446: the live (v2) Wilds data root
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const leg = flag('--leg', '')
if (!leg) {
  const { spawnSync } = await import('child_process'); let rc = 0
  for (const l of ['w', 'j']) rc = spawnSync(process.argv[0], [...process.execArgv, ...process.argv.slice(1), '--leg', l], { stdio: 'inherit' }).status ? 1 : rc
  console.log(rc ? 'FAIL (a leg failed)' : 'M112 NIGHTBEAD ALL PASS'); process.exit(rc)
}
const url = flag('--url', 'https://ather.games'), out = flag('--out', 'docs/looks/m112-nightbead-2026-11-30')
mkdirSync(out, { recursive: true })
const KEY = process.env.OWNER_KEY || (existsSync('.env') ? /OWNER_KEY=(.+)/.exec(readFileSync('.env', 'utf8'))?.[1]?.trim() : undefined)
if (!KEY) { console.error('no OWNER_KEY (env or .env)'); process.exit(2) }
const P = { x: -130, z: 102.5 }, KEEP = { x: P.x - 1.5, z: P.z + 2.5 }
const PLANTER = { id: 'vx-m112n', item: 'spirit_planter', x: P.x, z: P.z, q: 0, placedAt: 1 }
const NOOK = { id: 'm112n-nook', item: 'alc_mixer', x: P.x + 5, z: P.z - 4, q: 0, placedAt: 1 }, CRUSHER = { id: 'm112n-crusher', item: 'alc_mortar', x: P.x + 9, z: P.z - 4, q: 0, placedAt: 1 }
const JAM = preserveOf(NIGHTBEAD_JAM)!
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} [${leg}] ${m}`); if (!c) fails++ }
const br = await puppeteer.launch({ protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
try {
  const p = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 1280, height: 800 })
  const errs: string[] = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.goto(`${new URL(url).origin}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(() => {})
  await p.goto(`${new URL(url).origin}/api/owner`, { waitUntil: 'load', timeout: 60000 })
  if (!await p.evaluate(() => fetch('/api/owner', { cache: 'no-store' }).then(r => r.json()).then(d => !!d.owner))) { ok(false, 'owner cookie took'); process.exit(1) }
  await p.evaluateOnNewDocument((at: number, pieces: unknown, jam: boolean) => {
    if (sessionStorage.getItem('m112n')) return; sessionStorage.setItem('m112n', '1')
    localStorage.setItem('ather:shimmer:birthRune', 'star')
    const slots: unknown[] = Array(32).fill(null)
    const put: [number, string, number][] = jam ? [[1, 'waymark', 12], [9, 'dewdrop', 4], [20, 'raw_mana_shard', 1]] : [[1, 'waymark', 12]]
    for (const [k, id, n] of put) slots[k] = { id, n }
    localStorage.setItem('open.inv.v1', JSON.stringify({ v: 1, slots, gifts: ['bait1'] }))
    localStorage.setItem('open.works.v1', JSON.stringify({ v: 1, rooms: [], chests: [], pieces: jam ? pieces : [] }))
    localStorage.setItem('ather.grimoire.v1', JSON.stringify({ v: 1, pages: [{ species: 'fox', stage: 'seen', at: 1 }], pots: { 'vx-m112n': { seed: 'mana_seed_fox', at, bloomed: true, meals: ['water', 'water'] } }, met: [] }))
    localStorage.setItem('ather.spiritParty.v1', JSON.stringify(['vx-m112n']))
    localStorage.removeItem('ather.forage.v1')
  }, Date.now() - BLOOM_MS - 60000, [PLANTER, NOOK, CRUSHER], leg === 'j')
  const read = (k: string) => p.evaluate(key => JSON.parse(localStorage.getItem(key) ?? 'null'), k)
  const bag = async () => { const r: Record<string, number> = {}; for (const s of ((await read('open.inv.v1'))?.slots ?? []) as ({ id: string; n: number } | null)[]) if (s) r[s.id] = (r[s.id] ?? 0) + s.n; return r }
  const shot = async (n: string) => { try { await p.screenshot({ path: `${out}/${n}.png` }) } catch { /* slow frame */ } }
  const click = async (sel: string) => { const b = await p.evaluate(s => { const e = document.querySelector<HTMLElement>(s); if (!e) return null; e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 } }, sel); if (!b) return false; await p.mouse.click(b.x, b.y); return true }
  const poll = async (fn: () => Promise<boolean>, ms = 60000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await fn().catch(() => false)) return true; await sleep(500) } return false }
  const A = (k: string, ...a: unknown[]) => p.evaluate((k: string, a: unknown[]) => { const f = (window as any).__ather?.[k]; return typeof f === 'function' ? f(...a) : null }, k, a)
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=14&spirits=3d`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!(window as any).__ather?.state, { timeout: 240000 }); await sleep(2500)
  try { await dismissStartCard(p) } catch { /* best effort */ }

  if (leg === 'w') {
    // ── W. the Wilds: walk the woodland squares until a loaded tile shows a wild Nightbead vine
    const idx = JSON.parse(readFileSync(WILDS_DIR + 'tiles.json', 'utf8')) as { tiles: IndexTile[] }
    const woods = idx.tiles.flatMap(t => t.nodes.filter(n => n.zone === 'thicket' || n.zone === 'trails').map(n => ({ x: t.tx * 1000 - 500 + n.i * 200 + 100, z: t.ty * 1000 - 500 + n.j * 200 + 100 })))
    let f: { id: string; x: number; z: number } | null = null
    for (const s of woods.filter((_, i) => i % 5 === 0).slice(0, 6)) {
      await A('wmGoto', s.x, s.z)
      await poll(async () => (await A('zone')) === 'wilds' && (((await A('forageAll')) as any[]) ?? []).some(x => x.kind === 'nightbead'), 60000)
      const st = await A('state') as any, sx = st?.px ?? st?.x ?? s.x, sz = st?.pz ?? st?.z ?? s.z
      const nb = (((await A('forageAll')) as any[]) ?? []).filter(x => x.kind === 'nightbead').sort((a, b) => Math.hypot(a.x - sx, a.z - sz) - Math.hypot(b.x - sx, b.z - sz))
      console.log(`   woods square ${s.x},${s.z}: ${nb.length} nightbead spots loaded`)
      if (nb.length) { f = nb[0]; break }
    }
    ok(!!f && /^fn:/.test(f.id), `W1 a wild Nightbead vine in the Wilds (${f?.id})`)
    if (f) {
      await A('tp', f.x + 1.7, f.z, 0); await sleep(2500)
      await poll(async () => Number.isFinite(await A('ground', f!.x, f!.z) as number), 20000)
      const near = ((await A('forage', 60)) as any[]).find(x => x.id === f!.id)
      ok(!!near && !near.picked, `W2 the spot stands near the keeper, unpicked (d ${near?.d?.toFixed?.(1)})`)
      const b0 = (await bag()).dewdrop ?? 0
      let pressed = false
      for (let t = 0; t < 3 && !pressed; t++) {
        const st = await A('state') as any, sx = st.px ?? st.x, sz = st.pz ?? st.z, d = Math.hypot(f.x - sx, f.z - sz)
        if (d > 2.2 || d < 1.2) { const ux = (sx - f.x) / (d || 1), uz = (sz - f.z) / (d || 1); await A('tp', f.x + ux * 1.7, f.z + uz * 1.7, 0); await sleep(1500) }
        await aimAt(p, f.x, f.z, 0.1, 2)
        if (await poll(async () => (await A('near') as any)?.kind === 'forage', 6000)) {
          // the HUD prompt is set on a 0.12 s game tick + a React commit, so on a slow Wilds frame it lags `near` by a beat:
          // read it like J5's aimHer does (a few 200 ms reads while she is still on the vine), not one read at the instant near flips
          let pr = ''
          for (let j = 0; j < 15; j++) {
            const r = await p.evaluate(() => ({ on: (window as any).__ather.near()?.kind === 'forage', pr: [...document.querySelectorAll('[data-prompt-line]')].map(e => e.textContent ?? '').join(' | ') }))
            pr = r.pr
            if (/E · pick Nightbead/.test(pr) || !r.on) break
            await sleep(200)
          }
          if (!/E · pick Nightbead/.test(pr)) console.log('   W3 diag:', JSON.stringify(await p.evaluate(() => ({ near: (window as any).__ather.near(), hud: !!document.querySelector('[data-hud="prompt"]'), panel: !!document.querySelector('[role="dialog"]') }))).slice(0, 400))
          ok(/E · pick Nightbead/.test(pr), `W3 the prompt over the vine (${pr})`)
          await shot('w-0-vine'); await p.keyboard.press('e'); await sleep(1200); pressed = true
        }
      }
      const got = await poll(async () => ((await bag()).dewdrop ?? 0) === b0 + 2, 8000)
      ok(pressed && got, `W4 E at the vine: Nightbead ${b0} -> ${(await bag()).dewdrop ?? 0} (+2)`)
      const st = ((await A('forage', 60)) as any[]).find(x => x.id === f!.id)
      ok(!!st?.picked, 'W5 the vine reads picked (the beads are gone)')
      await shot('w-1-picked')
    }
    console.log(`   (vines grow where biome = woods and canopy >= ${NIGHTBEAD_CANOPY})`)
  } else {
    // ── J. the Cauldron Nook: Nightbead Jam, the salt, then feed her
    await p.evaluate((x, z) => (window as any).__ather.tp(x, z, 0), NOOK.x, NOOK.z + 1.3); await sleep(2000)
    await aimAt(p, NOOK.x, NOOK.z, 0.5); await p.keyboard.press('e'); await sleep(1200)
    const rows = () => p.evaluate(() => [...document.querySelectorAll('[data-panel="alchemy"] [data-infusion]')].map(e => ({ k: e.getAttribute('data-infusion'), can: e.getAttribute('data-can'), t: (e as HTMLElement).innerText.replace(/\s+/g, ' ') })))
    let r = (await rows()).find(x => x.k === NIGHTBEAD_JAM)
    ok(!!r && /Nightbead Jam/.test(r.t) && /3 Nightbead/.test(r.t) && /Shard Salt/.test(r.t), `J1 the Nook lists Nightbead Jam: 3 Nightbead + 1 Shard Salt (${r?.t})`)
    ok(r?.can === '0', `J2 no Shard Salt: the Jam is refused (can ${r?.can})`)
    await shot('j-0-nook-nosalt')
    await p.keyboard.press('Escape'); await sleep(500)
    // grind the shard into Shard Salt at the Crusher Table (m279's path), then back to the Nook
    await p.evaluate((x, z) => (window as any).__ather.tp(x, z, 0), CRUSHER.x, CRUSHER.z + 1.3); await sleep(2000)
    await aimAt(p, CRUSHER.x, CRUSHER.z, 0.5); await p.keyboard.press('e'); await sleep(1200)
    await click('[data-infusion="shard_salt"] [data-act="infusion-make"] button'); await sleep(900)
    ok(((await bag()).shard_salt ?? 0) === 2, `J2b the Crusher grinds the shard: Shard Salt ${(await bag()).shard_salt ?? 0}`)
    await p.keyboard.press('Escape'); await sleep(600)
    await p.evaluate((x, z) => (window as any).__ather.tp(x, z, 0), NOOK.x, NOOK.z + 1.3); await sleep(2000)
    await aimAt(p, NOOK.x, NOOK.z, 0.5); await p.keyboard.press('e'); await sleep(1200)
    r = (await rows()).find(x => x.k === NIGHTBEAD_JAM)
    ok(r?.can === '1', `J3 with the salt the Jam is makeable (${r?.t})`)
    const b0 = await bag()
    await click(`[data-infusion="${NIGHTBEAD_JAM}"] [data-act="infusion-make"] button`); await sleep(900)
    const b1 = await bag()
    ok((b1[NIGHTBEAD_JAM] ?? 0) === 1 && (b0.dewdrop ?? 0) - (b1.dewdrop ?? 0) === 3 && (b0.shard_salt ?? 0) - (b1.shard_salt ?? 0) === 1, `J4 Make: +1 Nightbead Jam, -3 Nightbead (${b0.dewdrop} -> ${b1.dewdrop}), -1 salt (${b0.shard_salt} -> ${b1.shard_salt})`)
    await shot('j-1-made')
    await p.keyboard.press('Escape'); await sleep(600)
    // feed her: the Jam to the hand (slot 1), E with the pick on her
    const slot = ((await read('open.inv.v1'))?.slots ?? []).findIndex((s: any) => s?.id === NIGHTBEAD_JAM)
    if (slot !== 0) await p.evaluate((k: number) => { const v = JSON.parse(localStorage.getItem('open.inv.v1')!); const t = v.slots[0]; v.slots[0] = v.slots[k]; v.slots[k] = t; localStorage.setItem('open.inv.v1', JSON.stringify(v)) }, slot)
    if (slot !== 0) { await p.goto(`${url}/shimmer/open/ather?spine=0&hour=14&spirits=3d`, { waitUntil: 'load', timeout: 240000 }); await p.waitForFunction(() => !!(window as any).__ather?.state, { timeout: 240000 }); await sleep(2500); try { await dismissStartCard(p) } catch { /* */ } }
    await p.evaluate((x, z) => (window as any).__ather.tp(x, z, 0), KEEP.x, KEEP.z)
    for (let i = 0; i < 60; i++) { await sleep(500); if (await p.evaluate(() => !!(window as any).__spiritModel?.trots?.fox)) break }
    await p.evaluate(`(function tr() { const g = window.__ather, q = window.__spiritModel?.trots?.fox
      if (g && q) { const s = g.state(), sx = s.px ?? s.x, sz = s.pz ?? s.z, dx = q.x - sx, dz = q.z - sz
        g.look(Math.atan2(-dx, -dz), Math.atan2(q.y + q.h * 0.5 - (g.ground(sx, sz) + 1.6), Math.hypot(dx, dz))) }
      requestAnimationFrame(tr) })()`)
    const pot = async () => { const q = (await read('ather.grimoire.v1'))?.pots?.['vx-m112n'] ?? {}; return { meals: (q.meals ?? []) as string[], bond: Number(q.bond ?? 0) } }
    const aimHer = async (press = false, want = /E · /): Promise<string | null> => {
      for (let k = 0; k < 30; k++) {
        const t = await p.evaluate(() => { const q = (window as any).__spiritModel?.trots?.fox; return q ? { x: q.x, z: q.z, y: q.y, h: q.h } : null }) as { x: number; z: number; y: number; h: number } | null
        if (!t) { await sleep(1000); continue }
        const d = await p.evaluate((x, z) => { const s = (window as any).__ather.state(); return Math.hypot(x - (s.px ?? s.x), z - (s.pz ?? s.z)) }, t.x, t.z) as number
        if (d > 2.6 || d < 1) { await p.evaluate((x, z) => (window as any).__ather.tp(x + 1.8, z + 0.6, 0), t.x, t.z); await sleep(600); continue }
        await aimAt(p, t.x, t.z, t.y - (await p.evaluate((x, z) => (window as any).__ather.ground(x, z), t.x, t.z) as number) + t.h * 0.5, 2)
        for (let j = 0, miss = 0; j < 12; j++) {
          const r = await p.evaluate((src: string, press: boolean) => {
            const on = (window as any).__ather.near()?.kind === 'spirit', pr = [...document.querySelectorAll('[data-prompt-line]')].map(e => e.textContent ?? '').join(' | ')
            const hit = on && new RegExp(src).test(pr)
            if (hit && press) window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyE', key: 'e' }))
            return { on, pr, hit }
          }, want.source, press)
          if (!r.on && ++miss > 2) break
          if (r.hit) return r.pr
          await sleep(200)
        }
      }
      return null
    }
    for (let w = 0; w < 4; w++) if (await aimHer()) { console.log(`(warm-up: the pick is on her after ${w + 1} round(s))`); break }
    await p.keyboard.press('1'); await sleep(500)
    const q0 = await pot(), j0 = (await bag())[NIGHTBEAD_JAM] ?? 0
    const pr = await aimHer(false, /feed/)
    ok(!!pr && /feed Nightbead Jam/.test(pr), `J5 the Jam in hand, aimed at her: the prompt (${pr})`)
    await shot('j-2-prompt')
    await aimHer(true, /feed/)
    await poll(async () => ((await bag())[NIGHTBEAD_JAM] ?? 0) !== j0, 15000)
    const q1 = await pot(), j1 = (await bag())[NIGHTBEAD_JAM] ?? 0
    const added = q1.meals.slice(q0.meals.length)
    ok(q0.meals.length === 2 && added.length === JAM.steep.length && added.every(e => e === 'mana') && q1.meals.slice(0, 2).join() === 'water,water', `J6 Mana registers: her Steep ${q0.meals.join(',')} -> ${q1.meals.join(',')}`)
    ok(q1.bond - q0.bond === JAM.bond, `J7 bond ${q0.bond} -> ${q1.bond} (the Jam gives ${JAM.bond})`)
    ok(j0 === 1 && j1 === 0, `J8 the Jam is gone from the hand (${j0} -> ${j1})`)
    await shot('j-3-fed')
  }
  ok(errs.length === 0, `0 page errors (${errs.join(' ; ')})`)
} finally { await br.close() }
console.log(fails ? `${fails} FAIL` : 'ALL PASS')
process.exit(fails ? 1 : 0)
