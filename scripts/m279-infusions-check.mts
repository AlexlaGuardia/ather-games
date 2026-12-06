// ── BETA M279: INFUSIONS ONTO THE GEMS, PLAYED (assets-owed-proofs 11-30, desktop 1280x800, OWNER). Canon game/alchemy.md:17-20
// (Magii #19801 fdefff4): Aqual Sauce = Shimmerscale (Crusher) + Aqual; Golden Glaze = Goldleaf + Dinloid (Still); Storm Broth =
// Stormgrass + Rhyloid (Cauldron); Fuli Powder = Fuli (Crusher). The gems ride the OLD bag ids on purpose (M185, prospecting.ts
// CRYSTAL_ITEM: violet/storm/earth/water_crystal), so an OLD save's *_crystal stacks are the gems with no migration step.
// SETUP (stated): an OLD-format bag (open.inv.v1) holding 1 each water/violet/earth/storm_crystal + 1 Shimmerscale Scales + 1 Goldleaf B
// + 1 Stormgrass C; Crusher Table, Still, Cauldron Nook 4 m apart from (-130, 102.5). Asserts:
//  1. each station's infusion rows read the GEM names (Aqual / Fuli / Dinloid / Rhyloid) for the old ids, never 'Crystal';
//  2. every infusion is makeable and Make gives +1 of it (Fuli Powder, Aqual Sauce, Golden Glaze, Storm Broth);
//  3. all four *_crystal stacks spent; 4. 0 page errors.
// M312 SHARD SALT (canon glossary, Alex 11-30): the bag also holds 2 Raw Mana Shards and NO salt. Before grinding, every infusion
//  row is refused (data-can 0: no Shard Salt); the Crusher grinds each shard into Shard Salt (+2 a grind); then every infusion
//  above spends one salt (6. salt rows, 7. salt spent 4 of 4).
//   OWNER_KEY=... npx tsx scripts/m279-infusions-check.mts [--url https://ather.games] [--out dir]
import puppeteer from 'puppeteer-core'
import { existsSync, mkdirSync, readFileSync } from 'fs'
import { aimAt } from './lib/aim.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', 'docs/looks/m279-2026-11-30')
mkdirSync(out, { recursive: true })
const KEY = process.env.OWNER_KEY || (existsSync('.env') ? /OWNER_KEY=(.+)/.exec(readFileSync('.env', 'utf8'))?.[1]?.trim() : undefined)
if (!KEY) { console.error('no OWNER_KEY (env or .env)'); process.exit(2) }
const P = { x: -130, z: 102.5 }
const STATIONS = [{ id: 'm279-crusher', item: 'alc_mortar', at: 'crusher', els: ['mana', 'water'] }, { id: 'm279-still', item: 'alc_still', at: 'still', els: ['earth'] }, { id: 'm279-nook', item: 'alc_mixer', at: 'nook', els: ['storm'] }]
  .map((s, k) => ({ ...s, piece: { id: s.id, item: s.item, x: P.x + 4 * k, z: P.z, q: 0, placedAt: 1 } }))
