// M556 s1+s2: Voranyx SIZE TIERS behind ?lives=1 (desktop 1280). Non-owner, a fresh browser profile (its own device store).
// s2: life cap 5000 (5000 = 6 stacked rims), and the fps leg is a STABLE scene: the sim held (__vxHold) so the 4 big rivals
// stay alive through the whole A/B/A read (asserted before + after), each read >= 5 s wall AND >= 30 frames (slow boxes).
// off   /voranyx (no flag): a 3000 arcade worm is drawn with NO tier (the arcade unchanged)
// run   hatch a life, dive; set your length 500 / 999 / 1000 / 2000 / 3000 / 4000: the frame draws exactly its tier's
//       features (1k glow+sheen+crest, 2k +aura+trail, 3k +core+stacked crest, 4k/5k more rims than 3k)
// px    the prod draw at a fixed pose (only the tier changes): 999 != 1000, 1000 == 1999 (control), 3000 != 4000,
//       and each tier lights more of the frame than the one below
// fps   you at 3000 + 4 rivals at 3000 coiled round you on screen, every one drawn at tier 3; fps with the tiers vs the
//       same scene with them switched off (A/B, same session), the newborn run's fps printed beside it
// --shots: the tier sheet (500/1k/2k/3k/4k at play zoom) + an in-run frame of your 3k worm beside a newborn
// Run: npx tsx scripts/m556-size-tiers-check.mts [--url https://ather.games] [--shots docs/looks/m556-s1-2026-12-11]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync, writeFileSync } from 'node:fs'
import { installGameClock, waitFor, waitGameSeconds, type Clock } from './lib/game-time.mts'

const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const URL0 = flag('--url', 'https://ather.games'), SHOTS = flag('--shots', '')
const OPTS_ON = process.argv.includes('--opts')
if (SHOTS) mkdirSync(SHOTS, { recursive: true })
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`  ${c ? 'ok ' : 'XX '} ${m}`); if (!c) fails++ }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const call = (p: Page, fn: string, ...a: unknown[]) => p.evaluate((f, args) => {
  const h = (window as unknown as Record<string, ((...x: unknown[]) => unknown) | undefined>)[f]
  return h ? h(...args) : `no hook ${f}`
}, fn, a)
// a rate over >= 5 s wall AND >= 30 frames (cap 40 s): on a 2 fps box 3 s was 6 frames, mostly noise
const fps = (p: Page) => p.evaluate(`new Promise((res) => { let n = 0; const t0 = performance.now(); const tick = () => { n++; const dt = performance.now() - t0; if ((dt < 5000 || n < 30) && dt < 40000) requestAnimationFrame(tick); else res(+(n / (dt / 1000)).toFixed(1)) }; requestAnimationFrame(tick) })`) as Promise<number>
type Drawn = { isPlayer: boolean; grown?: number; feats?: string[] }
const drawn = async (p: Page) => ((await call(p, '__vxLook')) as { drawn: Drawn[] } | string)
const me = async (p: Page) => { const L = await drawn(p); return typeof L === 'string' ? null : L.drawn.find((x) => x.isPlayer) ?? null }

// what each length must draw (size-tiers.ts tierFeatures)
const WANT: Record<number, string[]> = {
  500: [], 999: [],
  1000: ['tier1', 'glow', 'sheen', 'crest+1'],
  2000: ['tier2', 'glow', 'sheen', 'crest+2', 'aura', 'trail'],
  3000: ['tier3', 'glow', 'sheen', 'crest+2', 'aura', 'trail', 'core', 'stack2'],
  4000: ['tier3', 'glow', 'sheen', 'crest+2', 'aura', 'trail', 'core', 'stack4'],
  5000: ['tier3', 'glow', 'sheen', 'crest+2', 'aura', 'trail', 'core', 'stack6'],
}
const same = (a: string[] | undefined, b: string[]) => !!a && a.length === b.length && b.every((f) => a.includes(f))

