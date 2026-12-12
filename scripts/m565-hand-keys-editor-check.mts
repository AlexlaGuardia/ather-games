// BETA M565 s1 prod check (OWNER, box, 1280x800): ANIM EDITOR HAND KEYS. On a throwaway CUSTOM keeper clip (the game never plays a
// custom clip; no built-in clip is saved, Alex's run is never touched) the hand-r key shows move + flip/turn/roll + four curl
// sliders; each turn slider turns the doll's mitt and each curl slider curls its joints (read off the skinned bones,
// __keeperClips.hands('anim')); Save -> reload keeps r + c; the clip is removed at the end. 0 page errors.
//   OWNER_KEY=... npx tsx scripts/m565-hand-keys-editor-check.mts [--url https://ather.games] [--shots dir]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync } from 'fs'
import { dismissStartCard } from './lib/start-card.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), shots = flag('--shots', ''), KEY = process.env.OWNER_KEY
if (!KEY) { console.error('no OWNER_KEY'); process.exit(2) }
if (shots) mkdirSync(shots, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0; const ok = (c: unknown, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const errs: string[] = []
const NAME = 'm565-hand-test', CK = `keeper/${NAME}`
type Key = { t: number; p?: number[]; r?: number[]; c?: number[] }
type Hands = Record<string, { r: number[]; c: number[] | null; bones: Record<string, number> | null } | null>
const br = await puppeteer.launch({ protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
let P0: Page | null = null
const post = (P: Page, body: unknown) => P.evaluate(async (b: string) => (await fetch('/shimmer/save-anim', { method: 'POST', headers: { 'content-type': 'application/json' }, body: b })).status, JSON.stringify(body))
const getAll = (P: Page) => P.evaluate(async () => (await (await fetch('/shimmer/save-anim', { cache: 'no-store' })).json()).clips) as Promise<Record<string, { tracks: Record<string, Key[]> }>>
try {
  const P = P0 = await (await br.createBrowserContext()).newPage(); await P.setViewport({ width: 1280, height: 800 })
  P.on('pageerror', e => errs.push(String(e).slice(0, 300)))
  await P.evaluateOnNewDocument('window.__name = (f) => f')
  await P.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(() => {})
  await sleep(1500)
  await P.evaluateOnNewDocument(() => { const f = window.fetch.bind(window)
    window.fetch = (u, i) => ((i?.method ?? 'GET').toUpperCase() !== 'GET' && !String(u).includes('/shimmer/save-anim')) ? Promise.resolve(new Response('{}', { status: 200 })) : f(u, i)
    navigator.sendBeacon = () => true })
  const st = () => P.evaluate(() => (window as any).__anim?.state() ?? null) as Promise<{ ready: boolean; rigs: number; clip: string; track: string; dirty: boolean; data: { tracks: Record<string, Key[]> } } | null>
  const hands = () => P.evaluate(() => (window as any).__keeperClips?.hands('anim') ?? null) as Promise<Hands | null>
  const setInput = (sel: string, v: string) => P.evaluate((sel: string, v: string) => {
    const el = document.querySelector(sel) as HTMLInputElement | null; if (!el) return false
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })); return true
  }, sel, v)
  const tap = (sel: string) => P.evaluate((sel: string) => { const e = document.querySelector(sel) as HTMLElement | null; e?.click(); return !!e }, sel)
  const text = (sel: string) => P.evaluate((sel: string) => document.querySelector(sel)?.textContent ?? '', sel)
  const waitFor = async (f: () => Promise<boolean>, ms = 60000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await f().catch(() => false)) return true; await sleep(400) } return false }
  const openEditor = async () => {
    await P.goto(`${url}/shimmer/dev/anim`, { waitUntil: 'domcontentloaded', timeout: 90000 }).catch(() => {})
    await dismissStartCard(P).catch(() => {})
    return waitFor(async () => !!(await st())?.ready && (await st())!.rigs > 0, 90000)
  }
  ok(await openEditor(), 'editor opens')
  // the throwaway custom clip: one hand-r key at t 0, a hand-l key, nothing turned or curled yet
  ok(await post(P, { key: CK, clip: { dur: 1, loop: false, custom: true, tracks: { 'hand-r': [{ t: 0, p: [0, 0, 0] }], 'hand-l': [{ t: 0, p: [0, 0, 0] }] } } }) === 200, `made ${CK} (custom: the game never plays it)`)
  ok(await openEditor(), 'editor reopens with it')
  await P.select('[data-pick=clip]', NAME); await sleep(600)
  ok((await st())?.clip === NAME, `opened ${NAME}`)
  const pickTrack = async (t: string) => { await P.evaluate((t: string) => { const e = document.querySelector(`[data-track="${t}"]`) as HTMLElement | null; (e?.querySelector('span,div') as HTMLElement | null ?? e)?.click() }, t); await sleep(300) }
  await pickTrack('hand-r')
  if ((await st())?.track !== 'hand-r') await P.evaluate(() => (window as any).__anim?.track?.('hand-r'))
  ok((await st())?.track === 'hand-r', `track hand-r (${(await st())?.track})`)
  await P.evaluate(() => (window as any).__anim.seek(0)); await sleep(300)
  const ids = await P.evaluate(() => [...document.querySelectorAll('[data-chan]')].map(e => (e as HTMLElement).dataset.chan))
  const labels = await P.evaluate(() => Object.fromEntries([...document.querySelectorAll('[data-label]')].map(e => [(e as HTMLElement).dataset.label, e.textContent])))
  ok(['p0', 'p1', 'p2', 'r0', 'r1', 'r2', 'c0', 'c1', 'c2', 'c3'].every(i => ids.includes(i)), `hand key sliders: ${ids.join(' ')}`)
  ok(labels.r0 === 'flip' && labels.r1 === 'turn' && labels.r2 === 'roll' && labels.c0 === 'index' && labels.c1 === 'middle' && labels.c2 === 'ring + pinky' && labels.c3 === 'thumb', `labels: ${JSON.stringify(labels)}`)
  const h0 = (await hands())?.['hand-r']
  ok(!!h0?.bones && Object.values(h0.bones).every(d => d === 0) && h0.r.every(x => x === 0), 'before: the mitt unturned, bones at the bake')
  // each turn slider turns the mitt (one at a time, back to 0 after)
  for (const [j, w] of [[0, 'flip'], [1, 'turn'], [2, 'roll']] as const) {
    await setInput(`[data-chan=r${j}]`, '0.6'); await sleep(500)
    const h = (await hands())?.['hand-r']
    ok(!!h && Math.abs(h.r[j] - 0.6) < 1e-6 && h.r.every((x, i) => i === j || x === 0), `${w}: the mitt turns about ${'xyz'[j]} (${h?.r.map(x => x.toFixed(2))})`)
    if (shots && j === 0) await P.screenshot({ path: `${shots}/a-editor-flip.png` })
    await setInput(`[data-chan=r${j}]`, '0'); await sleep(300)
  }
  // each curl slider curls its own joints
  const JOINTS = [['index-1', 'index-2'], ['middle-1', 'middle-2'], ['flipper-1', 'flipper-2'], ['thumb-1', 'thumb-2']]
  for (let j = 0; j < 4; j++) {
    await setInput(`[data-chan=c${j}]`, '1'); await sleep(500)
    const b = (await hands())?.['hand-r']?.bones ?? {}
    const mine = JOINTS[j].map(n => b[n]), others = JOINTS.filter((_, i) => i !== j).flat().map(n => b[n])
    ok(mine.some(d => d > 10) && others.every(d => d === 0), `${['index', 'middle', 'ring + pinky', 'thumb'][j]} +1 curls its joints (${JOINTS[j].map(n => `${n} ${b[n]}`).join(', ')}), the rest still`)
    await setInput(`[data-chan=c${j}]`, '0'); await sleep(300)
  }
  await setInput('[data-chan=c0]', '0.8')
  await setInput('[data-chan=r0]', '0.5'); await setInput('[data-chan=c3]', '-0.6'); await sleep(500)
  if (shots) await P.screenshot({ path: `${shots}/b-editor-hand-key.png` })
  const k0 = (await st())!.data.tracks['hand-r'].find(k => k.t === 0)
  ok(!!k0 && JSON.stringify(k0.r) === JSON.stringify([0.5, 0, 0]) && JSON.stringify(k0.c) === JSON.stringify([0.8, 0, 0, -0.6]), `the key holds r ${JSON.stringify(k0?.r)} c ${JSON.stringify(k0?.c)}`)
  await tap('[data-act=save]')
  ok(await waitFor(async () => !(await st())!.dirty, 20000), `saved (${await text('[data-status]')})`)
  const srv = (await getAll(P))[CK]?.tracks['hand-r']?.find(k => k.t === 0)
  ok(JSON.stringify(srv?.r) === JSON.stringify([0.5, 0, 0]) && JSON.stringify(srv?.c) === JSON.stringify([0.8, 0, 0, -0.6]), `route keeps r + c: ${JSON.stringify(srv)}`)
  // reload: the sliders read the saved key, the mitt wears it
  ok(await openEditor(), 'reloaded'); await P.select('[data-pick=clip]', NAME); await sleep(600); await pickTrack('hand-r')
  await P.evaluate(() => (window as any).__anim.seek(0)); await sleep(500)
  const back = await P.evaluate(() => Object.fromEntries(['r0', 'c0', 'c3'].map(i => [i, (document.querySelector(`[data-chan=${i}]`) as HTMLInputElement | null)?.value])))
  const h1 = (await hands())?.['hand-r']
  ok(back.r0 === '0.5' && back.c0 === '0.8' && back.c3 === '-0.6', `after reload the sliders read ${JSON.stringify(back)}`)
  ok(!!h1 && Math.abs(h1.r[0] - 0.5) < 1e-6 && (h1.bones?.['index-1'] ?? 0) > 10 && (h1.bones?.['thumb-1'] ?? 0) > 5, `after reload the mitt wears it (flip ${h1?.r[0]}, index-1 ${h1?.bones?.['index-1']} deg, thumb-1 ${h1?.bones?.['thumb-1']} deg)`)
} finally {
  if (P0) { const s = await post(P0, { key: CK, remove: true }).catch(() => 0); console.log(`  cleanup: removed ${CK} (${s})`); ok(!(await getAll(P0).catch(() => ({} as Record<string, unknown>)))[CK], 'the test clip is gone') }
  ok(errs.length === 0, `0 page errors${errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''}`)
  await br.close()
}
console.log(fails ? `\n${fails} FAILED` : '\nPASS'); process.exit(fails ? 1 : 0)
