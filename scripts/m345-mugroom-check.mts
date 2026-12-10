// ── M345 s2 / M359: THE LANTERN WELL GRAYBOX behind ?mugroom=1 (sprites-M345room, 12-02) ──────────────────────────────────────────
// PROD, 1280x800, non-owner (EliteDesk via tools/edesk-check.sh). ?mugroom=1&nyxtestcards=x,z stands ONE local card table (this page
// only, nothing saved: continent/nyx-layer.ts). E at it opens the QUEUE PANEL: 4 chairs, JOIN, HOW TO PLAY (placeholder slide),
// buy-in; JOIN swaps to LEAVE and 'Table fills in m:ss' counts down from 5:00; LEAVE gives the chair back; private PLAY loads the
// room: the canvas draws, the table is emissive mana, three stand-ins, fps read; Leave closes; 0 errors.
// s4: the room deals its OWN match (no phone-Magi screen / iframe), a name over each seat, one prompt line, the buy-in unchanged from
// the panel through JOIN into the room, a hand of eight; you draw + discard and the regulars play the turn back to you.
// s5: HOW TO PLAY = the five signed rules slides (lark 12-10b) with Next/Done; the room prompts say Click, not Tap.
// s6: every dealt card has its rune corner mark + the creature art; the Call Magi button shows on a made hand (rigged by a check hook) and one click wins.
// s7: every rune name in the deck fits its card label in full (no ellipsis); a visitor's room has NO rigMade; then the owner leg
//   (OWNER_KEY, the EliteDesk's owner.env) re-enters as owner, rigMade is there, and the rigged Call shows 'You win with N points!' (lark 12-06a).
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
// s4: a number input ignores a triple-click select, so typing APPENDED ('50' + '500' = 50500): clear it with select-all + Backspace
const typeBuyIn = async (p: any, v: string) => { await p.click('[data-testid="mug-buyin"]'); await p.keyboard.down('Control'); await p.keyboard.press('KeyA'); await p.keyboard.up('Control'); await p.keyboard.press('Backspace'); await p.keyboard.type(v) }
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
    const up = await poll(async () => p.evaluate(() => !!(window as W).__drive?.footTp && !!(window as W).__drive?.foot && !!(window as W).__drive?.ground), 300000)
    ok(up, `${tag}: the continent is up`)
    // s4: stop here with the reason, not a TypeError further on (12-10 box llvmpipe run: never up in 300 s, then "reading 'ground'")
    if (!up) throw new Error(`${tag}: the continent never came up (a software-GL box browser is too slow for the world: run on the EliteDesk)`)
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
  await typeBuyIn(p, '999999'); await p.click('[data-testid="mug-chairs"]'); await sleep(300)
  const bi = await p.evaluate(() => (document.querySelector('[data-testid="mug-buyin"]') as HTMLInputElement).value)
  ok(bi === '50000', `buy-in clamps to 50,000 (${bi})`)
  // s4: then a real stake; it must ride unchanged through JOIN / LEAVE into the room (12-10 review: 50 before, 50000 after JOIN)
  await typeBuyIn(p, '500'); await p.click('[data-testid="mug-chairs"]'); await sleep(300)
  const biOf = () => p.evaluate(() => (document.querySelector('[data-testid="mug-buyin"]') as HTMLInputElement).value) as Promise<string>
  const bi0 = await biOf()
  ok(bi0 === '500', `buy-in set to 500 (${bi0})`)
  await p.click('[data-testid="mug-rules"]')
  ok(await poll(async () => p.evaluate(() => !!document.querySelector('[data-testid="mug-rules-slide"]')), 5000), 'HOW TO PLAY opens the rules slides')
  // s5: the five SIGNED rules slides (lark 12-10b rules.1-5) in order, Next on 1-4 and Done on 5 (signed hint.next / hint.done)
  const RULES = [['The cards', 'Border color is the element, the corner mark is the rune, the creature is the spirit.'],
    ['Three sets', 'Build three sets of three cards. That hand wins.'],
    ['What makes a set', 'Three cards of one element and rune. All alike is a Triad worth 40, all different spirits a Spectrum worth 25.'],
    ['Your turn', 'Draw a card from the deck. Then discard one card you do not need.'],
    ['Call Magi', 'When your hand is three sets, call Magi. The first to call wins the table.']]
  const slideOf = () => p.evaluate(() => ({ title: document.querySelector('[data-testid="mug-rules-title"]')?.textContent ?? '', body: document.querySelector('[data-testid="mug-rules-body"]')?.textContent ?? '',
    count: document.querySelector('[data-testid="mug-rules-count"]')?.textContent ?? '', btn: document.querySelector('[data-testid="mug-rules-next"]')?.textContent?.trim() ?? '' })) as Promise<any>
  for (let i = 0; i < RULES.length; i++) {
    const sl = await slideOf(), last = i === RULES.length - 1
    ok(sl.title === RULES[i][0] && sl.body === RULES[i][1] && sl.count === `${i + 1} / 5` && sl.btn === (last ? 'Done' : 'Next'), `rules slide ${i + 1}/5: ${sl.title} | ${sl.body} [${sl.count}, ${sl.btn}]`)
    await shot(p, `c-rules-${i + 1}`)
    if (!last) { await p.click('[data-testid="mug-rules-next"]'); await sleep(250) }
  }
  await p.click('[data-testid="mug-rules-next"]'); await sleep(300)
  ok(await p.evaluate(() => !document.querySelector('[data-testid="mug-rules-slide"]') && !!document.querySelector('[data-mug="queue"]')), 'Done closes the slides, the panel stays')
  await p.click('[data-testid="mug-rules"]'); await sleep(300)
  ok((await slideOf()).title === RULES[0][0], 'HOW TO PLAY reopens on slide 1')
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
  const biJ = await biOf(), biLocked = await p.evaluate(() => (document.querySelector('[data-testid="mug-buyin"]') as HTMLInputElement).disabled)
  ok(biJ === bi0 && biLocked, `the buy-in is unchanged across JOIN and locked while seated (${bi0} -> ${biJ}, locked ${biLocked})`)
  await shot(p, 'd-joined')
  await p.click('[data-testid="mug-leave"]'); await sleep(400)
  ok(await biOf() === bi0, 'the buy-in is unchanged after LEAVE')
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
  // s4: the table's OWN interface, not the phone Magi's (Alex 12-08: same engine, completely different interface). No frame, no
  // phone start screen (title + blurb, deck picker, stake row, Sit Down), no play coins: the panel already chose the stake.
  // s5: whole words only: a dealt Freeze card (magii data) read as the phone's 'Free' stake (prod run 12-10 11:1x, false red).
  const phone = await p.evaluate(() => { const r = document.querySelector('[data-mug="room"]') as HTMLElement, t = r?.innerText ?? ''
    return { frames: document.querySelectorAll('[data-mug="room"] iframe, [data-testid="card-table-frame"]').length, words: ['Sit Down', 'A tavern card game', 'play coins', 'Free'].filter(w => new RegExp(`\\b${w}\\b`).test(t)) } }) as any
  ok(phone.frames === 0 && phone.words.length === 0, `no phone-Magi screen in the room (frames ${phone.frames}, phone words ${JSON.stringify(phone.words)})`)
  const m0 = await p.evaluate(() => (window as W).__mugRoom.match?.() ?? null) as any
  const biRoom = await p.evaluate(() => document.querySelector('[data-testid="mug-buyin-room"]')?.textContent ?? '') as string
  ok(!!m0 && m0.buyIn === Number(bi0) && biRoom.includes(bi0) && /Marks/.test(biRoom), `the room plays at the panel's buy-in (${m0?.buyIn}; "${biRoom}")`)
  ok(!!m0 && m0.phase === 'playing' && m0.hand === 8 && m0.current === 0 && m0.turnPhase === 'draw' && m0.deck === 64, `a hand is dealt straight into play (${JSON.stringify(m0)})`)
  const cards0 = await p.evaluate(() => document.querySelectorAll('[data-testid="mug-card"]').length)
  ok(cards0 === 8, `eight cards in the room's own hand (${cards0})`)
  // a name over each seat, right above its player
  const labels = await p.evaluate(() => { const hs = (window as W).__mugRoom.heads() as { x: number; y: number }[]
    return [...document.querySelectorAll('[data-testid="mug-seat-label"]')].map((e, i) => { const r = e.getBoundingClientRect(), h = hs[i]
      return { name: (e as HTMLElement).innerText.trim(), dx: Math.round(r.left + r.width / 2 - h.x), above: Math.round(h.y - r.bottom) } }) }) as any[]
  ok(labels.length === 3 && labels.map(l => l.name).join() === 'Renna,Dorik,Brenn' && labels.every(l => Math.abs(l.dx) < 40 && l.above > 0 && l.above < 120),
    `a name over each seat (${JSON.stringify(labels)})`)
  const promptOf = () => p.evaluate(() => document.querySelector('[data-testid="mug-prompt"]')?.textContent ?? '') as Promise<string>
  const pr0 = await promptOf()
  ok(pr0 === 'Your turn. Click the deck to draw a card.', `one prompt line says what to do, desktop Click (signed 12-10b hint.3.desktop) (${pr0})`)
  await sleep(800); await shot(p, 'e-room')
  // play a turn: draw from the deck, discard a card, the regulars play theirs and hand it back
  await p.click('[data-testid="mug-deck"]'); await sleep(400)
  const m1 = await p.evaluate(() => (window as W).__mugRoom.match()) as any, pr1 = await promptOf()
  ok(m1.hand === 9 && m1.turnPhase === 'discard' && pr1 !== pr0 && pr1.length > 0, `the deck draws a ninth card and the prompt moves on (${m1.hand}, ${pr1})`)
  ok(pr1 === 'Click a card to discard it.', `discard prompt says Click (signed 12-10b table.discard) (${pr1})`)
  await shot(p, 'f-drawn')
  // s6: every dealt card carries its rune corner mark (the shared R1 chip) and the creature (the shared C art), in the table's own frame
  const faces = await p.evaluate(() => [...document.querySelectorAll('[data-testid="mug-card"]')].map(b => {
    const r = b.querySelector('[data-testid="mug-card-rune"]') as HTMLImageElement | null, a = b.querySelector('[data-testid="mug-card-art"]') as HTMLImageElement | null
    return { rune: r?.dataset.rune ?? '', runeSrc: r?.getAttribute('src') ?? '', runeOk: !!r && r.complete && r.naturalWidth > 0 && r.getBoundingClientRect().width >= 14, art: !!a && a.complete && a.naturalWidth > 0, artSrc: a?.getAttribute('src') ?? '', text: (b as HTMLElement).innerText }
  })) as { rune: string; runeSrc: string; runeOk: boolean; art: boolean; artSrc: string; text: string }[]
  ok(faces.length === 9 && faces.every(f => f.runeOk && f.runeSrc === `/open/icons/chip-${f.rune.toLowerCase()}.svg` && f.text.includes(f.rune)), `a rune corner mark on every dealt card (${faces.map(f => `${f.rune}:${f.runeOk ? 'ok' : 'MISSING'}`).join(' ')})`)
  ok(faces.every(f => f.art && /^\/magii\/c\/[a-z]+_(mana|storm|earth|water)\.webp$/.test(f.artSrc)), `the creature on every dealt card (shared C art, not the non-commercial old PNGs) (${faces.filter(f => !f.art).length} missing)`)
  // s7: every rune name shows IN FULL beside its chip (s6 review: 'Lightn…', 'Temp…'): each dealt label fits its slot, and every rune
  // name in the deck is measured in that same slot (put in, measured, put back), not only the nine dealt
  const fit = await p.evaluate(() => {
    const els = [...document.querySelectorAll('[data-testid="mug-card-rune-name"]')] as HTMLElement[]
    const tw = (e: HTMLElement) => { const r = document.createRange(); r.selectNodeContents(e); return Math.ceil(r.getBoundingClientRect().width) }
    const over = (e: HTMLElement) => e.scrollWidth > e.clientWidth || tw(e) > e.clientWidth || getComputedStyle(e).textOverflow === 'ellipsis'
    const dealt = els.map(e => ({ rune: e.textContent ?? '', cut: over(e), w: e.clientWidth, sw: tw(e) }))
    const slot = els[0], keep = slot?.textContent ?? '', runes = ((window as any).__mugRoom.match().runes ?? []) as string[]
    const deck = runes.map(r => { slot.textContent = r; return { rune: r, cut: over(slot), w: slot.clientWidth, sw: tw(slot) } })
    if (slot) slot.textContent = keep
    return { dealt, deck }
  }) as { dealt: { rune: string; cut: boolean; w: number; sw: number }[]; deck: { rune: string; cut: boolean; w: number; sw: number }[] }
  ok(fit.dealt.length === 9 && fit.dealt.every(f => !f.cut && f.rune.length > 0), `no dealt card's rune name is cut (${fit.dealt.map(f => `${f.rune} ${f.sw}/${f.w}`).join(', ')})`)
  ok(fit.deck.length === 8 && fit.deck.some(f => f.rune === 'Lightning') && fit.deck.some(f => f.rune === 'Tempest') && fit.deck.every(f => !f.cut), `every rune name in the deck fits the card label in full (${fit.deck.map(f => `${f.rune} ${f.sw}/${f.w}${f.cut ? ' CUT' : ''}`).join(', ')})`)
  const closeup = async (name: string) => {
    const hb = await p.evaluate(() => { const r = document.querySelector('[data-testid="mug-hand"]')!.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height } })
    const y = Math.max(0, hb.y - 20)
    try { await p.screenshot({ path: `${out}/${name}.jpg`, type: 'jpeg', quality: 90, clip: { x: 20, y, width: 1240, height: Math.min(800 - y, hb.h + 40) } }); shots.push(`${name}.jpg`) } catch { /* slow frame */ }
  }
  await closeup('f2-hand-closeup')
  await p.click('[data-testid="mug-card"]:nth-of-type(2)'); await sleep(300)
  const m2 = await p.evaluate(() => (window as W).__mugRoom.match()) as any
  ok(m2.hand === 8 && m2.current === 1, `a card tapped is discarded and Renna is up (${m2.hand}, seat ${m2.current})`)
  const lit1 = await p.evaluate(() => [...document.querySelectorAll('[data-testid="mug-seat-label"]')].map(e => (e as HTMLElement).dataset.turn).join(''))
  ok(lit1 === '100', `the seat whose turn it is is lit (${lit1})`)
  await shot(p, 'g-regulars')
  const back = await poll(async () => p.evaluate(() => { const m = (window as W).__mugRoom.match(); return m.phase !== 'playing' || (m.current === 0 && m.turn === 2) }), 60000)
  const m3 = await p.evaluate(() => (window as W).__mugRoom.match()) as any
  ok(back && (m3.phase === 'game-over' || (m3.hand === 8 && m3.turnPhase === 'draw')), `the three regulars play and the turn comes back to you (${JSON.stringify(m3)})`)
  await shot(p, 'h-back')
  // s7: rigMade is the owner's check hook, never a visitor's (s6 review: live for anyone with ?mugroom=1). This page is a visitor.
  await sleep(2500)   // past the room's /api/owner answer
  const vis = await p.evaluate(() => { const h = (window as W).__mugRoom; return { hook: !!h, rig: !!h && 'rigMade' in h } }) as { hook: boolean; rig: boolean }
  ok(vis.hook && !vis.rig, `a visitor's room has no rigMade (hook ${vis.hook}, rigMade ${vis.rig})`)
  await p.click('[data-testid="card-table-leave"]')
  ok(await poll(async () => p.evaluate(() => !document.querySelector('[data-panel="card-table"]') && !(window as W).__mugRoom), 10000), 'Leave gets up: the room is gone')
  // s7: the OWNER leg (OWNER_KEY: the EliteDesk's owner.env): the owner cookie in this same context, back to the table, and the
  // rigMade hook is there. Re-deal (Leave, E, PLAY) until your hand holds Lightning and Tempest for the close-up (Alex's look).
  const KEY = process.env.OWNER_KEY
  ok(!!KEY, 'OWNER_KEY is set for the owner leg (EliteDesk owner.env)')
  if (!KEY) throw new Error('no OWNER_KEY: the owner rigMade leg cannot run')
  { const op = await p.browserContext().newPage(); await op.goto(`${new URL(url).origin}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'load', timeout: 60000 }).catch(() => null); await op.close() }
  await p.bringToFront()
  const ownerApi = await p.evaluate(() => fetch('/api/owner', { cache: 'no-store' }).then(r => r.json()).catch(e => ({ err: String(e) })))
  ok(ownerApi?.owner === true, `the owner cookie took in this context (/api/owner ${JSON.stringify(ownerApi)})`)
  let owned: any = null, deals = 0, stage = ''
  for (; deals < 6; deals++) {
    stage = 'reach'; await p.evaluate((x: number, z: number, pt: number) => (window as W).__drive.footTp(x, z + 2.2, 0, pt), spot.x, spot.z, reachPitch)
    await poll(async () => !!(await p.evaluate(() => (window as W).__propPois?.reach() ?? null)), 20000)
    stage = 'E'; await p.keyboard.press('KeyE')
    if (!(await poll(async () => p.evaluate(() => !!document.querySelector('[data-testid="mug-play"]')), 15000))) { await shot(p, 'x-owner-noE'); break }
    stage = 'PLAY'; await p.click('[data-testid="mug-play"]')
    if (!(await poll(async () => p.evaluate(() => !!(window as W).__mugRoom), 15000))) break
    stage = 'rigMade'; if (!(await poll(async () => p.evaluate(() => 'rigMade' in (window as W).__mugRoom), 15000))) break
    owned = await p.evaluate(() => (window as W).__mugRoom.match())
    if (owned.handRunes.includes('Lightning') && owned.handRunes.includes('Tempest')) break
    await p.click('[data-testid="card-table-leave"]'); await poll(async () => p.evaluate(() => !(window as W).__mugRoom), 10000); await sleep(500); owned = null
  }
  ok(!!owned, `the owner's room has rigMade (${deals + 1} deal(s)${owned ? '' : `, stuck at ${stage}`})`)
  if (!owned) throw new Error('owner room never had rigMade')
  await sleep(1500)
  if (owned.handRunes.includes('Lightning') && owned.handRunes.includes('Tempest')) await closeup('f3-hand-lightning-tempest')
  else console.log(`  (no Lightning + Tempest deal in ${deals} tries: ${owned.handRunes.join(',')})`)
  const fit2 = await p.evaluate(() => [...document.querySelectorAll('[data-testid="mug-card-rune-name"]')].map(e => ({ rune: e.textContent, cut: (e as HTMLElement).scrollWidth > (e as HTMLElement).clientWidth })))
  ok(fit2.every((f: any) => !f.cut), `owner deal: no rune name cut (${fit2.map((f: any) => f.rune).join(', ')})`)
  // s6: the Call Magi button on a MADE hand: draw, rig three sets into the hand (__mugRoom.rigMade, the owner's check hook), the button shows; one click wins the table
  const m4 = await p.evaluate(() => (window as W).__mugRoom.match()) as any
  ok(m4.phase === 'playing' && m4.current === 0 && m4.turnPhase === 'draw', `made-hand leg: it is your draw (${m4.phase}, seat ${m4.current})`)
  if (m4.phase === 'playing') {
    ok(!(await p.$('[data-testid="mug-call"]')), 'no Call Magi button before the draw')
    await p.click('[data-testid="mug-deck"]'); await sleep(400)
    await p.evaluate(() => (window as W).__mugRoom.rigMade()); await sleep(500)
    const mm = await p.evaluate(() => (window as W).__mugRoom.match()) as any
    const call = await p.evaluate(() => { const b = document.querySelector('[data-testid="mug-call"]') as HTMLElement | null; if (!b) return null; const r = b.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2; return { text: b.textContent, w: r.width, h: r.height, inView: r.x >= 0 && r.right <= innerWidth && r.y >= 0 && r.bottom <= innerHeight, top: document.elementFromPoint(x, y)?.closest('[data-testid="mug-call"]') === b } })
    ok(mm.hand === 9 && mm.canCall && mm.turnPhase === 'discard', `a made hand of nine on your discard step (${JSON.stringify(mm)})`)
    ok(!!call && call.text === 'Call Magi' && call.w > 40 && call.h > 20 && call.inView && call.top, `the Call Magi button is visible on the made hand (signed 12-10b table.call) (${JSON.stringify(call)})`)
    await shot(p, 'i-made-call')
    await p.click('[data-testid="mug-call"]'); await sleep(600)
    const mc = await p.evaluate(() => (window as W).__mugRoom.match()) as any
    const prc = await p.evaluate(() => document.querySelector('[data-testid="mug-prompt"]')?.textContent ?? '')
    ok(mc.phase === 'game-over' && mc.winner === 0 && !(await p.$('[data-testid="mug-call"]')), `one click on Call Magi ends the table, you win (${mc.phase}, winner ${mc.winner})`)
    // s7: the result banner is lark 12-06a :258 player form, 'You win with <N> points!' (was the engine's 'You wins')
    ok(/^You win with \d+ points!$/.test(prc), `the player-wins banner says "You win with N points!" (lark 12-06a) ("${prc}")`)
    await shot(p, 'j-called')
  }
  await p.click('[data-testid="card-table-leave"]')
  ok(await poll(async () => p.evaluate(() => !document.querySelector('[data-panel="card-table"]') && !(window as W).__mugRoom), 10000), 'owner Leave gets up: the room is gone')
  console.log(`  READING room fps ${room.fps.toFixed(1)} · calls ${room.calls} · tris ${room.tris} · gl ${gl}`)
  await p.browserContext().close()
} catch (e) { ok(false, `threw: ${String(e).slice(0, 300)}`) } finally { await br.close() }
if (errs.length) { console.log(`page errors:\n  ${errs.slice(0, 8).join('\n  ')}`); fails += errs.length } else console.log('✓ 0 page errors')
if (B64) for (const f of shots) { try { console.log(`B64_BEGIN ${f}\n${readFileSync(`${out}/${f}`).toString('base64')}\nB64_END`) } catch { /* */ } }
console.log(fails ? `\nRESULT FAIL (${fails})` : '\nRESULT PASS')
process.exit(fails ? 1 : 0)
