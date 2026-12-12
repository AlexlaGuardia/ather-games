// BETA M565 prod check (non-owner, EliteDesk: it renders the Wilds): THE SKINNED MITTS IN THE OPEN WORLD, FOUR KEEPERS RUNNING.
// s1b (12-12) rewrite: s1's version stayed in zone 'plot' (no party, no ?mp=on) with its doll never drawn, so 0 'run' samples.
// Setup = m295's: a party Wilds (a private instance, ?mp=on&tune=1), V = third person, the doll reports before anything is read.
// THREE MORE KEEPERS are plain node sockets in the same party (no browser): each sends its packed look (lk1:, so the page draws it
// as a keeper figure on the clips) and RUNS a circle round the page's keeper at 7 m/s (gait = run through the game's own peer path:
// speed -> gaitOf -> clipForPeer). Keeper 1 says it holds a Spitter (gun.held relay). PASS =
//   R. REGRESSION (stock clips): every keeper (own doll + 3) reports both mitts, skinned (bones), each bone turn finite and < 150 deg,
//      the drawn mitt within 0.3 m of its hand (reach, skinned verts: not exploded / flung) and > 0 verts drawn; the gun keeper's
//      gun is drawn (__mp.gunsShown) and rides its right mitt (prop < 0.25 m from hand-r); old clips leave every turn at 0
//   1. KEYED RUN (__keeperClips.swap, this page only, nothing saved or sent): the running PEERS (the real gait path) and the own doll
//      (W held + Shift, forced 'run' as backup) read mid-run: right mitt curled (index / middle / ring+pinky joints > 20 deg) and flipped
//      (r.x > 0.3); the left mitt's curl changes over the cycle
//   2. the stock run back (swap null): bones back at the bake (every joint < 2 deg), no turn
//   3. FRAME COST, 4 keepers running, same session, A/B/A: ?handrig=0 (rigid mitts = before s1) / skinned (after) / ?handrig=0;
//      fps (rAF) + draw calls + triangles per frame (counted at the WebGL draw calls). Reported; the assert = skinned within the
//      before-vs-before spread or 15 %, draw calls per frame within +2 of before
//   4. 0 page errors
//   npx tsx scripts/m565-hand-keys-world-check.mts [--url https://ather.games] [--shots dir] [--legs 20000]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync } from 'fs'
import { KEEPER_CLIPS, type KeeperClip } from '../src/app/shimmer/open/shared/keeper-clips'
import { DEFAULT_LOOK, packLook, type Look } from '../src/app/shimmer/open/shared/keeper-look'
import { dismissStartCard } from './lib/start-card.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), shots = flag('--shots', ''), LEG_MS = +flag('--legs', '20000')
if (shots) mkdirSync(shots, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0; const ok = (c: unknown, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const errs: string[] = []
const CODE = 'hk' + Math.random().toString(36).slice(2, 8)
const TUT = { v: 1, live: true, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: [], gifts: ['pruner', 'spike'], b2: 'none', baitDay: null, m70: 'none', m70node: null, m70side: 'none', folded: true }
const poll = async (fn: () => Promise<boolean>, ms = 90000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await fn().catch(() => false)) return true; await sleep(400) } return false }
// the keyed run: the shipped run's keys, the right mitt closed (index, middle, ring+pinky +1) and flipped 0.6; the left opens and
// closes over the cycle
const run: KeeperClip = JSON.parse(JSON.stringify(KEEPER_CLIPS.run))
run.tracks['hand-r'] = (run.tracks['hand-r'] ?? [{ t: 0 }, { t: 1 }]).map(k => ({ ...k, r: [0.6, 0, 0], c: [1, 1, 1, 0.5] }))
run.tracks['hand-l'] = (run.tracks['hand-l'] ?? [{ t: 0 }, { t: 1 }]).map(k => ({ ...k, c: k.t > 0.2 && k.t < 0.8 ? [1, 1, 1, 1] : [-1, -1, -1, -1] }))

