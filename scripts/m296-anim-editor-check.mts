// BETA M296 s1: THE ANIMATION EDITOR (/shimmer/dev?mode=anim). OWNER, phone 390x844 (panels stacked) + a 1280 look (side by side).
// Proves: the page opens; ONE canvas draws both panels (first person + orbit); the Keeper rig plays its M295 clip; a slider on a
// frame with no key ADDS a key that moves the limb there; dragging the key moves it (the pose follows it); Delete removes it;
// play / pause / loop / 0.25x / scrub drive the one clock; a spirit glb opens with its own clips and plays them (bones move);
// a bone key + Save writes the clip into anim-clips.json (read from disk with --file: this box = prod's cwd) and a RELOAD opens the
// saved clip; a non-owner's GET and POST are refused (403); 0 page errors.
// It saves ONLY a spirit test clip and removes it at the end (no Keeper clip is ever saved: a saved Keeper clip is live in the game).
//   OWNER_KEY=... npx tsx scripts/m296-anim-editor-check.mts [--url https://ather.games] [--file src/app/shimmer/open/shared/anim-clips.json] [--shots dir] [--spirit spirit:luminore-rigged]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync, readFileSync } from 'fs'
import { dismissStartCard } from './lib/start-card.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), shots = flag('--shots', ''), FILE = flag('--file', ''), SPIRIT = flag('--spirit', 'spirit:luminore-rigged'), KEY = process.env.OWNER_KEY
if (shots) mkdirSync(shots, { recursive: true })
if (!KEY) { console.error('no OWNER_KEY'); process.exit(2) }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms)); let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails++ }
const errs: string[] = []
const API = `${url}/shimmer/save-anim`

{
  const g = await fetch(API, { redirect: 'manual' }), p = await fetch(API, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ key: `${SPIRIT}/x`, clip: {} }), redirect: 'manual' })
  ok(g.status === 403 && p.status === 403, `non-owner refused: GET ${g.status}, POST ${p.status}`)
  const bad = await fetch(API, { method: 'POST', headers: { 'content-type': 'application/json', cookie: 'ather_owner=wrong' }, body: JSON.stringify({ key: `${SPIRIT}/x`, clip: {} }), redirect: 'manual' })
  ok(bad.status === 403, `a wrong owner cookie refused: ${bad.status}`)
}

type St = { rig: string; clip: string; key: string; u: number; playing: boolean; rate: number; loop: boolean; dirty: boolean; ready: boolean; data: { dur: number; loop: boolean; base?: string; tracks: Record<string, { t: number; p?: number[]; r?: number[]; s?: number }[]> }; rigs: number; track: string }
const br = await puppeteer.launch({ protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
let savedKey = ''
let P0: Page | null = null
try {
const P = P0 = await (await br.createBrowserContext()).newPage(); await P.setViewport({ width: 1280, height: 800 })
P.on('pageerror', e => errs.push(String(e).slice(0, 300)))
await P.evaluateOnNewDocument('window.__name = (f) => f')
await P.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(() => {})
await sleep(1500)
await P.evaluateOnNewDocument(() => { const f = window.fetch.bind(window)
  window.fetch = (u, i) => ((i?.method ?? 'GET').toUpperCase() !== 'GET' && !String(u).includes('/shimmer/save-anim')) ? Promise.resolve(new Response('{}', { status: 200 })) : f(u, i)
  navigator.sendBeacon = () => true })
const st = () => P.evaluate(() => (window as unknown as { __anim?: { state: () => unknown } }).__anim?.state() ?? null) as Promise<St | null>
const limb = (n: string) => P.evaluate((n: string) => (window as unknown as { __anim: { limb: (n: string) => number[] | null } }).__anim.limb(n), n)
const seek = (u: number) => P.evaluate((u: number) => (window as unknown as { __anim: { seek: (u: number) => void } }).__anim.seek(u), u)
const frames = () => P.evaluate(() => (window as unknown as { __twinView?: { frames: number; stacked: boolean } }).__twinView ?? { frames: 0, stacked: false })
const setInput = (sel: string, v: string) => P.evaluate((sel: string, v: string) => {
  const el = document.querySelector(sel) as HTMLInputElement | null; if (!el) return false
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })); return true
}, sel, v)
// ⚠ DOM clicks, never P.click / P.mouse: on the box's headless swiftshader a puppeteer click (it scrolls the page) stopped EVERY
// requestAnimationFrame on the page for good (plain rAF counter froze, visibilityState stayed 'visible'): the automation layer
// stops the subject. A real browser keeps drawing.
const tap = (sel: string) => P.evaluate((sel: string) => { const e = document.querySelector(sel) as HTMLElement | null; e?.click(); return !!e }, sel).then(f => { if (!f) ok(false, `tap ${sel}: missing`) })
const shot = (n: string) => shots ? P.screenshot({ path: `${shots}/${n}.png` }) : Promise.resolve()
const waitFor = async (f: () => Promise<boolean>, ms = 60000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await f().catch(() => false)) return true; await sleep(500) } return false }
const openEditor = async () => {
  await P.goto(`${url}/shimmer/dev/anim`, { waitUntil: 'domcontentloaded', timeout: 90000 }).catch(() => {})
  await dismissStartCard(P).catch(() => {})
  return waitFor(async () => !!(await st())?.ready && (await st())!.rigs > 0, 90000)
}