const NAME: Record<string, string> = { mana: 'fuli_powder', water: 'aqual_sauce', earth: 'golden_tonic', storm: 'storm_broth' }
const GEM: Record<string, string> = { mana: 'Fuli', water: 'Aqual', earth: 'Dinloid', storm: 'Rhyloid' }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails++ }
const br = await puppeteer.launch({ protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
try {
  const p = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 1280, height: 800 })
  const errs: string[] = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.goto(`${new URL(url).origin}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(() => {})
  await p.goto(`${new URL(url).origin}/api/owner`, { waitUntil: 'load', timeout: 60000 })
  if (!await p.evaluate(() => fetch('/api/owner', { cache: 'no-store' }).then(r => r.json()).then(d => !!d.owner))) { ok(false, 'owner cookie took'); process.exit(1) }
  await p.evaluateOnNewDocument((piece: unknown) => {
    if (sessionStorage.getItem('m279')) return; sessionStorage.setItem('m279', '1')
    localStorage.setItem('ather:shimmer:birthRune', 'star')
    const slots: unknown[] = Array(32).fill(null)
    const put: [string, number][] = [['waymark', 12], ['shimmerscale_scales', 1], ['water_crystal', 1], ['violet_crystal', 1], ['earth_crystal', 1], ['storm_crystal', 1], ['crop:goldleaf:B', 1], ['crop:stormgrass:C', 1], ['raw_mana_shard', 2]]
    put.forEach(([id, n], k) => { slots[k] = { id, n } })
    localStorage.setItem('open.inv.v1', JSON.stringify({ v: 1, slots, gifts: ['bait1'] }))
    localStorage.setItem('open.works.v1', JSON.stringify({ v: 1, rooms: [], chests: [], pieces: piece }))
  }, STATIONS.map(s => s.piece))
  const read = (k: string) => p.evaluate(key => JSON.parse(localStorage.getItem(key) ?? 'null'), k)
  const bag = async () => { const r: Record<string, number> = {}; for (const s of ((await read('open.inv.v1'))?.slots ?? []) as ({ id: string; n: number } | null)[]) if (s) r[s.id] = (r[s.id] ?? 0) + s.n; return r }
  const shot = async (n: string) => { try { await p.screenshot({ path: `${out}/${n}.png` }) } catch { /* slow frame */ } }
  const click = async (sel: string) => { const b = await p.evaluate(s => { const e = document.querySelector<HTMLElement>(s); if (!e) return null; e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 } }, sel); if (!b) return false; await p.mouse.click(b.x, b.y); return true }
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=14`, { waitUntil: 'load', timeout: 180000 }); await p.waitForFunction(() => !!(window as any).__ather?.state, { timeout: 180000 }); await sleep(2500)
  const b0 = await bag()
  ok(b0.water_crystal === 1 && b0.violet_crystal === 1 && b0.earth_crystal === 1 && b0.storm_crystal === 1, `0 the old save's 4 *_crystal stacks load (kept, no loss): ${JSON.stringify({ w: b0.water_crystal, v: b0.violet_crystal, e: b0.earth_crystal, s: b0.storm_crystal })}`)
  for (const st of STATIONS) {
    await p.evaluate((x, z) => (window as any).__ather.tp(x, z, 0), st.piece.x, st.piece.z + 1.3); await sleep(2000)
    await aimAt(p, st.piece.x, st.piece.z, 0.5); await p.keyboard.press('e'); await sleep(1200)
    const rows = await p.evaluate(() => [...document.querySelectorAll('[data-panel="alchemy"] [data-infusion]')].map(e => ({ k: e.getAttribute('data-infusion'), can: e.getAttribute('data-can'), t: (e as HTMLElement).innerText.replace(/\s+/g, ' ') })))
    await shot(`a-${st.at}`)
    if (st.at === 'crusher') {
      // M312: no salt yet = every infusion row refused; grind both shards into Shard Salt at the Crusher
      ok(st.els.every(el => rows.find(x => x.k === el)?.can === '0'), `6 the crusher: with no Shard Salt every infusion is refused (${rows.map(r => `${r.k}:${r.can}`).join(' ')})`)
      const salt = rows.find(x => x.k === 'shard_salt')
      ok(!!salt && salt.can === '1' && /Raw Mana Shard/.test(salt.t), `6 the crusher grinds Shard Salt from a Raw Mana Shard (${salt?.t})`)
      for (let g = 0; g < 2; g++) {
        const before = await bag()
        await click('[data-infusion="shard_salt"] [data-act="infusion-make"] button'); await sleep(800)
        const after = await bag()
        ok((after.shard_salt ?? 0) === (before.shard_salt ?? 0) + 2 && (after.raw_mana_shard ?? 0) === (before.raw_mana_shard ?? 0) - 1, `6 grind ${g + 1}: 1 shard -> +2 Shard Salt (${before.shard_salt ?? 0} -> ${after.shard_salt ?? 0}, shards ${after.raw_mana_shard ?? 0})`)
      }
      await shot('a-crusher-salted')
      rows.splice(0, rows.length, ...await p.evaluate(() => [...document.querySelectorAll('[data-panel="alchemy"] [data-infusion]')].map(e => ({ k: e.getAttribute('data-infusion'), can: e.getAttribute('data-can'), t: (e as HTMLElement).innerText.replace(/\s+/g, ' ') }))))
    }
    for (const el of st.els) {
      const r = rows.find(x => x.k === el)
      ok(!!r && r.t.includes(GEM[el]) && !/crystal/i.test(r.t), `1 the ${st.at}: ${NAME[el]} row reads the gem ${GEM[el]} (${r?.t})`)
      ok(r?.can === '1' && /Shard Salt/.test(r?.t ?? ''), `2 the ${st.at}: ${NAME[el]} makeable from the old-id gem, and lists its Shard Salt`)
      const before = await bag()
      await click(`[data-infusion="${el}"] [data-act="infusion-make"] button`); await sleep(800)
      const after = await bag()
      ok((after[NAME[el]] ?? 0) === (before[NAME[el]] ?? 0) + 1 && (after.shard_salt ?? 0) === (before.shard_salt ?? 0) - 1, `2 the ${st.at}: Make ${NAME[el]} -> +1, -1 Shard Salt (${before[NAME[el]] ?? 0} -> ${after[NAME[el]] ?? 0}, salt ${before.shard_salt ?? 0} -> ${after.shard_salt ?? 0})`)
    }
    await p.keyboard.press('Escape'); await sleep(500)
  }
  const a = await bag()
  ok(!a.shard_salt && !a.raw_mana_shard, `7 the 4 salt from 2 shards all spent by the 4 infusions (salt ${a.shard_salt ?? 0}, shards ${a.raw_mana_shard ?? 0})`)
  ok(!a.water_crystal && !a.violet_crystal && !a.earth_crystal && !a.storm_crystal, `3 all four gems spent (${JSON.stringify({ w: a.water_crystal, v: a.violet_crystal, e: a.earth_crystal, s: a.storm_crystal })})`)
  // M309 (Magii #20441): the four infusion names read in the BAG, not only at the stations (Fuli Powder, Storm Broth, Golden Glaze, Aqual Sauce)
  await p.keyboard.press('i'); await sleep(1200)
  const bagText = await p.evaluate(() => [...document.querySelectorAll('[data-panel="pack-bag"] [data-slot]')].map(e => e.getAttribute('title') ?? '').join(' | ')) // names live in the slot title (the card only shows a picked slot)
  await shot('b-bag-names')
  const NAMES = ['Fuli Powder', 'Storm Broth', 'Golden Glaze', 'Aqual Sauce']
  ok(NAMES.every(n => bagText.includes(n)) && !/(Mana|Storm|Earth|Water) Infusion/.test(bagText), `5 the bag reads ${NAMES.join(' / ')} and no retired '* Infusion' name (${bagText.slice(0, 160)})`)
  await p.keyboard.press('Escape'); await sleep(400)
  ok(errs.length === 0, `4 0 page errors ${errs.join(' | ')}`)
} finally { await br.close() }
console.log(fails ? `M279 FAIL (${fails})` : 'M279 ALL PASS')
process.exit(fails ? 1 : 0)
