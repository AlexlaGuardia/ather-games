// ── M345 s2 / M359: THE LANTERN WELL GRAYBOX behind ?mugroom=1 (sprites-M345room, 12-02) ──────────────────────────────────────────
// PROD, 1280x800, non-owner (EliteDesk via tools/edesk-check.sh). ?mugroom=1&nyxtestcards=x,z stands ONE local card table (this page
// only, nothing saved: continent/nyx-layer.ts). E at it opens the QUEUE PANEL: 4 chairs, JOIN, HOW TO PLAY (placeholder slide),
// buy-in; JOIN swaps to LEAVE and 'Table fills in m:ss' counts down from 5:00; LEAVE gives the chair back; private PLAY loads the
// room: the canvas draws, the table is emissive mana, three stand-ins, /magii answers on the table, fps read; Leave closes; 0 errors.
// Flag off is the old M345 check (scripts/m345-card-table-check.mts --leg builder).
//   npx tsx scripts/m345-mugroom-check.mts [--url https://ather.games] [--gl d3d12|swiftshader] [--out dir] [--b64 1]
import puppeteer from 'puppeteer-core'
import { skipMagiTutorial } from './lib/magi-tutorial.mts'  // M401 s5: the lesson offer now shows on desktop too
import { readFileSync, mkdirSync } from 'node:fs'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), out = flag('--out', '/tmp/m345-mugroom'), gl = flag('--gl', 'd3d12'), B64 = flag('--b64', '0') === '1'
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const errs: string[] = []
const poll = async (f: () => Promise<boolean>, ms = 60000) => { for (let t = 0; t < ms; t += 500) { if (await f().catch(() => false)) return true; await sleep(500) } return false }
type W = any
const glArgs = gl === 'd3d12' ? ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
const glEnv = gl === 'd3d12' ? { ...process.env, GALLIUM_DRIVER: 'd3d12', LD_LIBRARY_PATH: ['/usr/lib/wsl/lib', process.env.LD_LIBRARY_PATH].filter(Boolean).join(':') } : process.env
const br = await puppeteer.launch({ env: glEnv as Record<string, string>, protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', ...glArgs] })
const shots: string[] = []
const shot = async (p: any, name: string) => { try { await p.screenshot({ path: `${out}/${name}.jpg`, type: 'jpeg', quality: 82 }); shots.push(`${name}.jpg`) } catch { /* slow frame */ } }

try {
  const cont = JSON.parse(readFileSync('public/open/continent.json', 'utf8')) as { places: { id: string; x: number; z: number }[] }
  const rh = cont.places.find(p => p.id === 'rune-hold')!
  const open = async (q: string, tag: string) => {
    const p = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 1280, height: 800 })
    await skipMagiTutorial(p)  // M401 s5: past the first-visit lesson offer (desktop too)
    p.on('pageerror', e => errs.push(`${tag}: ${String(e).slice(0, 200)}`)); await p.evaluateOnNewDocument('window.__name = (f) => f')
    await p.evaluateOnNewDocument(() => { try { localStorage.setItem('ather:shimmer:birthRune', 'star') } catch { /* */ } })
    await p.goto(`${url}/shimmer/open/continent?hour=13${q}`, { waitUntil: 'load', timeout: 300000 })
    ok(await poll(async () => p.evaluate(() => !!(window as W).__drive?.footTp && !!(window as W).__drive?.foot), 300000), `${tag}: the continent is up`)
    if (tag === 'game') {
      // s3: a fresh keeper now wakes into the game OPENING (M432/M521), which moves the keeper and closed the panel mid-queue (12-10
      // run: LEAVE gone 0.7 s after JOIN). Seed past it exactly as m517 s3 does (spine act 1, intro heard), then reload.
      ok(await poll(async () => p.evaluate(() => Object.keys(localStorage).some(k => k.includes('open.spine.v1'))), 120000), `${tag}: the spine is written (seed past the opening)`)
      await p.evaluateOnNewDocument(`(() => { try { for (const k of Object.keys(localStorage)) if (k.includes('open.spine.v1')) { const o = JSON.parse(localStorage.getItem(k) || 'null'); if (o && o.act === 1 && !o.intro) { o.intro = true; localStorage.setItem(k, JSON.stringify(o)) } } } catch (e) {} })()`)
      await p.reload({ waitUntil: 'load', timeout: 300000 })
      ok(await poll(async () => p.evaluate(() => !!(window as W).__drive?.footTp && !!(window as W).__drive?.foot), 300000), `${tag}: reloaded past the opening`)
      ok(!(await p.evaluate(() => !!((window as W).__open?.state?.() && (window as W).__open.state().step !== 'done'))), `${tag}: the opening is not running`)
    }
    await sleep(2000); await p.keyboard.press('KeyW'); await sleep(800)
    return p
  }
  const probe = await open('', 'probe')
  const spot = await probe.evaluate((x0: number, z0: number) => {
    const g = (window as W).__drive.ground as (x: number, z: number) => number
    for (let r = 250; r < 1200; r += 50) for (let a = 0; a < 12; a++) {
      const x = x0 + Math.cos(a * Math.PI / 6) * r, z = z0 + Math.sin(a * Math.PI / 6) * r
      let lo = Infinity, hi = -Infinity
      for (let dx = -16; dx <= 16; dx += 4) for (let dz = -16; dz <= 16; dz += 4) { const h = g(x + dx, z + dz); lo = Math.min(lo, h); hi = Math.max(hi, h) }
      if (lo > 1 && hi - lo < 1.5) return { x: Math.round(x), z: Math.round(z) }
    }
    return null
  }, rh.x, rh.z) as { x: number; z: number } | null
  // flag OFF on prod: the test hook stands nothing (it is a dev hook unless ?mugroom=1)
  const offPois = await probe.evaluate(() => ((window as W).__propPois?.pois() ?? []).filter((x: any) => x.role === 'cards').length) as number
  await probe.browserContext().close()
  ok(!!spot, `an open spot near Rune Hold: ${JSON.stringify(spot)}`)
  if (!spot) throw new Error('no spot')
  const p = await open(`&mugroom=1&nyxtestcards=${spot.x},${spot.z}&nyxclear=0`, 'game')
  const pois = await p.evaluate(() => ((window as W).__propPois?.pois() ?? []).filter((x: any) => x.role === 'cards')) as any[]
  ok(pois.length === 1 && pois[0].open === 'cards:magii', `?mugroom=1 stands one local card table -> cards:magii (${pois.length}; flag-off page had ${offPois} test tables)`)
  let reach: any = null, reachPitch = -0.35
  for (const pitch of [-0.35, -0.5, -0.2]) {
    await p.evaluate((x: number, z: number, pt: number) => (window as W).__drive.footTp(x, z + 2.2, 0, pt), spot.x, spot.z, pitch)
    if (await poll(async () => !!(await p.evaluate(() => (window as W).__propPois?.reach() ?? null)), 20000)) { reach = await p.evaluate(() => (window as W).__propPois.reach()); reachPitch = pitch; break }
  }
  ok(reach?.open === 'cards:magii', `walking up puts the table in reach (${reach?.name ?? 'none'}, pitch ${reachPitch})`)
  await shot(p, 'a-table')
  await p.keyboard.press('KeyE')
  ok(await poll(async () => p.evaluate(() => !!document.querySelector('[data-panel="card-table"][data-mug="queue"]')), 15000), 'E opens the QUEUE PANEL (not the old frame)')
  const panel = await p.evaluate(() => ({ chairs: document.querySelectorAll('[data-testid="mug-chair"]').length, join: document.querySelector('[data-testid="mug-join"]')?.textContent,
    rules: document.querySelector('[data-testid="mug-rules"]')?.textContent, play: document.querySelector('[data-testid="mug-play"]')?.textContent, text: (document.querySelector('[data-mug="queue"]') as HTMLElement)?.innerText ?? '' })) as any
  ok(panel.chairs === 4 && panel.join === 'JOIN' && panel.rules === 'HOW TO PLAY' && panel.play === 'PLAY', `panel: ${panel.chairs} chairs, ${panel.join}, ${panel.rules}, ${panel.play}`)
  ok(/Card table/.test(panel.text) && /Buy-in/.test(panel.text) && /Marks/.test(panel.text) && /Winner takes all/.test(panel.text) && /Empty seats are filled for you/.test(panel.text), 'panel words: Card table, Buy-in, Marks, Winner takes all, Empty seats are filled for you')
  const jb = await p.evaluate(() => getComputedStyle(document.querySelector('[data-testid="mug-join"]')!).backgroundColor) as string
  // s3: the queue panel is a sit-down, not a popup over a running world: the world sleeps under it, and no HUD piece (hotbar, compass,
  // minimap, Marks, mana orb, prompts, subtitles) is on top of it at its usual spot (12-10 before: all of them over the scrim)
  await sleep(600)
  const under = await p.evaluate(() => { const pts: [string, number, number][] = [['hotbar', 250, 50], ['compass', 640, 30], ['minimap', 1190, 85], ['marks', 1220, 248], ['mana orb', 1155, 705], ['health', 120, 750], ['prompt', 55, 113], ['subtitle', 640, 650]]
    return pts.filter(([, x, y]) => !document.elementFromPoint(x, y)?.closest('[data-panel="card-table"]')).map(([n]) => n) }) as string[]
  ok(under.length === 0, `the queue panel covers the whole HUD (not over it: ${under.join(', ') || 'none'})`)
  const it = await p.evaluate(() => { const i = (window as W).__interior; return i ? { paused: i.paused(), tags: i.tags(), f0: i.frames() } : null }) as any
  await sleep(1500)
  const f1 = await p.evaluate(() => (window as W).__interior?.frames() ?? -1) as number
  ok(!!it && it.paused && it.tags.includes('card-queue') && f1 === it.f0, `the world sleeps under the queue panel (${JSON.stringify(it?.tags)}, paused ${it?.paused}, world frames ${it?.f0} -> ${f1})`)
  await shot(p, 'b-panel')
  // buy-in clamps to 50-50,000
  await p.click('[data-testid="mug-buyin"]', { clickCount: 3 }); await p.keyboard.type('999999'); await p.click('[data-testid="mug-chairs"]'); await sleep(300)
  const bi = await p.evaluate(() => (document.querySelector('[data-testid="mug-buyin"]') as HTMLInputElement).value)
  ok(bi === '50000', `buy-in clamps to 50,000 (${bi})`)
  await p.click('[data-testid="mug-rules"]')
  ok(await poll(async () => p.evaluate(() => !!document.querySelector('[data-testid="mug-rules-slide"]')), 5000), 'HOW TO PLAY opens the rules slides (placeholder slide)')
  await shot(p, 'c-rules')
  await p.keyboard.press('Escape'); await sleep(400)
  ok(await p.evaluate(() => !document.querySelector('[data-testid="mug-rules-slide"]') && !!document.querySelector('[data-mug="queue"]')), 'Esc closes the slides, the panel stays')
  await p.click('[data-testid="mug-join"]')
  ok(await poll(async () => p.evaluate(() => document.querySelector('[data-testid="mug-leave"]')?.textContent === 'LEAVE'), 5000), 'JOIN swaps to LEAVE')
  await sleep(700)   // the button's colour transition (150 ms) must settle before it is read
  const lb = await p.evaluate(() => getComputedStyle(document.querySelector('[data-testid="mug-leave"]')!).backgroundColor) as string
  // green vs red by hue: rgb() -> g > r / r > g; lab()/oklab() -> the a axis is < 0 green, > 0 red (Tailwind v4 colours come back as lab/oklab)
  const hue = (c: string) => { const v = (c.match(/-?[\d.]+/g) ?? []).map(Number); return /^rgb/.test(c) ? (v[0] > v[1] ? 'red' : v[1] > v[0] ? 'green' : '?') : /lab/.test(c) ? (v[1] > 0 ? 'red' : v[1] < 0 ? 'green' : '?') : '?' }
  ok(hue(jb) === 'green' && hue(lb) === 'red', `the round button turns from green (${jb}) to red (${lb})`)
  const seated = await p.evaluate(() => [...document.querySelectorAll('[data-testid="mug-chair"]')].filter(c => (c as HTMLElement).dataset.seated === '1').length)
  ok(seated === 1, `you take a chair (${seated} seated)`)
  const t1 = await p.evaluate(() => document.querySelector('[data-testid="mug-timer"]')?.textContent ?? '') as string
  await sleep(3200)
  const t2 = await p.evaluate(() => document.querySelector('[data-testid="mug-timer"]')?.textContent ?? '') as string
  const sec = (s: string) => { const m = /Table fills in (\d+):(\d\d)/.exec(s); return m ? +m[1] * 60 + +m[2] : NaN }
  ok(/^Table fills in [45]:\d\d$/.test(t1) && sec(t1) >= 295 && sec(t2) < sec(t1) && sec(t1) - sec(t2) <= 5, `the clock counts down from 5:00 (${t1} -> ${t2})`)
  await shot(p, 'd-joined')
  await p.click('[data-testid="mug-leave"]'); await sleep(400)
  ok(await p.evaluate(() => !!document.querySelector('[data-testid="mug-join"]') && document.querySelector('[data-testid="mug-timer"]')?.textContent === ''), 'LEAVE gives the chair back and the clock goes')
  await p.click('[data-testid="mug-play"]')
  ok(await poll(async () => p.evaluate(() => !!document.querySelector('[data-mug="room"] canvas') && !!(window as W).__mugRoom), 15000), 'private PLAY loads the Lantern Well room')
  await sleep(4000)
  const room = await p.evaluate(() => { const m = (window as W).__mugRoom; return { fps: m.fps(), calls: m.calls(), tris: m.tris(), table: m.table(), standIns: m.standIns } }) as any
  ok(room.table.emissive === 0x8a5cff && room.table.intensity > 0.8, `the table is emissive mana (#${room.table.emissive.toString(16)} x${room.table.intensity.toFixed(2)})`)
  ok(room.standIns === 3 && room.calls > 20, `three hooded stand-ins, the room draws (${room.calls} calls, ${room.tris} tris)`)
  // the canvas is not black: sample the middle (the table) through a screenshot-free read
  const lit = await p.evaluate(() => { const c = document.querySelector('[data-mug="room"] canvas') as HTMLCanvasElement, g = document.createElement('canvas'); g.width = 64; g.height = 40
    const x = g.getContext('2d')!; x.drawImage(c, 0, 0, 64, 40); const d = x.getImageData(0, 0, 64, 40).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += d[i] + d[i + 1] + d[i + 2]; return s / (d.length / 4) / 3 })
  ok(lit > 4, `the room is lit by the table (mean ${lit.toFixed(1)}/255)`)
  ok(room.fps > 20, `fps sane at 1280 (room ${room.fps.toFixed(1)}; same page, world behind)`)
  // s3: every seated player is in view, above the cards, and lit: each stand-in's head is on screen, the game frame is not over it,
  // and the canvas around it is brighter than the dark wall (12-10 before: black robes on a black room, the frame over the far seat)
  const heads = await p.evaluate(() => { const m = (window as W).__mugRoom, c = document.querySelector('[data-mug="room"] canvas') as HTMLCanvasElement
    if (!m.heads) return null
    const g = document.createElement('canvas'); g.width = c.clientWidth; g.height = c.clientHeight; const x = g.getContext('2d')!; x.drawImage(c, 0, 0, g.width, g.height)
    return (m.heads() as { x: number; y: number; z: number }[]).map(h => { const top = document.elementFromPoint(h.x, h.y)
      let s = 0, n = 0; if (h.x >= 0 && h.y >= 0 && h.x < g.width && h.y < g.height) { const d = x.getImageData(Math.max(0, h.x - 14), Math.max(0, h.y + 8), 28, 36).data; for (let i = 0; i < d.length; i += 4) { s += (d[i] + d[i + 1] + d[i + 2]) / 3; n++ } }
      return { x: Math.round(h.x), y: Math.round(h.y), z: h.z, onCanvas: top?.tagName === 'CANVAS', lum: n ? s / n : 0 } }) }) as any[] | null
  ok(!!heads && heads.length === 3 && heads.every(h => h.x > 20 && h.x < 1260 && h.y > 20 && h.y < 780 && h.z < 1), `all three seated players are in view (${JSON.stringify(heads?.map(h => [h.x, h.y]))})`)
  ok(!!heads && heads.every(h => h.onCanvas), `no game frame over a seated player (${JSON.stringify(heads?.map(h => h.onCanvas))})`)
  ok(!!heads && heads.every(h => h.lum > 18), `each seated player is lit, not black on black (body mean ${JSON.stringify(heads?.map(h => +h.lum.toFixed(1)))}/255)`)
  const game = await poll(async () => p.evaluate(() => { const f = document.querySelector('[data-testid="card-table-frame"]') as HTMLIFrameElement | null
    const d = f?.contentDocument; return !!d && /Sit Down/.test(d.body?.innerText ?? '') && f!.contentWindow!.location.pathname === '/magi' }), 60000)
  ok(game, 'the /magii game answers on the table (Sit Down)')
  // s3: the smaller frame must still show its Sit Down without scrolling (12-10 after-1: 46vh hid it below the fold)
  const sit = await p.evaluate(() => { const f = document.querySelector('[data-testid="card-table-frame"]') as HTMLIFrameElement, d = f.contentDocument!
    const b = [...d.querySelectorAll('button')].find(x => /Sit Down/.test(x.textContent ?? '')); if (!b) return null
    const r = b.getBoundingClientRect(); return { bottom: Math.round(r.bottom), h: f.contentWindow!.innerHeight, scroll: Math.round(d.scrollingElement?.scrollTop ?? 0) } }) as any
  ok(!!sit && sit.bottom <= sit.h && sit.scroll === 0, `Sit Down is in view on the table without scrolling (${JSON.stringify(sit)})`)
  await sleep(1500); await shot(p, 'e-room')
  // hide the game frame for one shot of the bare room
  await p.evaluate(() => { (document.querySelector('[data-testid="card-table-frame"]') as HTMLElement).style.visibility = 'hidden' }); await sleep(600); await shot(p, 'f-room-bare')
  await p.click('[data-testid="card-table-leave"]')
  ok(await poll(async () => p.evaluate(() => !document.querySelector('[data-panel="card-table"]') && !(window as W).__mugRoom), 10000), 'Leave gets up: the room is gone')
  console.log(`  READING room fps ${room.fps.toFixed(1)} · calls ${room.calls} · tris ${room.tris} · gl ${gl}`)
  await p.browserContext().close()
} catch (e) { ok(false, `threw: ${String(e).slice(0, 300)}`) } finally { await br.close() }
if (errs.length) { console.log(`page errors:\n  ${errs.slice(0, 8).join('\n  ')}`); fails += errs.length } else console.log('✓ 0 page errors')
if (B64) for (const f of shots) { try { console.log(`B64_BEGIN ${f}\n${readFileSync(`${out}/${f}`).toString('base64')}\nB64_END`) } catch { /* */ } }
console.log(fails ? `\nRESULT FAIL (${fails})` : '\nRESULT PASS')
process.exit(fails ? 1 : 0)