// ── A: opens, one canvas, both panels, the Keeper plays ──
ok(await openEditor(), 'editor opens, the Keeper rig is in the scene, rigs listed')
const canv = await P.evaluate(() => document.querySelectorAll('[data-anim-editor] canvas').length)
const f0 = (await frames()).frames; await sleep(1500); const fr = await frames()
ok(canv === 1, `ONE canvas (${canv})`); ok(fr.frames > f0 + 3 && !fr.stacked, `the scissor pass draws (frames ${f0}->${fr.frames}); side by side at 1280 (M305 desktop only: the 390 stacked leg is retired): stacked ${fr.stacked}`)
ok(!!(await P.$('[data-panel=fp]')) && !!(await P.$('[data-panel=orbit]')), 'both panels (first person + orbit) present')
const s0 = (await st())!
ok(s0.rig === 'keeper' && s0.clip === 'idle' && s0.playing, `keeper / idle playing (${s0.rig}/${s0.clip})`)
await shot('a-keeper-390')

// ── B: transport ──
// rates on idle (3.2 s: a 1 s sample never wraps), the pose tests on walk
let a = (await st())!.u; await sleep(1000); let b = (await st())!.u
const adv1 = ((b - a) + 1) % 1
ok(adv1 > 0.1 && adv1 < 0.6, `idle plays at 1x (u ${a.toFixed(3)} -> ${b.toFixed(3)})`)
await tap('[data-rate="0.25"]'); await sleep(200)
ok((await st())!.rate === 0.25, '0.25x set')
a = (await st())!.u; await sleep(1000); b = (await st())!.u
const adv25 = ((b - a) + 1) % 1
ok(adv25 > 0.005 && adv25 < adv1 * 0.6, `0.25x plays slower (${adv25.toFixed(3)} vs ${adv1.toFixed(3)} per s)`)
await tap('[data-rate="1"]'); await P.select('[data-pick=clip]', 'walk'); await sleep(300)
ok((await st())!.clip === 'walk', 'walk opened'); await tap('[data-act=play]'); await sleep(200)
a = (await st())!.u; await sleep(800); b = (await st())!.u
ok(!(await st())!.playing && a === b, `pause holds (${a.toFixed(3)})`)
await setInput('[data-knob=scrub]', '0.6'); await sleep(300)
ok(Math.abs((await st())!.u - 0.6) < 0.01, `scrub -> u ${(await st())!.u.toFixed(3)}`)
const handA = await limb('hand-r'); await setInput('[data-knob=scrub]', '0.1'); await sleep(300); const handB = await limb('hand-r')
ok(!!handA && !!handB && Math.abs(handA[2] - handB[2]) > 0.02, `scrubbing moves the pose (hand-r z ${handA?.[2].toFixed(3)} -> ${handB?.[2].toFixed(3)})`)
const loop0 = (await st())!.loop; await tap('[data-act=loop]'); await sleep(200)
ok((await st())!.loop === !loop0, `loop toggles (${loop0} -> ${!loop0})`); await tap('[data-act=loop]'); await sleep(200)

