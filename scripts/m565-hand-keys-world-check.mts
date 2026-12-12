// BETA M565 s1 prod check (non-owner, EliteDesk: it renders the Wilds): a KEYED HAND CLIP PLAYS ON A KEEPER IN THE OPEN WORLD.
// One anonymous keeper in third person (?tune=1, V). Its run clip is swapped ON THIS PAGE ONLY (__keeperClips.swap, cosmetic:
// nothing saved or sent) for a copy of the shipped run whose hand keys turn + curl the mitts; the doll is put in 'run'
// (__keeperClips.play). PASS =
//   1. mid-run the right mitt's skinned bones read the curl (index / middle / ring+pinky joints turned > 20 deg) and its turn
//      (flip > 0.3 rad), sampled several times; the left mitt's curl changes over the cycle (interpolated between keys)
//   2. the stock run (swap null) plays with every mitt bone at the bake and no turn (an old clip plays as before)
//   3. fps + draw calls: stock run vs keyed run vs stock again, same session (renderer.info via __r3f if present), no drop beyond
//      the stock-vs-stock spread
//   4. 0 page errors
//   npx tsx scripts/m565-hand-keys-world-check.mts [--url https://ather.games] [--shots dir]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync } from 'fs'
import { KEEPER_CLIPS, type KeeperClip } from '../src/app/shimmer/open/shared/keeper-clips'
import { dismissStartCard } from './lib/start-card.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), shots = flag('--shots', '')
if (shots) mkdirSync(shots, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0; const ok = (c: unknown, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const errs: string[] = []
const TUT = { v: 1, live: true, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: [], gifts: ['pruner', 'spike'], b2: 'none', baitDay: null, m70: 'none', m70node: null, m70side: 'none', folded: true }
const poll = async (fn: () => Promise<boolean>, ms = 90000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await fn().catch(() => false)) return true; await sleep(400) } return false }
// the keyed run: the shipped run's keys, the right mitt closed (index, middle, ring+pinky +1) and flipped 0.6; the left opens and
// closes over the cycle
const run: KeeperClip = JSON.parse(JSON.stringify(KEEPER_CLIPS.run))
run.tracks['hand-r'] = (run.tracks['hand-r'] ?? [{ t: 0 }, { t: 1 }]).map(k => ({ ...k, r: [0.6, 0, 0], c: [1, 1, 1, 0.5] }))
run.tracks['hand-l'] = (run.tracks['hand-l'] ?? [{ t: 0 }, { t: 1 }]).map(k => ({ ...k, c: k.t > 0.2 && k.t < 0.8 ? [1, 1, 1, 1] : [-1, -1, -1, -1] }))
const br = await puppeteer.launch({ protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
try {
  const p: Page = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument((s: any) => {
    if (sessionStorage.getItem('m565')) return; sessionStorage.setItem('m565', '1')
    localStorage.setItem('ather:shimmer:birthRune', 'star')
    localStorage.setItem('open.tutorial.v1', JSON.stringify(s.TUT)); localStorage.setItem('open.rinquest.v1', JSON.stringify({ v: 1, state: 'done', step: 0 }))
  }, { TUT } as any)
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=13&waymark=greg&tune=1`, { waitUntil: 'load', timeout: 240000 })
  await dismissStartCard(p).catch(() => {})
  ok(await poll(async () => !!(await p.evaluate(() => (window as any).__ather?.zone?.())), 240000), `in the world (${await p.evaluate(() => (window as any).__ather?.zone?.())})`)
  await sleep(1500)
  await p.evaluate(() => { const b = [...document.querySelectorAll('button')].find(e => e.textContent?.trim() === 'Not now') as HTMLElement | undefined; b?.click() })
  await p.mouse.click(640, 400); await sleep(500)
  await p.keyboard.press('v'); await sleep(1500)
  ok(await poll(async () => !!(await p.evaluate(() => (window as any).__keeperClips?.hands?.('me'))), 60000), 'the local doll reports its mitts')
  type H = Record<string, { r: number[]; c: number[] | null; bones: Record<string, number> | null } | null>
  const hands = () => p.evaluate(() => JSON.parse(JSON.stringify((window as any).__keeperClips.hands('me')))) as Promise<H>
  /** run for ms: fps (rAF in the page) + draw calls if the renderer is reachable, and a hands sample every 300 ms */
  const leg = (ms: number) => p.evaluate((ms: number) => new Promise<{ fps: number; calls: number | null; samples: any[] }>(r => {
    const w = window as any; let n = 0; const t0 = performance.now(), samples: any[] = []
    const tick = () => { n++; if (performance.now() - t0 < ms) requestAnimationFrame(tick) }; requestAnimationFrame(tick)
    const play = setInterval(() => w.__keeperClips.play('run', 800), 300)
    const s = setInterval(() => samples.push({ clip: w.__keeperClips.all().me?.clip, h: JSON.parse(JSON.stringify(w.__keeperClips.hands('me'))) }), 300)
    setTimeout(() => { clearInterval(play); clearInterval(s); const gl = w.__r3f?.gl ?? w.__renderer; r({ fps: n / (ms / 1000), calls: gl?.info?.render?.calls ?? null, samples }) }, ms)
  }), ms)
  await p.evaluate(() => (window as any).__keeperClips.play('run', 1500)); await sleep(1000)
  const a = await leg(12000)
  const stockFlat = a.samples.filter(s => s.clip === 'run').every(s => ['hand-l', 'hand-r'].every(h => s.h[h]?.bones && Object.values(s.h[h].bones).every((d: any) => d === 0) && s.h[h].r.every((x: number) => x === 0)))
  ok(a.samples.some(s => s.clip === 'run') && stockFlat, `2. stock run: mitts at the bake, unturned (${a.samples.length} samples)`)
  await p.evaluate((c: any) => (window as any).__keeperClips.swap('run', c), run as any)
  await sleep(500)
  const b = await leg(12000)
  const mid = b.samples.filter(s => s.clip === 'run')
  const curled = mid.filter(s => { const R = s.h['hand-r']; return R?.bones && R.bones['index-1'] > 20 && R.bones['middle-1'] > 20 && R.bones['flipper-1'] > 20 && R.r[0] > 0.3 })
  ok(mid.length >= 3 && curled.length >= mid.length - 1, `1. keyed run, mid-run: right mitt curled + flipped in ${curled.length}/${mid.length} samples (e.g. ${JSON.stringify(mid[Math.floor(mid.length / 2)]?.h['hand-r'])})`)
  const lc = mid.map(s => s.h['hand-l']?.c?.[0]).filter((x: any) => typeof x === 'number') as number[]
  ok(lc.length >= 3 && Math.max(...lc) - Math.min(...lc) > 0.5, `1. left mitt curl moves over the cycle (${lc.map(x => x.toFixed(2)).join(' ')})`)
  if (shots) { await p.evaluate(() => (window as any).__keeperClips.play('run', 3000)); await sleep(600); await p.screenshot({ path: `${shots}/c-world-keyed-run.png` }) }
  await p.evaluate(() => (window as any).__keeperClips.swap('run', null))
  await sleep(500)
  const c = await leg(12000)
  console.log(`  fps: stock ${a.fps.toFixed(2)} · keyed ${b.fps.toFixed(2)} · stock ${c.fps.toFixed(2)} · calls ${a.calls} / ${b.calls} / ${c.calls}`)
  const spread = Math.abs(a.fps - c.fps), lo = Math.min(a.fps, c.fps)
  ok(b.fps >= lo - Math.max(spread, 0.15 * lo), `3. keyed-hand fps within noise of stock (keyed ${b.fps.toFixed(2)} vs stock ${a.fps.toFixed(2)} / ${c.fps.toFixed(2)})`)
  ok(a.calls === null || b.calls === null || b.calls <= a.calls + 2, `3. draw calls unchanged (${a.calls} -> ${b.calls})`)
} finally {
  ok(errs.length === 0, `4. 0 page errors${errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''}`)
  await br.close()
}
console.log(fails ? `\n${fails} FAILED` : '\nPASS'); process.exit(fails ? 1 : 0)