// ── the three socket keepers ──────────────────────────────────────────────────────────────────────────────────────────────
const LOOKS: Look[] = [{ ...DEFAULT_LOOK, hairStyle: 6, hair: 7, scarf: 2 }, { ...DEFAULT_LOOK, hair: 3, scarf: 1 }, { ...DEFAULT_LOOK, hairStyle: 2, hair: 5 }]
type Fake = { id: string; ws: WebSocket; ang: number }
let center = { x: 0, z: 0, yaw: 0 }, mode: 'run' | 'pose' = 'run'
const fakes: Fake[] = []
let tick: ReturnType<typeof setInterval> | null = null, held: ReturnType<typeof setInterval> | null = null
async function startFakes(zone: string) {
  const host = new URL(url).host, scheme = url.startsWith('https') ? 'wss' : 'ws'
  for (let i = 0; i < 3; i++) {
    const id = 'p_hk' + Math.random().toString(36).slice(2, 8)
    const q = new URLSearchParams({ player_id: id, name: `Hand ${i + 1}`, zone, instance_type: 'zone', sprite: 'lk1:' + packLook(LOOKS[i]), party: CODE })
    const ws = new WebSocket(`${scheme}://${host}/shimmer-ws/ws?${q}`)
    await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; setTimeout(() => rej(new Error('ws timeout')), 20000) })
    fakes.push({ id, ws, ang: i * 2.1 })
  }
  const R = 4, V = 7, HZ = 12
  tick = setInterval(() => fakes.forEach((f, i) => {
    if (f.ws.readyState !== WebSocket.OPEN) return
    let x: number, z: number, yaw: number
    if (mode === 'pose' && i === 0) {   // the gun keeper stands 2.6 m ahead of the page's keeper, facing it (the shot)
      x = center.x - Math.sin(center.yaw) * 2.6; z = center.z - Math.cos(center.yaw) * 2.6; yaw = center.yaw + Math.PI
    } else {
      f.ang += V / R / HZ; x = center.x + Math.cos(f.ang) * R; z = center.z + Math.sin(f.ang) * R
      yaw = Math.atan2(Math.sin(f.ang), -Math.cos(f.ang)) + Math.PI   // facing along the circle (yaw 0 looks down -Z)
    }
    f.ws.send(JSON.stringify({ type: 'move', x, y: 0, z, yaw, moving: true }))
  }), 1000 / HZ)
  const say = () => fakes[0]?.ws.readyState === WebSocket.OPEN && fakes[0].ws.send(JSON.stringify({ type: 'relay', kind: 'gun.held', data: { g: 'spitter' } }))
  say(); held = setInterval(say, 3000)
}
const stopFakes = () => { if (tick) clearInterval(tick); if (held) clearInterval(held); for (const f of fakes) try { f.ws.close(1000, 'leave') } catch { /* gone */ } }