const DESK = '--blink-settings=primaryHoverType=2,availableHoverTypes=2,primaryPointerType=4,availablePointerTypes=4'
const browser = await puppeteer.launch({ executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage', DESK] })
try {
  const p = await browser.newPage()
  await p.setViewport({ width: 1280, height: 800 })
  const errs: string[] = []
  p.on('pageerror', e => { if (!errs.length) console.log(`  .. first page error: ${String((e as Error).stack ?? e).slice(0, 600)}`); errs.push(String(e).slice(0, 160)) })
  const open = async (q: string): Promise<Clock> => {
    await p.goto(`${URL0}/voranyx?${q}`, { waitUntil: 'networkidle2', timeout: 60_000 })
    await p.waitForFunction(() => typeof (window as unknown as { __vxLife?: unknown }).__vxLife === 'function', { timeout: 30_000 })
    await sleep(700)
    return installGameClock(p)
  }
  // set your length and wait for a frame that drew you at it
  const grow = async (clk: Clock, m: number) => {
    const set = await call(p, '__vxGiant', m)
    const r = await waitFor(clk, async () => { const d = await me(p); return !!d && (d.grown === undefined || d.grown === m) }, { gameS: 2 })
    await waitGameSeconds(clk, 0.2)
    return set === true && r.ok
  }

  // ---- off: the arcade, no tier ----
  let clk = await open('probe=1')
  await p.keyboard.press('Enter')
  ok((await waitFor(clk, async () => !!(await me(p)), { gameS: 4 })).ok, 'off: the arcade run draws the player')
  await grow(clk, 3000)
  {
    const d = await me(p)
    ok(!!d && d.feats === undefined && d.grown === undefined, `off: a 3000 arcade worm draws no tier (${JSON.stringify(d)})`)
  }

  // ---- run: a life at each length ----
  clk = await open('lives=1&probe=1')
  await p.click('[data-vx-open="0"]'); await sleep(200)
  await p.type('[data-vx-name]', 'Tamsk')
  await p.click('[data-vx-niche="storm"]'); await sleep(120)
  await p.click('[data-vx-hatch="0"]'); await sleep(400)
  await p.click('[data-vx-dive="0"]')
  ok((await waitFor(clk, async () => !!((await call(p, '__vxLife')) as { run: unknown }).run && !!(await me(p)), { gameS: 3 })).ok, 'run: dive, the player is drawn')
  await call(p, '__vxHome')
  const fps0 = await fps(p)
  ok((await call(p, '__vxCap', null)) === true, 'run: lift the life\'s size cap (probe: the fresh life tops at 300; a full shed 5 reaches 5000)')
  if (SHOTS) await p.screenshot({ path: `${SHOTS}/newborn-run.jpg`, type: 'jpeg', quality: 88 })
  for (const m of [500, 999, 1000, 2000, 3000, 4000, 5000]) {
    ok(await grow(clk, m), `run ${m}: length set, a frame drew it`)
    await waitFor(clk, async () => same((await me(p))?.feats, WANT[m]), { gameS: 2 }) // a slow box: the next drawn frame, not the first read
    const d = await me(p)
    ok(same(d?.feats, WANT[m]), `run ${m}: draws ${WANT[m].join(' ') || '(no tier)'} (${d?.feats?.join(' ')})`)
  }

  // ---- px: the prod draw at a fixed pose ----
  type Probe = { feats: string[]; hash: number; lit: number; light: number }
  const pr: Record<number, Probe> = {}
  for (const m of [500, 999, 1000, 1999, 2000, 3000, 4000, 5000]) pr[m] = await call(p, '__vxTierProbe', m) as Probe
  ok(typeof pr[999] === 'object' && pr[999].hash !== pr[1000].hash, `px: 999 vs 1000 differ (${pr[999]?.hash} / ${pr[1000]?.hash})`)
  ok(typeof pr[500]?.hash === 'number' && pr[500].hash === pr[999]?.hash && pr[1000]?.hash === pr[1999]?.hash, 'px: control: 500 == 999 and 1000 == 1999 (only a tier changes the draw)')
  ok(pr[3000]?.hash !== pr[4000]?.hash && pr[4000]?.hash !== pr[5000]?.hash, 'px: 3000 vs 4000 vs 5000 differ (the crest keeps stacking past 3k)')
  ok(pr[999]?.light < pr[1000]?.light && pr[1000]?.light < pr[2000]?.light && pr[2000]?.light < pr[3000]?.light && pr[3000]?.light < pr[4000]?.light && pr[4000]?.light < pr[5000]?.light,
    `px: each tier gives off more light (${[999, 1000, 2000, 3000, 4000, 5000].map((m) => `${m}:${pr[m]?.light}`).join(' ')})`)

  // ---- shots: your 3k worm beside a newborn, then the sheet ----
  // s7: --opts skips these (the 4200 grow beside the newborn rival killed the player on the edesk: the opts shots were a death card)
  if (SHOTS && !OPTS_ON) {
    await grow(clk, 3000)
    await call(p, '__vxBigRivals', 1, 24) // a newborn-size rival curled beside you (on screen, clear of your head)
    await waitGameSeconds(clk, 0.3)
    await p.screenshot({ path: `${SHOTS}/run-3k-beside-newborn.jpg`, type: 'jpeg', quality: 90 })
    await grow(clk, 4200) // s2: an in-run 3k+ worm (4 stacked rims), past the old 3000 cap
    await waitGameSeconds(clk, 0.3)
    await p.screenshot({ path: `${SHOTS}/run-4200.jpg`, type: 'jpeg', quality: 90 })
    const sh = await call(p, '__vxTierSheet') as { url: string; feats: string[][] }
    ok(typeof sh === 'object' && sh.url.startsWith('data:image/jpeg'), 'sheet: drawn')
    if (typeof sh === 'object') writeFileSync(`${SHOTS}/tiers.jpg`, Buffer.from(sh.url.split(',')[1], 'base64'))
  }

  // ---- fps: several 3k worms on screen, a STABLE scene (s2): the sim held, so nobody dies or moves while it is read ----
  await grow(clk, 3000)
  // hold FIRST, then lay the rivals: with no sim step between, none can hit a body or the void before the read
  ok((await call(p, '__vxHold', true)) === true, 'fps: the sim held (the draw runs on)')
  const nBig = await call(p, '__vxBigRivals', 4, 3000) as number
  await waitGameSeconds(clk, 0.3)
  const bigNow = async () => { const L = await drawn(p); return typeof L === 'string' ? -1 : L.drawn.filter((d) => !d.isPlayer && (d.feats ?? []).includes('tier3')).length }
  const big0 = await bigNow()
  ok(nBig === 4 && big0 >= 4, `fps: 4 rivals at 3000 drawn at tier 3 before the read (${nBig} set, ${big0} drawn)`)
  if (SHOTS) await p.screenshot({ path: `${SHOTS}/run-five-3k.jpg`, type: 'jpeg', quality: 88 })
  // A/B/A, same session, same held scene: tiers ON, OFF, ON again (the ON mean cancels a slow drift)
  const onA = await fps(p)
  await call(p, '__vxTierOff', true); await waitGameSeconds(clk, 0.3)
  const bigOff = await (async () => { const L = await drawn(p); return typeof L === 'string' ? -1 : L.drawn.filter((d) => !d.isPlayer && (d.grown ?? 0) >= 3000).length })()
  const off = await fps(p)
  await call(p, '__vxTierOff', false); await waitGameSeconds(clk, 0.3)
  const onB = await fps(p)
  // s2: what each feature costs (read only, printed: which stroke to cut next), same held scene
  const per: string[] = []
  for (const k of ['aura', 'core', 'trail', 'stack', 'halo']) { // s6: 'halo' = the soft halo back to the old single stroke
    await call(p, '__vxTierDrop', [k]); await waitGameSeconds(clk, 0.3)
    per.push(`-${k} ${await fps(p)}`)
  }
  await call(p, '__vxTierDrop', [])
  console.log(`  .. fps per feature dropped (tiers on otherwise): ${per.join(' · ')}`)
  // s6: the soft halo's options (strokes / vertex step / join), read only, then back to the shipped setting
  const halo0 = await call(p, '__vxHalo') as { n: number; step: number; join: string } | null
  if (halo0 && typeof halo0 === 'object') {
    const hp: string[] = []
    for (const o of [{ n: 4, step: 1, join: 'round' }, { n: 4, step: 1, join: 'bevel' }, { n: 4, step: 3, join: 'bevel' }, { n: 3, step: 2, join: 'bevel' }, { n: 2, step: 2, join: 'bevel' }]) {
      await call(p, '__vxHalo', o); await waitGameSeconds(clk, 0.3)
      hp.push(`n${o.n}/s${o.step}/${o.join} ${await fps(p)}`)
    }
    await call(p, '__vxHalo', halo0)
    console.log(`  .. fps per halo option (shipped n${halo0.n}/s${halo0.step}/${halo0.join}): ${hp.join(' · ')}`)
    // s7 (--opts): Alex's halo/aura choices, read only, same held scene, each with its % vs tiers off (an OFF re-read inside
    // the leg, so the % is not against a reading minutes old): A as shipped, B aura dropped + halo 2 strokes every 2nd bead,
    // C aura dropped + halo 3 strokes every 2nd bead. (D "aura thinned" has no live probe: not read.) --shots: opt-A/B/C.jpg
    if (OPTS_ON) {
      ok(!!(await me(p)) && !!((await call(p, '__vxLife')) as { run: unknown }).run, 'opts: your 3k worm is alive + drawn in the held scene (5 worms, not 4)')
      const set = async (drop: string[], h: { n: number; step: number; join: string }) => { await call(p, '__vxTierDrop', drop); await call(p, '__vxHalo', h); await waitGameSeconds(clk, 0.3) }
      const OPTS = [
        { k: 'A', drop: [] as string[], h: halo0 },
        { k: 'B', drop: ['aura'], h: { n: 2, step: 2, join: 'bevel' } },
        { k: 'C', drop: ['aura'], h: { n: 3, step: 2, join: 'bevel' } },
      ]
      const r: Record<string, number[]> = {}
      for (const pass of [0, 1]) { // two passes, A B C OFF each: the mean cancels a slow drift
        for (const o of OPTS) {
          await set(o.drop, o.h)
          if (SHOTS && pass === 0) await p.screenshot({ path: `${SHOTS}/opt-${o.k}.jpg`, type: 'jpeg', quality: 92 })
          ;(r[o.k] ??= []).push(await fps(p))
        }
        await set([], halo0); await call(p, '__vxTierOff', true); await waitGameSeconds(clk, 0.3)
        if (SHOTS && pass === 0) await p.screenshot({ path: `${SHOTS}/opt-OFF.jpg`, type: 'jpeg', quality: 92 })
        ;(r.OFF ??= []).push(await fps(p))
        await call(p, '__vxTierOff', false); await waitGameSeconds(clk, 0.3)
      }
      await set([], halo0)
      ok(!!(await me(p)), 'opts: your worm still drawn after the reads')
      const mean = (a: number[]) => +(a.reduce((s, x) => s + x, 0) / a.length).toFixed(1)
      const offM = mean(r.OFF)
      console.log(`  .. OPTS OFF ${r.OFF.join('/')} (mean ${offM}) · ${OPTS.map((o) => `${o.k} ${r[o.k].join('/')} (mean ${mean(r[o.k])}, cost ${(100 * (1 - mean(r[o.k]) / offM)).toFixed(1)}%)`).join(' · ')}`)
      console.log(`  .. OPTS_JSON ${JSON.stringify({ off: offM, ...Object.fromEntries(OPTS.map((o) => [o.k, { fps: mean(r[o.k]), cost: +(100 * (1 - mean(r[o.k]) / offM)).toFixed(1) }])) })}`)
    }
  }
  const big1 = await bigNow()
  await call(p, '__vxHold', false)
  const on = +((onA + onB) / 2).toFixed(1)
  ok(big1 >= 4 && bigOff >= 4, `fps: the 4 big rivals still alive + drawn after the read (tiers on ${big1}, off ${bigOff})`)
  console.log(`  .. fps (same session, this browser): newborn ${fps0} · five 3k worms tiers ON ${onA} / ${onB} (mean ${on}) · OFF ${off} · cost ${(100 * (1 - on / off)).toFixed(1)}%`)
  ok(nBig === 4 && on >= off * 0.9, `fps: five 3k worms with tiers ${on} vs the same held scene without ${off} (>= 90%)`)

  ok(errs.length === 0, `no page errors (${errs.length})`)
} finally {
  await browser.close()
}
console.log(`\nM556 s1+s2 size tiers: ${fails ? `FAIL ${fails}` : 'PASS'}`)
process.exit(fails ? 1 : 0)
