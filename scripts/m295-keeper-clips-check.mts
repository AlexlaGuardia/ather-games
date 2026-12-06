// ── BETA M295 prod check: PLACEHOLDER KEEPER CLIPS (nothing is a statue) ────────────────────────────────────────────────
// Two anonymous keepers, each in its OWN browser (two profiles: a second tab is a background tab, rAF throttled), one party
// (a private Wilds instance). A turns on the third-person test view (?tune=1, V) so its own doll is drawn. PASS =
//   1. both live; B draws A as A's own keeper figure
//   2. A stands: A's doll plays 'idle' and breathes (root scale / head move over frames); B's view of A plays 'idle' too
//   3. A walks forward (W held): A's doll plays walk/run with the feet swinging; B's view of A plays walk/run and A's LEGS
//      move in B's window (foot-l / foot-r z change over frames, read off the figure's own limb transforms, not its position)
//   4. A jumps (Space): A's doll plays 'jump' then 'fall'; B sees A jump / fall
//   5. cast / hit / fall on demand (__keeperClips.play, cosmetic): A's doll plays each
//   6. 0 page errors
// Hooks READ: __mp, __ather, __keeperClips.all(); play() poses the doll only. 390x844.
//   npx tsx scripts/m295-keeper-clips-check.mts [--url https://ather.games]
import puppeteer, { type Page } from 'puppeteer-core'
import { DEFAULT_LOOK, LOOK_KEY, type Look } from '../src/app/shimmer/open/shared/keeper-look'
import { dismissStartCard } from './lib/start-card.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games')
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: unknown, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const errs: string[] = []
const CODE = 'kc' + Math.random().toString(36).slice(2, 8)
const launch = () => puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const brs = [await launch(), await launch()]
const poll = async (fn: () => Promise<boolean>, ms = 90000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await fn().catch(() => false)) return true; await sleep(400) } return false }
const TUT = { v: 1, live: true, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: [], gifts: ['pruner', 'spike'], b2: 'none', baitDay: null, m70: 'none', m70node: null, m70side: 'none', folded: true }
async function open(tag: string, look: Look, br: (typeof brs)[number]): Promise<Page> {
  const p = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 1280, height: 800, deviceScaleFactor: 0.6 })   // M305 desktop layout at the old 390 page's pixel count: two swiftshader windows
  p.on('pageerror', e => errs.push(`${tag}: ${String(e).slice(0, 180)}`))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument((s: any) => {
    if (sessionStorage.getItem('m295')) return; sessionStorage.setItem('m295', '1')
    localStorage.setItem('ather:shimmer:birthRune', 'star'); localStorage.setItem('ather:mp:party', s.code); localStorage.setItem(s.lk, s.look)
    localStorage.setItem('open.tutorial.v1', JSON.stringify(s.TUT)); localStorage.setItem('open.rinquest.v1', JSON.stringify({ v: 1, state: 'done', step: 0 }))
  }, { code: CODE, lk: LOOK_KEY, look: JSON.stringify(look), TUT } as any)
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=13&waymark=greg&mp=on&tune=1`, { waitUntil: 'load', timeout: 240000 })
  await dismissStartCard(p).catch(() => {})
  ok(await poll(async () => (await p.evaluate(() => (window as any).__ather?.zone?.())) === 'wilds', 240000), `1. ${tag}: in the Wilds`)
  ok(await poll(async () => (await p.evaluate(() => (window as any).__mp?.status?.())) === 'live', 120000), `1. ${tag}: the socket is live`)
  await sleep(1500)
  await p.evaluate(() => { const b = [...document.querySelectorAll('button')].find(e => e.textContent?.trim() === 'Not now') as HTMLElement | undefined; b?.click() })
  await p.mouse.click(195, 300); await sleep(500)
  return p
}
type Probe = { clip: string; limbs: Record<string, [number, number, number]> }
/** sample a figure's probe every 40 ms in the page for ms */
const sample = (p: Page, key: string, ms: number) => p.evaluate((k: string, ms: number) => new Promise<Probe[]>(r => {
  const out: Probe[] = [], t = setInterval(() => { const q = (window as any).__keeperClips?.all?.()?.[k]; if (q) out.push(JSON.parse(JSON.stringify(q))) }, 40)
  setTimeout(() => { clearInterval(t); r(out) }, ms)
}), key, ms)
/** sample until the figure has been airborne and is back on its feet (jump/fall seen, then anything else), or ms */
const sampleJump = (p: Page, key: string, ms: number) => p.evaluate((k: string, ms: number) => new Promise<Probe[]>(r => {
  const out: Probe[] = []; let air = false
  const t = setInterval(() => {
    const q = (window as any).__keeperClips?.all?.()?.[k]; if (!q) return
    out.push(JSON.parse(JSON.stringify(q)))
    if (q.clip === 'jump' || q.clip === 'fall') air = true
    else if (air) { clearInterval(t); clearTimeout(cap); r(out) }
  }, 40)
  const cap = setTimeout(() => { clearInterval(t); r(out) }, ms)
}), key, ms)
const range = (S: Probe[], limb: string, ax: number) => { const v = S.map(s => s.limbs[limb]?.[ax]).filter(x => Number.isFinite(x)) as number[]; return v.length ? Math.max(...v) - Math.min(...v) : 0 }
const clips = (S: Probe[]) => [...new Set(S.map(s => s.clip))].join(',')
try {
  const a = await open('A', DEFAULT_LOOK, brs[0])
  const b = await open('B', { ...DEFAULT_LOOK, hairStyle: 6, hair: 7, scarf: 2 }, brs[1])
  const aid = await a.evaluate(() => localStorage.getItem('ather:mp:id'))
  ok(await poll(async () => ((await b.evaluate(() => (window as any).__mp?.figures?.() ?? [])) as string[]).includes(aid ?? ''), 60000), `1. B draws A (${aid}) as A's own keeper figure`)
  // A's own doll: the third-person test view
  await a.keyboard.press('KeyV'); await sleep(1500)
  ok(await poll(async () => !!(await a.evaluate(() => (window as any).__keeperClips?.all?.()?.me)), 20000), '2. A\'s doll reports (third person on)')
  // 2 · standing
  const [i1, i2] = await Promise.all([sample(a, 'me', 3500), sample(b, aid!, 3500)])
  ok(i1.length > 5 && i1.every(s => s.clip === 'idle'), `2. A stands: its doll plays ${clips(i1)} (head y range ${range(i1, 'head', 1).toFixed(4)} m, ${i1.length} samples)`)
  ok(i1.length > 5 && range(i1, 'head', 1) > 0.004, '2. and breathes (the head moves while standing)')
  ok(i2.length > 5 && i2.filter(s => s.clip === 'idle').length > i2.length / 2, `2. B's view of standing A plays ${clips(i2)} (${i2.length} samples)`)
  // 3 · walking: A holds W
  await a.keyboard.down('KeyW'); await sleep(900)
  const [w1, w2] = await Promise.all([sample(a, 'me', 4000), sample(b, aid!, 4000)])
  await a.keyboard.up('KeyW'); await sleep(1200)
  ok(w1.some(s => s.clip === 'walk' || s.clip === 'run'), `3. A walks: its doll plays ${clips(w1)}`)
  ok(range(w1, 'foot-l', 2) > 0.1 && range(w1, 'foot-r', 2) > 0.1, `3. its feet swing (foot z range L ${range(w1, 'foot-l', 2).toFixed(3)} R ${range(w1, 'foot-r', 2).toFixed(3)} m)`)
  ok(w2.some(s => s.clip === 'walk' || s.clip === 'run'), `3. B's view of A plays ${clips(w2)} (${w2.length} samples)`)
  ok(range(w2, 'foot-l', 2) > 0.1 && range(w2, 'foot-r', 2) > 0.1, `3. A's LEGS move in B's window (foot z range L ${range(w2, 'foot-l', 2).toFixed(3)} R ${range(w2, 'foot-r', 2).toFixed(3)} m)`)
  // 4 · jump. M299 s3: the walker clamps its step to 1/20 s, so at a low frame rate (a loaded EliteDesk, swiftshader, two
  // browsers) a jump lasts longer in WALL time than the old fixed 3.5 s window: it saw 'jump' but the 'fall' came after. Wait
  // for A to stand first, then sample until A has jumped, fallen and landed again (cap 15 s). The assert is unchanged.
  await poll(async () => ((await a.evaluate(() => (window as any).__keeperClips?.all?.()?.me?.clip)) === 'idle'), 15000)
  const fps = await a.evaluate(() => new Promise<number>(r => { let n = 0; const t0 = performance.now(); const f = () => { n++; if (performance.now() - t0 < 1000) requestAnimationFrame(f); else r(n) }; requestAnimationFrame(f) }))
  const jA = sampleJump(a, 'me', 15000), jB = sampleJump(b, aid!, 15000)
  // hold Space until A is in the air (cap 4 s): at ~2 fps a 250 ms tap can fall between two frames and never be read
  await sleep(200); await a.keyboard.down('Space')
  await poll(async () => ['jump', 'fall'].includes(await a.evaluate(() => (window as any).__keeperClips?.all?.()?.me?.clip)), 4000)
  await a.keyboard.up('Space')
  const [j1, j2] = await Promise.all([jA, jB])
  console.log(`  (A at ~${fps} fps; jump window ${j1.length} samples)`)
  ok(j1.some(s => s.clip === 'jump') && j1.some(s => s.clip === 'fall'), `4. A jumps: its doll plays ${clips(j1)}`)
  ok(j2.some(s => s.clip === 'jump' || s.clip === 'fall'), `4. B sees A ${clips(j2)}`)
  // 5 · cast / hit / fall on demand
  for (const id of ['cast', 'hit', 'fall']) {
    await a.evaluate((k: string) => (window as any).__keeperClips.play(k, 1200), id)
    const S = await sample(a, 'me', 700)
    const moved = ['hand-r', 'hand-l', 'root'].some(l => range(S, l, 0) + range(S, l, 1) + range(S, l, 2) > 0.005)
    ok(S.some(s => s.clip === id) && moved, `5. ${id}: A's doll plays ${clips(S)} (limbs move: ${moved})`)
    await sleep(700)
  }
  await a.screenshot({ path: 'docs/looks/m295-keeper-clips-a.jpg', type: 'jpeg', quality: 70 }).catch(() => {})
  ok(errs.length === 0, `6. page errors: ${errs.length} ${errs.join(' | ')}`)
} finally { for (const br of brs) await br.close() }
console.log(fails ? `FAIL (${fails})` : 'ALL PASS'); process.exit(fails ? 1 : 0)