// ── C: keys on the Keeper (never saved) ──
await seek(0.3); await sleep(300)
const before = (await st())!.data.tracks['hand-r'].length, y0 = (await limb('hand-r'))![1]
await setInput('[data-chan=p1]', '0.4'); await sleep(400)
let s = (await st())!
const k = s.data.tracks['hand-r'].find(x => Math.abs(x.t - 0.3) < 0.005)
const y1 = (await limb('hand-r'))![1]
ok(s.data.tracks['hand-r'].length === before + 1 && !!k && k.p?.[1] === 0.4, `slider on an empty frame ADDS a key (${before} -> ${s.data.tracks['hand-r'].length}, p.y ${k?.p?.[1]})`)
ok(y1 - y0 > 0.1, `the key moves the hand (y ${y0.toFixed(3)} -> ${y1.toFixed(3)})`)
ok(s.dirty, 'marked unsaved')
// drag that key to ~0.15 of the row
const ki = s.data.tracks['hand-r'].findIndex(x => Math.abs(x.t - 0.3) < 0.005)
await P.evaluate((ki: number) => {
  const d = document.querySelector(`[data-key="hand-r:${ki}"]`) as HTMLElement, row = document.querySelector('[data-track="hand-r"] > div') as HTMLElement
  const db = d.getBoundingClientRect(), rb = row.getBoundingClientRect(), y = db.top + db.height / 2
  d.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: db.left + db.width / 2, clientY: y, pointerId: 1 }))
  for (const f of [0.25, 0.2, 0.15]) window.dispatchEvent(new PointerEvent('pointermove', { clientX: rb.left + rb.width * f, clientY: y, pointerId: 1 }))
  window.dispatchEvent(new PointerEvent('pointerup', { clientX: rb.left + rb.width * 0.15, clientY: y, pointerId: 1 }))
  return [db.left, db.width, rb.left, rb.width, window.scrollY].map(v => Math.round(v))
}, ki)
await sleep(400)
s = (await st())!
const moved = s.data.tracks['hand-r'].find(x => x.p?.[1] === 0.4)
ok(!!moved && Math.abs(moved.t - 0.15) < 0.03 && !s.data.tracks['hand-r'].some(x => Math.abs(x.t - 0.3) < 0.005 && x.p?.[1] === 0.4), `dragged key moved 0.30 -> ${moved?.t}`)
await seek(moved!.t); await sleep(300)
ok(Math.abs(((await limb('hand-r'))![1]) - y1) < 0.03, `the pose followed the key to its new time (y ${(await limb('hand-r'))![1].toFixed(3)})`)
await shot('c-key-390')
await tap('[data-act=del-key]'); await sleep(300)
s = (await st())!
ok(s.data.tracks['hand-r'].length === before && !s.data.tracks['hand-r'].some(x => x.p?.[1] === 0.4), `Delete key removes it (${s.data.tracks['hand-r'].length})`)

// ── C2 (M296 s3): a LOOP's end key is its start key; the first-person panel is the game's lens ──
{
  type A3 = { scl: (n: string) => number[] | null; fp: () => { pos: number[]; pitch: number } }
  const scl = (n: string) => P.evaluate((n: string) => (window as unknown as { __anim: A3 }).__anim.scl(n), n)
  const fpEye = await P.evaluate(() => (window as unknown as { __anim: A3 }).__anim.fp())
  ok(Math.abs(fpEye.pos[0]) < 1e-6 && Math.abs(fpEye.pos[1] - 1.62) < 1e-6 && Math.abs(fpEye.pos[2]) < 1e-6 && fpEye.pitch === 0, `first person = the game's eye: EYE_STAND, level (${fpEye.pos.map(n => n.toFixed(2))} pitch ${fpEye.pitch})`)
  ok(await P.evaluate(() => !!(window as unknown as { __openHands?: { visible: () => boolean } }).__openHands?.visible()), 'the game\'s first-person gloves are drawn')
  await P.select('[data-pick=clip]', 'run'); await sleep(500)
  s = (await st())!
  ok(s.clip === 'run' && s.loop, `keeper/run opens, loop (${s.clip} ${s.loop})`)
  const root = s.data.tracks.root ?? [], last = root[root.length - 1]
  ok(!!last && last.t === 1 && JSON.stringify({ ...last, t: 0 }) === JSON.stringify(root[0]), `run: the end key = the start key on load (s ${root[0]?.s} / ${last?.s})`)
  // the seam: the pose just before the wrap = the pose at 0 (root position + scale, every limb)
  const read = async () => ({ s: await scl('root'), p: await Promise.all(['root', 'head', 'hand-l', 'hand-r', 'foot-l', 'foot-r'].map(limb)) })
  await seek(0); await sleep(250); const A = await read()
  await seek(0.99999); await sleep(250); const B = await read()
  let gap = Math.abs((A.s?.[1] ?? 0) - (B.s?.[1] ?? 9))
  A.p.forEach((v, i) => v!.forEach((x, j) => { gap = Math.max(gap, Math.abs(x - (B.p[i]?.[j] ?? 99))) }))
  ok(gap < 2e-3, `no pop at the loop seam (max gap ${gap.toFixed(5)}, root scale ${A.s?.[1]?.toFixed(3)} -> ${B.s?.[1]?.toFixed(3)})`)
  // select the END key: the playhead stays at the end (no wrap to the first key)
  await P.evaluate(() => { const d = document.querySelector('[data-track="root"] [data-linked="1"]') as HTMLElement; d.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: 0, clientY: 0 })) })
  await sleep(300); s = (await st())!
  ok(s.u > 0.99, `clicking the end key keeps the playhead at the end (u ${s.u.toFixed(4)})`)
  await shot('c2-end-key-390')
  // edit there (squash): key 0 AND the end follow
  ok(await setInput('[data-chan=s]', '1.1'), 'squash slider'); await sleep(300); s = (await st())!
  const r2 = s.data.tracks.root
  ok(r2[0].s === 1.1 && r2[r2.length - 1].s === 1.1 && r2.length === root.length, `edit at the end -> key 0 + end both 1.1 (${r2[0].s} / ${r2[r2.length - 1].s}, ${r2.length} keys)`)
  ok(s.u > 0.99, `still at the end after the edit (u ${s.u.toFixed(4)})`)
  await seek(0); await sleep(250); const s0 = (await scl('root'))?.[1]; await seek(0.99999); await sleep(250); const s1 = (await scl('root'))?.[1]
  ok(Math.abs((s0 ?? 0) - 1.1) < 2e-3 && Math.abs((s1 ?? 0) - 1.1) < 2e-3, `root scale at 0 and at the seam both 1.1 (${s0?.toFixed(3)} / ${s1?.toFixed(3)})`)
  await tap('[data-act=revert]'); await sleep(300)
  ok(!(await st())!.dirty, 'reverted (no Keeper clip saved)')
  await P.select('[data-pick=clip]', 'idle'); await sleep(300)
}

