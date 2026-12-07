// Voranyx polish (Alex 12-07: "the sounds for eating a mana seed, speed boost and the screen still has the bar on the left of the
// screen taking up too much space"). Non-owner, read-only (endless mode, ?probe=1 = a probed run never saves a best).
// a  the desktop side panel (left column) at 1280x720 + 1920x1080: its width vs the screen; shots to --shots
// s  seed + boost sounds: both still fire their yayed take on the event, at a capped gain; three seeds eaten back to back
//    play ONE seed cue (they used to stack three 1 s chimes at full take gain)
// Run: npx tsx scripts/voranyx-polish-check.mts [--url https://ather.games] [--shots docs/looks/voranyx-2026-12-07] [--tag after]
import puppeteer, { type Page } from 'puppeteer-core'

const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const URL0 = flag('--url', 'https://ather.games'), SHOTS = flag('--shots', ''), TAG = flag('--tag', 'now')
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`  ${c ? 'ok ' : 'XX '} ${m}`); if (!c) fails++ }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
async function until(f: () => Promise<boolean>, capMs = 20_000) { const t0 = Date.now(); while (Date.now() - t0 < capMs) { if (await f()) return true; await sleep(250) } return f() }
type Played = { game: string; id: string; url: string; gain?: number }
const played = (p: Page) => p.evaluate(() => ((window as unknown as { __arcadeSfx?: { played: Played[] } }).__arcadeSfx?.played ?? []).map(x => ({ ...x })))

// the panel = the housing's first grid column; the screen = .gx-chrome
const layout = (p: Page) => p.evaluate(() => {
  const h = document.querySelector('[data-ac-housing]') as HTMLElement, s = document.querySelector('.gx-chrome') as HTMLElement
  const cs = getComputedStyle(h), cols = cs.gridTemplateColumns.split(' ').map(parseFloat)
  const hr = h.getBoundingClientRect(), sr = s.getBoundingClientRect()
  // every visible panel child must sit inside the panel column (nothing clipped / spilling under the screen)
  const kids = [...h.children].filter(k => k !== s && !(k as HTMLElement).dataset.acMarquee && getComputedStyle(k).display !== 'none' && getComputedStyle(k).position !== 'absolute' && getComputedStyle(k).position !== 'fixed') as HTMLElement[]
  const spill = kids.filter(k => { const r = k.getBoundingClientRect(); return r.width > 0 && (r.right > sr.left + 1 || k.scrollWidth > k.clientWidth + 1) }).map(k => k.className.slice(0, 40) || k.tagName)
  return { grid: cs.display === 'grid', panel: cols.length > 1 ? cols[0] : 0, screenW: Math.round(sr.width), screenH: Math.round(sr.height), housingW: Math.round(hr.width), vw: innerWidth, spill }
})

// headless matches no (hover: hover) and (pointer: fine); these blink settings make it a mouse desktop, so the cabinet's side
// media block AND the page's own (voranyx's narrow-panel rules) both apply as on Alex's monitor
const DESK = '--blink-settings=primaryHoverType=2,availableHoverTypes=2,primaryPointerType=4,availablePointerTypes=4'
const browser = await puppeteer.launch({ executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required', DESK] })
try {
  const p = await browser.newPage()
  const errs: string[] = []
  p.on('pageerror', e => { if (!errs.length) console.log(`  .. first page error: ${String((e as Error).stack ?? e).slice(0, 600)}`); errs.push(String(e).slice(0, 160)) })
  for (const [w, h] of [[1280, 720], [1920, 1080]]) {
    await p.setViewport({ width: w, height: h })
    await p.goto(`${URL0}/voranyx?probe=1`, { waitUntil: 'networkidle2', timeout: 45_000 }); await sleep(1500)
    ok(await p.evaluate(() => matchMedia('(hover: hover) and (pointer: fine)').matches), `a ${w}x${h} the page sees a mouse desktop`)
    const L = await layout(p)
    console.log(`  .. ${w}x${h}: ${JSON.stringify(L)}`)
    ok(L.grid && L.panel > 0 && L.panel <= 180, `a ${w}x${h} side panel ${L.panel}px <= 180 (was 236)`)
    ok(L.screenW / L.housingW >= 0.72, `a ${w}x${h} screen ${L.screenW}px is >= 72% of the cabinet ${L.housingW}px (was 63%)`)
    ok(L.spill.length === 0, `a ${w}x${h} nothing in the panel spills or clips (${L.spill.join(', ') || 'none'})`)
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/${TAG}-${w}x${h}-title.jpg`, type: 'jpeg', quality: 80 })
  }
  // s: a live run at 1280x720
  await p.setViewport({ width: 1280, height: 720 })
  await p.goto(`${URL0}/voranyx?probe=1`, { waitUntil: 'networkidle2', timeout: 45_000 })
  await until(async () => !!(await p.evaluate(() => (window as unknown as { __arcadeSfx?: { takes: Record<string, unknown> } }).__arcadeSfx?.takes?.voranyx)), 30_000)
  await p.keyboard.press('Enter'); await sleep(2500) // takes decode at load; the run starts
  await p.evaluate(() => (window as unknown as { __vxSeed: (e: string) => boolean }).__vxSeed('storm'))
  await sleep(1200)
  const seeds = (await played(p)).filter(x => x.game === 'voranyx' && x.id === 'seed')
  console.log(`  .. seed plays: ${JSON.stringify(seeds)}`)
  ok(seeds.length === 1, `s three seeds eaten back to back play ONE seed take (${seeds.length})`)
  ok(seeds.length > 0 && seeds.every(x => typeof x.gain === 'number' && x.gain <= 0.45), `s seed take gain <= 0.45 (${seeds.map(x => x.gain).join(',')})`)
  // boost: hold Space long enough for the motes the run starts with
  await p.keyboard.down('Space'); await sleep(1500); await p.keyboard.up('Space'); await sleep(500)
  const boosts = (await played(p)).filter(x => x.game === 'voranyx' && x.id === 'boost')
  console.log(`  .. boost plays: ${boosts.length} first ${JSON.stringify(boosts[0] ?? null)}`)
  ok(boosts.length > 0, `s boost fires its take while boosting (${boosts.length} pulses)`)
  ok(boosts.length > 0 && boosts.every(x => typeof x.gain === 'number' && x.gain <= 0.2), `s boost take gain <= 0.2 (${[...new Set(boosts.map(x => x.gain))].join(',')})`)
  if (SHOTS) await p.screenshot({ path: `${SHOTS}/${TAG}-1280x720-run.jpg`, type: 'jpeg', quality: 80 })
  ok(errs.length === 0, `no page errors (${errs.length}: ${errs[0] ?? 'none'})`)
} finally { await browser.close() }
console.log(fails ? `FAIL ${fails}` : 'PASS'); process.exit(fails ? 1 : 0)