// ── the page ───────────────────────────────────────────────────────────────────────────────────────────────────────────────
const br = await puppeteer.launch({ protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
type HandR = { r: number[]; c: number[] | null; bones: Record<string, number> | null; reach: number; verts: number; gun?: number; gunTurn?: number } | null
type H = Record<'hand-l' | 'hand-r', HandR>
try {
  const p: Page = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument(() => {   // draw calls + triangles, counted at the WebGL calls (the Wilds exposes no renderer)
    const w = window as any; w.__gls = { calls: 0, tris: 0, skinned: 0 }   // s2: skinned = draws by a skinning program (boneTexture), the mitts' share
    for (const C of [w.WebGL2RenderingContext, w.WebGLRenderingContext]) { if (!C) continue
      const P = C.prototype, tri = (mode: number, n: number) => mode === 4 ? n / 3 : mode === 5 || mode === 6 ? n - 2 : 0
      const sk = new WeakMap<object, boolean>(), up = P.useProgram
      P.useProgram = function (pr: any) { w.__glsProg = pr; return up.call(this, pr) }
      // s3: per-draw attribution: which pass (a framebuffer bound = shadow / offscreen) x skinned x index count -> draws (leg() resets it)
      const bf = P.bindFramebuffer; P.bindFramebuffer = function (t: number, fb: any) { if (t !== 0x8CA8) w.__glsFb = fb; return bf.call(this, t, fb) }
      w.__glh = {}
      const skinned = (gl: any) => { const pr = w.__glsProg; if (!pr) return false; let v = sk.get(pr); if (v === undefined) { v = gl.getUniformLocation(pr, 'boneTexture') !== null; sk.set(pr, v) } return v }
      const wrap = (k: string, f: (a: any[]) => number) => { const o = P[k]; if (!o) return; P[k] = function (...a: any[]) { w.__gls.calls++; w.__gls.tris += f(a); const sk1 = skinned(this); if (sk1) w.__gls.skinned++; const hk = `${w.__glsFb ? 'off' : 'main'}|${sk1 ? 'S' : '-'}|${k.includes('Instanced') ? 'i' : ''}${k.startsWith('drawArrays') ? a[2] : a[1]}`; w.__glh[hk] = (w.__glh[hk] ?? 0) + 1; return o.apply(this, a) } }
      wrap('drawElements', a => tri(a[0], a[1])); wrap('drawArrays', a => tri(a[0], a[2]))
      wrap('drawElementsInstanced', a => tri(a[0], a[1]) * a[4]); wrap('drawArraysInstanced', a => tri(a[0], a[2]) * a[3]) }
  })
  await p.evaluateOnNewDocument((s: any) => {
    if (sessionStorage.getItem('m565')) return; sessionStorage.setItem('m565', '1')
    localStorage.setItem('ather:shimmer:birthRune', 'star'); localStorage.setItem('ather:mp:party', s.code)
    localStorage.setItem('open.tutorial.v1', JSON.stringify(s.TUT)); localStorage.setItem('open.rinquest.v1', JSON.stringify({ v: 1, state: 'done', step: 0 }))
  }, { code: CODE, TUT } as any)
  // V (the third-person test view) is the OWNER's since M368 (12-02, tune-gate.ts): without the owner cookie the doll is never drawn
  // (s1's 0 run samples, m295's red 2-5 on 12-12). The cookie only opens ?tune=1; the keeper is this clean context's own anonymous one.
  const OWNER_KEY = process.env.OWNER_KEY
  if (OWNER_KEY) await p.setCookie({ name: 'ather_owner', value: OWNER_KEY, domain: new URL(url).hostname, path: '/', secure: url.startsWith('https'), sameSite: 'Lax' })
  else console.log('  (no OWNER_KEY: ?tune=1 / V will not open on prod)')
  const hands = (key: string) => p.evaluate((k: string) => { const h = (window as any).__keeperClips?.hands?.(k); return h ? JSON.parse(JSON.stringify(h)) : null }, key) as Promise<H | null>
  const clipOf = (key: string) => p.evaluate((k: string) => (window as any).__keeperClips?.all?.()?.[k]?.clip ?? null, key) as Promise<string | null>
  // s2: the clip's crossfade (CLIP_FADE 0.14 s = 2 frames at the edesk's ~1.6 fps): < 1 = still blending in from the last clip (no probe = 1)
  const fadeOf = (key: string) => p.evaluate((k: string) => (window as any).__keeperClips?.all?.()?.[k]?.fade ?? 1, key) as Promise<number>
  const follow = setInterval(async () => { try { const m = await p.evaluate(() => (window as any).__mp?.me?.()); if (m) center = { x: m.x, z: m.z, yaw: m.yaw } } catch { /* navigating */ } }, 500)
  /** load the Wilds (extra query), third person on, the 3 keepers drawn as figures and running */
  async function enter(extra: string, tag: string) {
    await p.goto(`${url}/shimmer/open/ather?spine=0&hour=13&waymark=greg&mp=on&tune=1${extra}`, { waitUntil: 'load', timeout: 240000 })
    await dismissStartCard(p).catch(() => {})
    ok(await poll(async () => (await p.evaluate(() => (window as any).__ather?.zone?.())) === 'wilds', 240000), `${tag}: in the Wilds`)
    ok(await poll(async () => (await p.evaluate(() => (window as any).__mp?.status?.())) === 'live', 120000), `${tag}: the socket is live`)
    await sleep(1500)
    await p.evaluate(() => { const b = [...document.querySelectorAll('button')].find(e => e.textContent?.trim() === 'Not now') as HTMLElement | undefined; b?.click() })
    await p.mouse.click(640, 400); await sleep(500)
    await p.keyboard.press('KeyV'); await sleep(1500)
    ok(await poll(async () => !!(await p.evaluate(() => (window as any).__keeperClips?.all?.()?.me)), 30000), `${tag}: third person on (the doll reports its clip)`)
    if (!fakes.length) await startFakes(await p.evaluate(() => (window as any).__mp.zone()))
    ok(await poll(async () => { const f = await p.evaluate(() => (window as any).__mp?.figures?.() ?? []) as string[]; return fakes.every(k => f.includes(k.id)) }, 90000), `${tag}: the 3 socket keepers drawn as keeper figures`)
    ok(await poll(async () => (await Promise.all(fakes.map(f => clipOf(f.id)))).filter(c => c === 'run').length >= 2, 60000), `${tag}: they RUN (peer clips ${(await Promise.all(fakes.map(f => clipOf(f.id)))).join(',')})`)
  }
  /** a frame-cost leg: fps + calls + tris per frame, the own doll forced into 'run' (the 3 peers run on their own) */
  const leg = (ms: number) => p.evaluate((ms: number) => new Promise<{ fps: number; calls: number; tris: number; skinned: number; clips: string[]; h: Record<string, number> }>(r => {
    const w = window as any; w.__glh = {}; let n = 0; const t0 = performance.now(), c0 = w.__gls.calls, tr0 = w.__gls.tris, s0 = w.__gls.skinned, clips = new Set<string>()
    const tick = () => { n++; if (performance.now() - t0 < ms) requestAnimationFrame(tick) }; requestAnimationFrame(tick)
    const play = setInterval(() => { w.__keeperClips.play('run', 800); for (const v of Object.values(w.__keeperClips.all()) as any[]) clips.add(v.clip) }, 300)
    setTimeout(() => { clearInterval(play); r({ fps: n / (ms / 1000), calls: (w.__gls.calls - c0) / Math.max(1, n), tris: (w.__gls.tris - tr0) / Math.max(1, n), skinned: (w.__gls.skinned - s0) / Math.max(1, n), clips: [...clips], h: Object.fromEntries(Object.entries(w.__glh as Record<string, number>).map(([k, v]) => [k, v / Math.max(1, n)])) }) }, ms)
  }), ms)
  const keys = () => ['me', ...fakes.map(f => f.id)]

  // ── A: before (rigid mitts) ──
  await enter('&handrig=0', 'before')
  const rigid = await hands('me')
  // s1b: the ?handrig=0 lever + the reach probe ship with fdd1177f; on a build without them the before legs are skinned too (said, not asserted)
  const LEVER = !!rigid?.['hand-r'] && rigid['hand-r'].bones === null, PROBE = typeof rigid?.['hand-r']?.reach === 'number'
  console.log(`  build: ?handrig=0 lever ${LEVER ? 'LIVE' : 'NOT on this build (before legs = skinned, frame-cost A/B/A not a before/after)'} · reach probe ${PROBE ? 'LIVE' : 'NOT on this build (reach asserts skipped)'}`)
  await sleep(8000)   // let the ground stream settle before the first reading
  const A = await leg(LEG_MS)

  // ── B: after (skinned, the shipped game) ──
  mode = 'pose'
  await enter('', 'after')
  await sleep(4000)
  // R · regression, stock clips: every keeper's mitts present, skinned, sane, the gun in the gun keeper's right mitt
  for (const k of keys()) {
    const h = await hands(k), name = k === 'me' ? 'own doll' : `keeper ${fakes.findIndex(f => f.id === k) + 1}`
    const bad = (['hand-l', 'hand-r'] as const).filter(n => { const x = h?.[n]; return !x || !x.bones || (PROBE && (!x.verts || !(x.reach > 0.02 && x.reach < 0.3))) || Object.values(x.bones).some(d => !Number.isFinite(d) || d > 150) })
    ok(h && bad.length === 0, `R. ${name}: both mitts drawn + skinned + in place (reach L ${h?.['hand-l']?.reach} R ${h?.['hand-r']?.reach} m, verts ${h?.['hand-l']?.verts}/${h?.['hand-r']?.verts}${bad.length ? ', BAD ' + bad.join(',') : ''})`)
    ok(h && (['hand-l', 'hand-r'] as const).every(n => (h[n]?.r ?? [1]).every(x => Math.abs(x) < 1e-6)), `R. ${name}: stock clips leave the mitts unturned (r ${JSON.stringify(h?.['hand-r']?.r)})`)
  }
  const shown = await p.evaluate(() => (window as any).__mp?.gunsShown?.() ?? {})
  ok(shown[fakes[0].id] === 'spitter', `R. keeper 1's Spitter is drawn (gunsShown ${JSON.stringify(shown)})`)
  const g = await hands(fakes[0].id), open = await hands(fakes[1].id)
  if (PROBE) ok(typeof g?.['hand-r']?.gun === 'number' && g['hand-r'].gun < 0.25, `R. the Spitter rides keeper 1's right mitt (prop ${g?.['hand-r']?.gun} m from the hand)`)
  console.log(`  grip: keeper 1's right mitt reach ${g?.['hand-r']?.reach} m (gun) vs keeper 2's ${open?.['hand-r']?.reach} m (empty)`)
  if (shots) { await sleep(2500); await p.screenshot({ path: `${shots}/a-world-gun-keeper.png` }) }
  mode = 'run'; await sleep(3000)
  if (shots) await p.screenshot({ path: `${shots}/b-world-four-running.png` })
  const B = await leg(LEG_MS)

  // 1 · the keyed run: the peers run it through the real gait path, the own doll with W held
  await p.evaluate((c: any) => (window as any).__keeperClips.swap('run', c), run as any)
  await p.keyboard.down('ShiftLeft'); await p.keyboard.down('KeyW')
  // s2: let 3 frames RENDER with the swapped clip before the first sample (edesk 1212-132635: every keeper, the own doll too, missed
  // its first 2 samples at fade 1.00 = bones from frames drawn before the swap, ~0.6 s a frame there)
  await p.evaluate(() => new Promise<void>(r => { let n = 0; const f = () => (++n >= 3 ? r() : requestAnimationFrame(f)); requestAnimationFrame(f) }))
  // s3: the own doll's W never holds 'run' at the edesk's ~1.6 fps (its legs read clips idle,run), so the old 1.2 s re-force restarted the
  // clip at t=0 before each sample: 8/14 samples mid-crossfade and the 6 settled ones all at the same phase (left curl 0.79 x6, edesk
  // 1212-134256). Force 'run' for the WHOLE sample window (one force, no restarts): the same applyClipPose path, read across the cycle.
  await p.evaluate(() => (window as any).__keeperClips.play('run', 60000))
  const samples: { k: string; clip: string | null; fade: number; h: H | null }[] = []
  for (let i = 0; i < 24; i++) {
    for (const k of keys()) samples.push({ k, clip: await clipOf(k), fade: await fadeOf(k), h: await hands(k) })
    if (await clipOf('me') !== 'run') await p.evaluate(() => (window as any).__keeperClips.play('run', 60000))
    await sleep(400)
  }
  await p.keyboard.up('KeyW'); await p.keyboard.up('ShiftLeft'); await p.evaluate(() => (window as any).__keeperClips.play('run', 0))
  const curled = (s: typeof samples[number]) => { const R = s.h?.['hand-r']; return !!R?.bones && R.bones['index-1'] > 20 && R.bones['middle-1'] > 20 && R.bones['flipper-1'] > 20 && R.r[0] > 0.3 }
  // s2 THE RULE (keeper-figure-view clipCurlFor): a gun hand keeps its GRIP (bones at the grip bake) under the key's curls, the key's
  // flip still turns it, and the gun turns with it (gunTurn = the gun's turn off the hand's, deg). Every free hand plays the curls.
  const gripped = (s: typeof samples[number]) => { const R = s.h?.['hand-r']; return !!R?.bones && Object.values(R.bones).every(d => d < 2) && R.r[0] > 0.3 && typeof R.gun === 'number' && R.gun < 0.25 && typeof R.gunTurn === 'number' && R.gunTurn < 2 }
  for (const k of keys()) {
    // s2: 'mid-run' = in the run clip AND past its crossfade (s1b counted the fade frames: keepers 2/3 read 19/23 + 18/22, the misses
    // a walk<->run re-entry blending in); the fade samples are counted and shown, and every settled one must hold
    const inRun = samples.filter(s => s.k === k && s.clip === 'run'), mid = inRun.filter(s => s.fade >= 1), fading = inRun.length - mid.length
    const name = k === 'me' ? 'own doll' : `keeper ${fakes.findIndex(f => f.id === k) + 1}`, gunK = k === fakes[0]?.id
    const c = mid.filter(gunK ? gripped : curled).length, lc = mid.map(s => s.h?.['hand-l']?.c?.[0]).filter(x => typeof x === 'number') as number[]
    const reach = Math.max(0, ...mid.flatMap(s => [s.h?.['hand-l']?.reach ?? 0, s.h?.['hand-r']?.reach ?? 0]))
    const missed = inRun.filter(s => !(gunK ? gripped : curled)(s)).map(s => s.fade.toFixed(2))
    ok(mid.length >= 3 && c === mid.length, `1. ${name}, mid-run: ${gunK ? 'GUN hand gripped (bones at the grip), flipped, gun in it + turned with it' : 'right mitt curled + flipped'} in ${c}/${mid.length} settled run samples (+${fading} mid-crossfade; misses at fade ${missed.join(',') || '-'}) (e.g. ${JSON.stringify(mid[Math.floor(mid.length / 2)]?.h?.['hand-r'])})`)
    ok(lc.length >= 3 && Math.max(...lc) - Math.min(...lc) > 0.5, `1. ${name}: left mitt curl moves over the cycle (${lc.map(x => x.toFixed(2)).join(' ')})`)
    if (PROBE) ok(reach > 0 && reach < 0.3, `1. ${name}: curled mitts stay in place (max reach ${reach} m)`)
  }
  if (shots) { mode = 'pose'; await sleep(2500); await p.screenshot({ path: `${shots}/c-world-keyed-run.png` }); mode = 'run' }
  const K = await leg(LEG_MS)
  // 2 · the stock run back
  await p.evaluate(() => (window as any).__keeperClips.swap('run', null)); await sleep(2000)
  const back = await Promise.all(keys().map(k => hands(k)))
  ok(back.every(h => h && (['hand-l', 'hand-r'] as const).every(n => h[n]?.bones && Object.values(h[n]!.bones!).every(d => d < 2) && h[n]!.r.every(x => Math.abs(x) < 1e-6))), `2. stock run back: every mitt at the bake, unturned`)

  // ── A': before again ──
  mode = 'run'
  await enter('&handrig=0', 'before again')
  await sleep(8000)
  const A2 = await leg(LEG_MS)
  clearInterval(follow)
  const f = (x: { fps: number; calls: number; tris: number; skinned: number }) => `${x.fps.toFixed(2)} fps · ${x.calls.toFixed(0)} calls (${x.skinned.toFixed(1)} skinned) · ${(x.tris / 1000).toFixed(1)}k tris /frame`
  console.log(`  3. four keepers running (own doll forced 'run' + 3 socket keepers):\n     before (rigid)  ${f(A)}  clips ${A.clips}\n     after (skinned) ${f(B)}  clips ${B.clips}\n     after, keyed run ${f(K)}\n     before again    ${f(A2)}  clips ${A2.clips}`)
  // s3: where the draws went: per (pass | skinned | index count) draws per frame, after vs the before legs' max, every row that moved >= 0.5
  const hk = new Set([...Object.keys(A.h), ...Object.keys(B.h), ...Object.keys(A2.h)])
  const moved = [...hk].map(k => ({ k, a: Math.max(A.h[k] ?? 0, A2.h[k] ?? 0), a1: A.h[k] ?? 0, a2: A2.h[k] ?? 0, b: B.h[k] ?? 0 })).filter(x => Math.abs(x.b - x.a) >= 0.5 || Math.abs(x.a1 - x.a2) >= 0.5).sort((x, y) => (y.b - y.a) - (x.b - x.a))
  console.log(`  3. draws per frame by pass|skinned|count (A / A2 / B):\n${moved.map(x => `     ${x.k.padEnd(22)} ${x.a1.toFixed(1)} / ${x.a2.toFixed(1)} / ${x.b.toFixed(1)}`).join('\n')}`)
  const spread = Math.abs(A.fps - A2.fps), lo = Math.min(A.fps, A2.fps)
  if (LEVER) ok(B.fps >= lo - Math.max(spread, 0.15 * lo), `3. skinned mitts' fps within noise of before (${B.fps.toFixed(2)} vs ${A.fps.toFixed(2)} / ${A2.fps.toFixed(2)})`)
  if (LEVER) ok(B.calls <= Math.max(A.calls, A2.calls) + 2, `3. draw calls per frame not up (${B.calls.toFixed(0)} vs ${A.calls.toFixed(0)} / ${A2.calls.toFixed(0)})`)
} finally {
  stopFakes()
  ok(errs.length === 0, `4. 0 page errors${errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''}`)
  await br.close()
}
console.log(fails ? `\n${fails} FAILED` : '\nPASS'); process.exit(fails ? 1 : 0)