// ── D: a spirit glb: its own clips play; a bone key; Save; reload keeps it ──
await P.select('[data-pick=rig]', SPIRIT)
ok(await waitFor(async () => { const x = await st(); return !!x && x.rig === SPIRIT && x.ready && !!x.data.base }, 90000), `${SPIRIT} opens with its glb clip (${(await st())?.data.base})`)
s = (await st())!
const clipName = s.clip, bone = s.track
ok(!!bone, `bone track picked (${bone})`)
const pb = async () => { const ns = await P.evaluate(() => { const o: string[] = []; document.querySelectorAll('[data-pick=track] option').forEach(e => o.push((e as HTMLOptionElement).value)); return o }); return ns }
const bones = await pb()
// some bone moves while the glb clip plays (sample several)
const samp = async () => Promise.all(bones.slice(0, 40).map(n => limb(n)))
{ const g0 = (await frames()).frames; await sleep(800); const g1 = (await frames()).frames; ok(g1 > g0 + 2, `still drawing (frames ${g0}->${g1})`) }
const A0 = await samp(); await sleep(700); const A1 = await samp()
const maxMove = Math.max(0, ...A0.map((v, i) => v && A1[i] ? Math.hypot(v[0] - A1[i]![0], v[1] - A1[i]![1], v[2] - A1[i]![2]) : 0))
ok(maxMove > 0.002, `the spirit's own clip plays (a bone moved ${maxMove.toFixed(4)} m)`)
await shot('d-spirit-390')
await tap('[data-act=play]'); await sleep(200); await seek(0.5); await sleep(300)
await setInput('[data-chan=r0]', '0.7'); await sleep(400)
s = (await st())!
ok(!!s.data.tracks[bone]?.some(x => Math.abs(x.t - 0.5) < 0.005 && Math.abs((x.r?.[0] ?? 0) - 0.7) < 0.01), `bone key added on ${bone}`)
await tap('[data-act=save]')
ok(await waitFor(async () => /saved /.test(await P.$eval('[data-status]', e => e.textContent ?? '')), 15000), `Save: ${await P.$eval('[data-status]', e => e.textContent ?? '')}`)
savedKey = `${SPIRIT}/${clipName}`
if (FILE) { const j = JSON.parse(readFileSync(FILE, 'utf-8')); ok(!!j[savedKey]?.tracks?.[bone]?.some((x: { r?: number[] }) => Math.abs((x.r?.[0] ?? 0) - 0.7) < 0.01), `the clip landed in ${FILE} under ${savedKey}`) }
ok(await openEditor(), 'reload')
await P.select('[data-pick=rig]', SPIRIT)
ok(await waitFor(async () => { const x = await st(); return !!x && x.rig === SPIRIT && x.ready && x.clip === clipName && !!x.data.tracks[bone] }, 90000), `after reload the saved clip opens with its bone key (${(await st())?.key})`)

// ── E: 1280 = side by side ──
await P.setViewport({ width: 1280, height: 860 }); await sleep(1500)
ok(!(await frames()).stacked, 'side by side at 1280')
await shot('e-1280')
} catch (e) { ok(false, `threw: ${e}`) }
finally {
  if (savedKey && P0) {
    const r = await P0.evaluate(async (k: string) => (await fetch('/shimmer/save-anim', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ key: k, remove: true }) })).status, savedKey).catch(() => 0)
    ok(r === 200, `test clip removed (${r})`)
    if (FILE) ok(!JSON.parse(readFileSync(FILE, 'utf-8'))[savedKey], 'file clean again')
  }
  ok(errs.length === 0, `0 page errors${errs.length ? ': ' + errs.join(' | ') : ''}`)
  await br.close()
}
console.log(fails ? `FAILED ${fails}` : 'ALL PASS')
process.exit(fails ? 1 : 0)
