// BETA M513 s4 (Alex 12-09: in first person the modelled mitts read near-BLACK, not the close-up's brown leather; the gold ring
// floated loose): the mitts' OWN pixels, in the places a keeper holds a gun, ?hands=model, 1280x800.
// Per place, per gun (Repeater + Spitter on one load: R draws, R swaps; Backbone on a second load): two frames with the mitts drawn
// (their difference = the scene's own motion, masked out), one with them hidden (__fpGun.mittsShow(false)); the mitt pixels = the
// drawn vs hidden difference. ASSERT: enough mitt pixels on screen, at least MIN_BROWN of them brown (r > g > b, warm, not dark),
// at most MAX_DARK near-black. Every shot to --out (open them: the ring's fit is judged by eye; the unit test holds its geometry).
//   --where bench (box, owner, the gun bench)  |  wilds,station,crucible (the EliteDesk: Wilds-rendering; crucible = owner)
//   OWNER_KEY=... npx tsx scripts/m513-fp-leather-check.mts --where bench [--url https://ather.games] [--out docs/looks/m513-s4-2026-12-09]
//   tools/edesk-check.sh scripts/m513-fp-leather-check.mts --where wilds,station,crucible --gl d3d12
import puppeteer, { type Page, type BrowserContext } from 'puppeteer-core'
import sharp from 'sharp'
import { mkdirSync } from 'node:fs'
import { installGameClock, waitFor, waitGameSeconds } from './lib/game-time.mts'
import { dismissStartCard } from './lib/start-card.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', 'docs/looks/m513-s5-2026-12-09'), WHERE = flag('--where', 'bench').split(','), GL = flag('--gl', 'swiftshader')
// M513 s5: the mitts are the DEFAULT, so no param (--hands model = the s4 flag, still on); the bench also loads ?hands=0 (the ovals)
const HQ = flag('--hands', '') ? `&hands=${flag('--hands', '')}` : ''
const MIN_BROWN = 0.45, MAX_DARK = 0.2, MIN_PX = 400
// M513 probe (12-10): --mut-hip-y <v> = the mutation leg: the Backbone's HIP_Y through the gun tune (localStorage open:gun-tune.v2),
//   read back off __fpGun.vm() so a mutation that did not apply fails loudly; the Backbone bottom-edge assert must go red under it
const MUT_HIP_Y = flag('--mut-hip-y', '') === '' ? null : Number(flag('--mut-hip-y', ''))
const TUNE = MUT_HIP_Y === null ? null : JSON.stringify({ backbone: { HIP_Y: MUT_HIP_Y } })
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let bad = 0; const errs: string[] = []
const say = (c: boolean, m: string) => { if (!c) bad++; console.log(c ? 'ok  ' : 'FAIL', m) }
const glArgs = GL === 'd3d12' ? ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']
const glEnv = GL === 'd3d12' ? { ...process.env, GALLIUM_DRIVER: 'd3d12', LD_LIBRARY_PATH: ['/usr/lib/wsl/lib', process.env.LD_LIBRARY_PATH].filter(Boolean).join(':') } : process.env   // the EliteDesk's GPU (m493-crucible-check's)
const br = await puppeteer.launch({ env: glEnv as Record<string, string>, protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', ...glArgs] })
const KEY = process.env.OWNER_KEY

async function raw(p: Page) { const b = await p.screenshot({ type: 'png' }) as Buffer; const { data, info } = await sharp(b).removeAlpha().raw().toBuffer({ resolveWithObject: true }); return { data, w: info.width, h: info.height, png: b } }
/** the mitts' pixels: drawn (twice) vs hidden; returns the share brown / near-black among them */
async function read(p: Page, clk: Awaited<ReturnType<typeof installGameClock>>, tag: string) {
  const a1 = await raw(p); await waitGameSeconds(clk, 0.3, { capRealS: 20 }); const a2 = await raw(p)
  await p.evaluate(() => (window as any).__fpGun.mittsShow(false)); await waitGameSeconds(clk, 0.3, { capRealS: 20 }); await sleep(300)
  const b = await raw(p)
  await p.evaluate(() => (window as any).__fpGun.mittsShow(true))
  let n = 0, brown = 0, dark = 0; const mask = Buffer.alloc(a2.w * a2.h * 3)
  for (let i = 0; i < a2.data.length; i += 3) {
    const dAB = Math.abs(a2.data[i] - b.data[i]) + Math.abs(a2.data[i + 1] - b.data[i + 1]) + Math.abs(a2.data[i + 2] - b.data[i + 2])
    const dAA = Math.abs(a2.data[i] - a1.data[i]) + Math.abs(a2.data[i + 1] - a1.data[i + 1]) + Math.abs(a2.data[i + 2] - a1.data[i + 2])
    if (dAB < 45 || dAA > 20) continue
    const r = a2.data[i] / 255, g = a2.data[i + 1] / 255, bl = a2.data[i + 2] / 255, L = 0.2126 * r + 0.7152 * g + 0.0722 * bl
    n++; mask[i] = a2.data[i]; mask[i + 1] = a2.data[i + 1]; mask[i + 2] = a2.data[i + 2]
    if (L < 0.16) dark++
    else if (r > g && g >= bl - 0.02 && r - bl > 0.08 && L < 0.8) brown++
  }
  await sharp(a2.png).jpeg({ quality: 88 }).toFile(`${out}/${tag}.jpg`)
  await sharp(mask, { raw: { width: a2.w, height: a2.h, channels: 3 } }).jpeg({ quality: 80 }).toFile(`${out}/${tag}-mask.jpg`)
  return { n, brown: n ? brown / n : 0, dark: n ? dark / n : 0 }
}
function judge(tag: string, r: { n: number; brown: number; dark: number }) {
  say(r.n >= MIN_PX && r.brown >= MIN_BROWN && r.dark <= MAX_DARK, `${tag}: mitts ${r.n} px, brown ${(r.brown * 100).toFixed(0)}% (want >= ${MIN_BROWN * 100}), near-black ${(r.dark * 100).toFixed(0)}% (want <= ${MAX_DARK * 100})`)
}

/** M513 s5 (review nit 12-09: 'a small gold/grey piece pokes in at the very bottom edge' on Backbone + Spitter): what reaches the
 *  bottom band (__fpGun.edge). ASSERT: a mitt that reaches the band also rises well into the frame (its top above SLIVER_TOP), never a
 *  knuckle peeking over the edge; the gun's own pieces there are printed (which part, in the gun's frame) */
const BAND = 0.1, SLIVER_TOP = -0.7, SLIVER_PIECE = -0.968
/** the mutation leg: the Backbone's HIP_Y in use must be the mutated one, or the run proves nothing */
async function mutApplied(p: Page, tag: string) {
  const y = await p.evaluate(() => (window as any).__fpGun.vm?.()?.HIP_Y ?? null) as number | null
  if (MUT_HIP_Y === null) { console.log(`  ${tag} backbone HIP_Y in use ${y}`); return }
  say(y !== null && Math.abs(y - MUT_HIP_Y) < 1e-6, `${tag}: MUTATION applied: backbone HIP_Y in use ${y} (want ${MUT_HIP_Y})`)
}
async function edge(p: Page, tag: string, gun?: string) {
  const e = await p.evaluate((b: number) => (window as any).__fpGun.edge?.(b) ?? null, BAND) as { who: string; what: string; n: number; off?: number; top: number; local: number[] }[] | null
  if (!e) { say(false, `${tag}: the edge probe is there`); return }
  console.log(`  ${tag} bottom band (gun frame z,y box): ` + (e.map(x => `${x.who}:${x.what} n${x.n} off${x.off ?? '?'} top${x.top} @${x.local.join(',')}`).join(' | ') || 'nothing'))
  // a mitt is several meshes: its top on screen = the highest of them
  const tops = ['R', 'L'].map(h => [h, Math.max(...e.filter(x => x.who === h && x.n > 0).map(x => x.top))] as const).filter(([, t]) => t > -9)   // n > 0: the band's own entries (the probe also lists off-only meshes since 12-10)
  const slivers = tops.filter(([, t]) => t < SLIVER_TOP)
  say(slivers.length === 0, `${tag}: no mitt peeks over the bottom edge (in the band: ${tops.map(([h, t]) => `${h} top ${t}`).join(', ') || 'none'})`)
  // M513 s6 (Alex 12-09: Backbone HIP_Y -0.185): the arc that crossed the bottom edge in s5 (y~795 px) is gone in the shots. 12-10: the
  //   probe counts the vertices PAST the bottom edge (off) and, per piece of the gun (an island of welded triangles) that crosses the edge,
  //   how high its on-screen part reaches (slivers, screen y). Off alone cannot assert: the grip + stock run off the frame on purpose
  //   (bench 12-10, accepted -0.185: 1565 gun vertices below, iron 195 / slot 228 / bronze 1142). A SLIVER = a crossing piece that tops
  //   out just over the edge. Measured on the bench (dev = prod geometry): accepted -0.185 lowest crossing top -0.956 (~18 px up);
  //   s5 -0.175 (the flagged arc) -0.996 / -0.98; -0.195 -0.993. Bar at the midpoint of -0.956 and -0.98: -0.968 (~13 px). THIN split
  //   (0.012 each side); the mutation leg (--mut-hip-y -0.175) must go red.
  if (gun === 'backbone') { const t = await p.evaluate(() => (window as any).__fpGun.edge?.(0.01) ?? []) as { who: string; what: string; n: number; off?: number; slivers?: number[]; local: number[] }[]
    const g = t.filter(x => x.who === 'gun'), off = g.reduce((a, x) => a + (x.off ?? NaN), 0), isl = g.flatMap(x => x.slivers ?? [NaN])
    console.log(`  ${tag} Backbone pieces in the 1% bottom band / past the edge: ` + (g.map(x => `${x.what} n${x.n} off${x.off} crossing tops [${x.slivers?.join(',')}] @${x.local.join(',')}`).join(' | ') || 'none'))
    const low = Math.min(...isl)
    say(Number.isFinite(off) && !isl.some(Number.isNaN) && !(low < SLIVER_PIECE), `${tag}: no Backbone piece peeks over the bottom edge (${off} gun vertices below the frame; lowest top of a piece crossing the edge ${isl.length ? low : 'none'}, want >= ${SLIVER_PIECE})`) }
}
const LOADOUT = (primary: string, secondary: string) => JSON.stringify({ v: 1, guns: [primary, secondary], primary, secondary, kael: true,
  vessels: [{ id: 'starter-bracelet', kind: 'bracelet', label: 'Bracelet', word: null }, { id: 'starter-glove', kind: 'glove', label: 'Glove', word: null }], tactical: 'starter-bracelet', signature: 'starter-glove' })
async function ctx(owner: boolean): Promise<BrowserContext> {
  const c = await br.createBrowserContext()
  if (owner) { if (!KEY) throw new Error('OWNER_KEY not set'); const op = await c.newPage(); await op.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'domcontentloaded', timeout: 120000 }); await op.close() }
  return c
}
const PLACES: Record<string, { owner: boolean; path: string; up: string }> = {
  wilds: { owner: false, path: '/shimmer/open/ather?spine=0&hour=13&waymark=greg' + HQ, up: `window.__ather?.zone?.() === 'wilds' && !!window.__fpGun` },
  crucible: { owner: true, path: '/shimmer/open/ather?spine=0&hour=13&crucible=1&pad=0' + HQ, up: `!!window.__crucible && window.__ather?.zone?.() === 'wilds' && !!window.__fpGun` },
  station: { owner: false, path: '/shimmer/open/continent?at=rune-hold&hour=13' + HQ, up: `!!window.__fpGun && !!window.__drive` },
}
async function place(where: string) {
  const P = PLACES[where]
  for (const [primary, secondary] of [['repeater', 'spitter'], ['backbone', 'repeater']] as const) {
    const c = await ctx(P.owner), p = await c.newPage(); await p.setViewport({ width: 1280, height: 800 })
    p.on('pageerror', e => errs.push(`${where}: ${String(e).slice(0, 160)}`))
    await p.evaluateOnNewDocument('window.__name = (f) => f')
    await p.evaluateOnNewDocument((lo: string, tune: string | null) => {
      localStorage.setItem('ather:shimmer:birthRune', 'star'); localStorage.setItem('open.loadout.v1', lo)
      localStorage.setItem('open.tutorial.v1', JSON.stringify({ v: 1, live: false, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait', 'rinquest'], owned: true }))
      if (tune) localStorage.setItem('open:gun-tune.v2', tune)
    }, LOADOUT(primary, secondary), TUNE)
    await p.goto(url + P.path, { waitUntil: 'load', timeout: 300000 })
    const clk = await installGameClock(p)
    const up = await p.waitForFunction(P.up, { timeout: 300000, polling: 1000 }).then(() => true, () => false)
    say(up, `${where}: the page is up (${p.url().replace(url, '')})`); if (!up) { await p.screenshot({ path: `${out}/${where}-not-up.jpg`, type: 'jpeg' }); await c.close(); return }
    await dismissStartCard(p).catch(() => false)
    await waitGameSeconds(clk, 3, { capRealS: 90 })
    await p.mouse.click(640, 380); await sleep(800)
    for (const gun of primary === 'repeater' ? [primary, secondary] : [primary]) {
      await p.keyboard.down('KeyR'); await sleep(80); await p.keyboard.up('KeyR')
      const drawn = await waitFor(clk, () => p.evaluate((g: string) => { const f = (window as any).__fpGun; return !!f?.shown?.() && String(f.key()).startsWith(g) }, gun), { gameS: 6, capRealS: 120 })
      say(drawn.ok, `${where}: ${gun} drawn`); if (!drawn.ok) continue
      await waitGameSeconds(clk, 1.5, { capRealS: 60 })
      const h = await p.evaluate(() => ((window as any).__handsModel?.hands() ?? []).filter((x: any) => x.where === 'fp' && (x.pose === 'grip' || x.pose === 'cradle') && x.shown).length)
      say(h === 2, `${where}: ${gun}: the two modelled gun mitts shown (${h})`)
      // M513 s7 (Alex 12-09: the Backbone's support FIST read as punching the gun): the Backbone's support mitt CRADLES the fore-end
      // (palm up, fingers curled up its side); the others keep the s3 side grip
      const lp = await p.evaluate(() => (window as any).__fpGun?.mitts?.()?.lPose ?? null)
      // M513 s10 (Alex 12-09): the Spitter + Repeater cradle too (the Backbone's accepted s8 hand, their own fits)
      const want = CRADLE[gun] ? 'cradle' : 'grip'
      say(lp === want, `${where}: ${gun}: the support mitt's pose = ${lp} (want ${want}${want === 'cradle' ? ', palm-up cradle' : ', side grip'})`)
      // M513 s8 (review FAIL on s7: the hand sat at the REAR of the barrel beside the brass drum, knuckles on the gun's side): the
      // Backbone's cradle is UNDER the fore-end, FORWARD of the drum: palm up, the gun above most of the leather, leather below the
      // gun's underside, its middle past halfway from the sigil core's collar (the drum) to the muzzle, all of it in frame
      if (CRADLE[gun]) await cradleSay(p, where, gun)
      judge(`${where} ${gun}`, await read(p, clk, `${where}-${gun}`))
      if (gun === 'backbone') await mutApplied(p, `${where}`)
      await edge(p, `${where} ${gun}`, gun)
    }
    await c.close()
  }
}
// M513 s8: the Backbone's support mitt UNDER the fore-end, forward of the drum (the __fpGun.cradle probe, the gun's own frame)
// M513 s10: per gun. under / fwd bars = the midpoint of the accepted cradle and the side fist it replaced, both read by the probe
//   (gun frame, geometry-only: prod = dev). backbone (s9): accepted s8 under 0.466 / fwd 0.594, s6 fist 0.42 / 0.441 (fwd bar kept 0.5).
//   spitter: accepted s10 (dev 12-09) under 0.438 / fwd 0.601, the s5 side fist (prod ba2512508, 12-09) 0.249 / 0.418 -> 0.343 / 0.51.
//   repeater: accepted s10 under 0.428 / fwd 0.509, the s4 side fist (prod) 0.227 / -0.346 -> 0.327 / 0.08 (its fore anchor is the
//   magazine well behind the core; 0.08 = ahead of the core, the s10 hand sits on the barrel shroud past the receiver's front, ~0.19).
//   Both fists read palmUp -0.301, below 0: the palm + below asserts split them as they split the Backbone's.
const CRADLE: Record<string, { under: number; fwd: number; acc: string }> = {
  backbone: { under: 0.443, fwd: 0.5, acc: 'accepted s8 0.466, s6 side fist 0.42' },
  spitter: { under: 0.343, fwd: 0.51, acc: 'accepted s10 0.438, s5 side fist 0.249' },
  repeater: { under: 0.327, fwd: 0.08, acc: 'accepted s10 0.428, s4 side fist 0.227' },
}
async function cradleSay(p: any, where: string, gun = 'backbone') {
  const cr = await p.evaluate(() => (window as any).__fpGun?.cradle?.() ?? null), B = CRADLE[gun], UNDER_MIN = B.under
  say(!!cr && cr.palmUp >= 0.8, `${where}: ${gun} cradle: the palm faces UP (palm normal . gun up = ${cr?.palmUp})`)
  // M513 s9: UNDER_MIN derived, not guessed (s8's 0.5 was a guess, red on the pose Alex accepted 12-09). The probe is in the gun's own
  //   frame, so it is geometry-only (prod and dev both read 0.466): accepted s8 cradle (ba2512508) 0.466; the s6 side fist (SUPPORT_CRADLE
  //   empty + backbone ML_DY -0.012 ML_DZ -0.06, mutated on dev 12-09) 0.42. Bar at the midpoint: 0.023 each side. ★ A THIN split: this
  //   share barely tells a side fist from a cradle; palmUp (0.98 vs -0.30) and fwd (0.594 vs 0.441) carry the discrimination.
  //   One-sided on purpose: a hand tucked further under hides behind the gun (s8 read) but no such pose is measured, so no top bar yet.
  say(!!cr && cr.under >= UNDER_MIN, `${where}: ${gun} cradle: the gun sits ABOVE the hand (${cr?.under} of its leather has the gun overhead, want >= ${UNDER_MIN}: ${B.acc})`)
  say(!!cr && cr.below >= 0.5, `${where}: ${gun} cradle: leather shows BELOW the barrel's underside (${cr?.below} of it under y ${cr?.bellyY})`)
  say(!!cr && cr.fwd >= B.fwd && cr.fwd <= 0.95, `${where}: ${gun} cradle: FORWARD on the fore-end, drum 0 -> muzzle 1 = ${cr?.fwd}, want >= ${B.fwd} (mid z ${cr?.mid?.[2]}, drum ${cr?.drumZ}, muzzle ${cr?.muzzleZ})`)
  say(!!cr && cr.onScreen >= 0.9, `${where}: ${gun} cradle: the hand is in frame (${cr?.onScreen})`)
}
async function bench() {
  const c = await ctx(true), p = await c.newPage(); await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', e => errs.push(`bench: ${String(e).slice(0, 160)}`))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  if (TUNE) await p.evaluateOnNewDocument((t: string) => localStorage.setItem('open:gun-tune.v2', t), TUNE)
  for (const g of ['repeater', 'spitter', 'backbone']) {
    await p.goto(`${url}/shimmer/dev/guns?gun=${g}&preview=hip${HQ}`, { waitUntil: 'load', timeout: 240000 })
    await p.waitForFunction(() => !!(window as any).__fpGun?.key() && !!(window as any).__gunBench, { timeout: 240000 })
    const clk = await installGameClock(p); await waitGameSeconds(clk, 2, { capRealS: 30 })
    const has = await p.evaluate(() => typeof (window as any).__fpGun.mittsShow === 'function')
    say(has, `bench ${g}: the mittsShow probe is there`); if (!has) continue
    judge(`bench ${g}`, await read(p, clk, `bench-${g}`))
    if (CRADLE[g]) await cradleSay(p, 'bench', g)
    if (g === 'backbone') await mutApplied(p, 'bench')
    await edge(p, `bench ${g}`, g)
  }
  // ?hands=0: the oval mittens come back (no model hand built)
  await p.goto(`${url}/shimmer/dev/guns?gun=spitter&preview=hip&hands=0`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!(window as any).__fpGun?.key(), { timeout: 240000 }); await sleep(3000)
  const ov = await p.evaluate(() => { const h = (window as any).__handsModel; return { on: !!h?.on?.(), n: (h?.hands?.() ?? []).filter((x: any) => x.where === 'fp').length, fit: (window as any).__fpGun.mitts()?.model } })
  say(!ov.on && ov.n === 0 && ov.fit === false, `bench ?hands=0: the ovals (model on ${ov.on}, fp model hands ${ov.n}, gun fit ${ov.fit})`)
  await p.screenshot({ path: `${out}/bench-spitter-hands0.jpg`, type: 'jpeg', quality: 85 })
  await c.close()
}
try { for (const w of WHERE) { if (w === 'bench') await bench(); else await place(w) } } catch (e) { say(false, 'run: ' + String(e).slice(0, 300)) }
say(errs.length === 0, `page errors: ${errs.length} ${errs.slice(0, 3).join(' | ')}`)
await br.close()
console.log(bad ? `FAIL ${bad}` : 'ALL PASS'); process.exit(bad ? 1 : 0)
