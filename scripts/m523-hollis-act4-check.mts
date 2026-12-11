// BETA M523 s3 (play, 12-10): act 4 for a newborn = Hollis first (lark 12-10a F3 + 12-10c, SIGNED Alex 12-10). Non-owner (EliteDesk).
// A throwaway keeper on ?spine=1 is SEEDED at the start of act 4 (the spine as T10 leaves it, Hollis not asked), then on the
// continent in Rune Hold:
//   1 the tracker reads "Go to Hollis's manatech shop." and the marker is on his shop
//   2 E at his door: his act-4 talk (the scene + "Veyra says the ship needs a part."), NOT his ambient bark, no shop panel
//   3 the four lines word for word; line 4 shown -> the tracker reads "Take the old gate in the square.", marker on the gate
//   4 Leave, E again: the repeat bark, no panel; no repair order opened (repair save untouched)
// Words come from shared/act4-hollis-lines.ts (its own test diffs them against the canon files).
//   npx tsx scripts/m523-hollis-act4-check.mts [--url https://ather.games] [--out docs/looks/m523-s3-2026-12-10] [--face]
// --face (M523 s4 look): once the talk is up the keeper steps FACE_BACK m out in front of his stand spot, FACING the shop (s3 faced down the road), shots
//   taken as locked play (pointer lock reported held, so no 'Click to resume' pill: headless chromium cannot take a real lock)
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
import { dismissStartCard } from './lib/start-card.mts'
import { passBirthKit } from './lib/birth-kit.mts'
import { installGameClock, waitFor as waitFor0, waitGameSeconds, type Clock } from './lib/game-time.mts'
import { ACT4_QUEST_HOLLIS, ACT4_QUEST_GATE, ACT4_HOLLIS_SCENE, ACT4_HOLLIS_ASK, ACT4_HOLLIS_TALK, ACT4_HOLLIS_BARK } from '../src/app/shimmer/open/shared/act4-hollis-lines'
import { HOLLIS_BARK } from '../src/app/shimmer/open/shared/hollis-lines'

const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), out = flag('--out', 'docs/looks/m523-s3-2026-12-10'); mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms)); let fails = 0
const FACE = process.argv.includes('--face'), FACE_BACK = Number(flag('--face-back', '2.6'))
// --body (M535 s2, Hollis gets a body): his figure is drawn at his stand spot, bent over the casing from the street (shot a2), and
//   looks up in the talk (torso straight, head up), read off the rig (__doorFolk.pose). Implies --face (the talk frame is the proof shot).
const BODY = process.argv.includes('--body')
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails++ }
const poll = async (f: () => Promise<boolean>, ms: number) => { const t = Date.now(); while (Date.now() - t < ms) { if (await f().catch(() => false)) return true; await sleep(600) } return false }
const errs: string[] = []
type Box = { l: number; r: number; t: number; b: number }
const over = (a: Box, b: Box | null) => !!b && a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b   // M535 s6: two screen boxes share any area
// a game-time wait read as its .ok (boolean); named apart from waitFor so the game-time-usage guard reads it right
const waitOk = async (c: Clock, pred: () => Promise<boolean>, o: { gameS: number }) => (await waitFor0(c, pred, o)).ok
const br = await puppeteer.launch({ protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--window-size=1280,800'] })
try {
  const p: Page = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', e => errs.push(String(e).slice(0, 300)))
  const S = () => p.evaluate(() => (window as any).__spine?.state())
  const T = () => p.evaluate(() => (window as any).__spine?.target())
  const text = () => p.evaluate(() => document.body.innerText) as Promise<string>
  const lockLook = () => p.evaluate(() => { const c = document.querySelector('canvas'); Object.defineProperty(document, 'pointerLockElement', { configurable: true, get: () => c }); document.dispatchEvent(new Event('pointerlockchange')) })
  const shot = async (n: string) => { if (FACE || BODY) { await lockLook().catch(() => {}); await sleep(700) } try { await p.screenshot({ path: `${out}/${n}`, type: 'jpeg', quality: 82 }) } catch { /* slow frame */ } }
  const bubble = () => p.evaluate(() => { const b = document.querySelector('[data-talk-bubble]'); if (!b) return null
    const sc = b.querySelector('[data-talk-scene]')?.textContent ?? ''; const all = b.textContent ?? ''
    return { scene: sc, text: (b.textContent ?? '').replace(sc, '').replace(/Hollis$/, '').trim(), all } }) as Promise<{ scene: string; text: string; all: string } | null>
  const opts = () => p.evaluate(() => [...document.querySelectorAll<HTMLElement>('[data-talk-option]')].map(e => (e.textContent ?? '').replace(/^›/, '').trim())) as Promise<string[]>
  const pick = (label: string) => p.evaluate((l: string) => { const b = [...document.querySelectorAll<HTMLButtonElement>('[data-talk-option]')].find(e => (e.textContent ?? '').replace(/^›/, '').trim() === l); b?.click(); return !!b }, label)
  const panels = () => p.evaluate(() => [...document.querySelectorAll('[data-panel]')].map(e => e.getAttribute('data-panel')).filter(x => x && x !== 'hud')) as Promise<string[]>
  const repairSave = () => p.evaluate(() => { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i)!; if (/ship\.?repair/i.test(k)) return `${k}=${localStorage.getItem(k)}` } return '' }) as Promise<string>

  await p.goto(`${url}/shimmer/open/ather?spine=1&hour=13`, { waitUntil: 'load', timeout: 240000 })
  await dismissStartCard(p).catch(() => false)
  if (await poll(() => p.evaluate(() => !!document.querySelector('[data-panel="birth"]')), 90000)) {
    await sleep(800)
    await p.evaluate(() => { for (const e of document.querySelectorAll<HTMLElement>('button')) if (/^BE BORN/i.test((e.innerText ?? '').trim())) { e.click(); break } })
    await poll(() => p.evaluate(() => !!document.querySelector('[data-creator-done]')), 45000)
    await p.evaluate(() => (document.querySelector('[data-creator-done]') as HTMLElement | null)?.click()); await passBirthKit(p, 15000)
  }
  ok(await poll(async () => /\/shimmer\/open\/continent/.test(p.url()), 120000), `newborn on the spine is sent to the continent (${p.url()})`)
  await p.waitForFunction(() => !!(window as any).__spine?.state(), { timeout: 240000 }).catch(() => {})
  // SEED (this throwaway profile only): the spine as T10 leaves it: act 4, Gale Haven open, Hollis NOT asked
  const seeded = await p.evaluate(() => { let pre: string | null = null; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i)!; if (k.endsWith('open.spine.v1')) pre = k.slice(0, -'open.spine.v1'.length) }
    if (pre === null) return false
    localStorage.setItem(pre + 'open.spine.v1', JSON.stringify({ v: 1, act: 4, done: false, intro: true, runs: 1, best: 30, last: 30, verdict: null, arrived: true, noteRead: true, inspected: true, drove: true, galeHaven: true, hollis: false, gifted: false, told: false, piece: 0, glade: false, split: null }))
    localStorage.setItem(pre + 'open.keeper.name.v1', 'Ash'); return true })
  ok(seeded, 'seeded the throwaway keeper at the start of act 4 (Hollis not asked)')
  await p.goto(`${url}/shimmer/open/continent?at=rune-hold&hour=13`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!(window as any).__drive && !!(window as any).__spine, { timeout: 240000 }).catch(() => {})
  await dismissStartCard(p).catch(() => false)
  const clk = await installGameClock(p)
  // the desktop 'Click to play' card (M515): a player clicks in before anything works
  const clickIn = async () => { for (let i = 0; i < 4 && await p.evaluate(() => !!document.querySelector('[data-panel="click-to-play"]')); i++) { await p.mouse.click(640, 520); await sleep(1200) } }
  await clickIn()
  const rep0 = await repairSave()

  // 1 the tracker + marker
  ok((await S())?.act === 4 && !(await S())?.hollis && (await T()) === 'hollis', `act 4, marker on Hollis's shop (${await T()})`)
  ok(await waitOk(clk, async () => (await text()).includes(ACT4_QUEST_HOLLIS), { gameS: 20 }), `1 tracker: "${ACT4_QUEST_HOLLIS}"`)
  await shot('a-act4-quest-hollis.jpg')
  const pose = () => p.evaluate(() => (window as any).__doorFolk?.pose?.('front:manatech') ?? null) as Promise<{ lean: number; head: number | null } | null>
  const drawn = () => p.evaluate(() => ((window as any).__doorFolk?.drawn?.() ?? []).includes('front:manatech')) as Promise<boolean>

  // 2 E at his door
  const shop = await p.evaluate(() => ((window as any).__market?.doors?.() ?? []).find((d: { key: string }) => d.key === 'front:manatech') ?? null) as { at: { x: number; z: number }; yaw: number } | null
  ok(!!shop, 'front:manatech door in Rune Hold')
  const atDoor = async () => {
    if (!shop) return false
    await clickIn()
    const fx = Math.cos(shop.yaw), fz = Math.sin(shop.yaw)
    await p.evaluate((x: number, z: number, y: number) => (window as any).__drive.footTp(x, z, y), shop.at.x + fx * 0.8, shop.at.z + fz * 0.8, Math.atan2(fx, fz))   // as m510 stands at his door: facing in
    return waitOk(clk, async () => (await p.evaluate(() => (window as any).__market?.reach?.())) === 'front:manatech', { gameS: 8 })
  }
  // a: the street view: the keeper 5 m out in front of his stand spot, facing him (M535 s2)
  // M535 s4: he stands BEHIND his counter now (not beside the door), so "out" = from him toward the door step, where the keeper stands
  const outOf = (H: { x: number; z: number }) => { if (!shop) return null; const dx = shop.at.x - H.x, dz = shop.at.z - H.z, l = Math.hypot(dx, dz) || 1; return { x: dx / l, z: dz / l } }
  if (BODY && shop) {
    const H = await p.evaluate(() => ((window as any).__doorFolk?.all?.() ?? []).find((t: { key: string }) => t.key === 'front:manatech') ?? null) as { x: number; z: number } | null, u = H && outOf(H)
    console.log(`body: stand ${H ? `${H.x.toFixed(1)},${H.z.toFixed(1)}` : 'none'} out ${u ? `${u.x.toFixed(2)},${u.z.toFixed(2)}` : '-'}`)
    if (H && u) { await clickIn(); await p.evaluate((x: number, z: number, y: number) => (window as any).__drive.footTp(x, z, y), H.x + u.x * 5, H.z + u.z * 5, Math.atan2(u.x, u.z)) }   // footTp's yaw as --face uses it: facing the shop
    ok(await waitOk(clk, drawn, { gameS: 6 }), 'M535 his figure is drawn at the manatech door (not an empty spot)')
    ok(await waitOk(clk, async () => ((await pose())?.lean ?? 0) > 0.2, { gameS: 6 }), `M535 bent over the casing from the street (${JSON.stringify(await pose())})`)
    await lockLook().catch(() => {}); await sleep(700); try { await p.screenshot({ path: `${out}/a2-hollis-street.jpg`, type: 'jpeg', quality: 82 }) } catch { /* slow frame */ }
    // M535 s3 (review: nothing said manatech): his shopfront is drawn with him: the shop's name board over his desk + the counter parts
    const sh = await p.evaluate(() => (window as any).__hollisShop ?? null) as { text: string; parts: string[] } | null
    ok(!!sh && /manatech/i.test(sh.text), `M535 s3 the sign over his shop reads the shop's name (${JSON.stringify(sh?.text)})`)
    ok(!!sh && ['gauge', 'coil', 'gears'].every(k => sh.parts.includes(k)), `M535 s3 manatech parts on his counter (${JSON.stringify(sh?.parts)})`)
    // M535 s4 (walk 4 N3: the counter stood EMPTY, he stood off to its side): his figure is AT his counter (within 1.5 m of its centre)
    const cnt = (sh as { counter?: number[] } | null)?.counter ?? null, dC = cnt && H ? Math.hypot(H.x - cnt[0], H.z - cnt[2]) : Infinity
    ok(dC < 1.5, `M535 s4 his figure stands at his counter (${dC.toFixed(2)} m from its centre)`)
    if (H && u) { await p.evaluate((x: number, z: number, y: number) => (window as any).__drive.footTp(x, z, y), H.x + u.x * 9, H.z + u.z * 9, Math.atan2(u.x, u.z)); await waitGameSeconds(clk, 1.5)
      await lockLook().catch(() => {}); await sleep(700); try { await p.screenshot({ path: `${out}/a3-hollis-shopfront.jpg`, type: 'jpeg', quality: 82 }) } catch { /* slow frame */ }
      await p.evaluate((x: number, z: number, y: number) => (window as any).__drive.footTp(x, z, y), H.x + u.x * 5, H.z + u.z * 5, Math.atan2(u.x, u.z)); await waitGameSeconds(clk, 1) }   // back where s2's leg went on from
  }
  ok(await atDoor(), "in reach of Hollis's door")
  await p.keyboard.press('KeyE')
  ok(await waitOk(clk, async () => !!(await bubble()), { gameS: 8 }), 'E opens a talk')
  if (BODY) {   // M535 s4: the talk camera, from where the keeper pressed E, turns to HIM (walk 4: it turned to the road)
    const H = await p.evaluate(() => (window as any).__hollisShop?.stand ?? null) as number[] | null
    const ang = async () => { const c = await p.evaluate(() => ({ at: (window as any).__drive.camAt(), dir: (window as any).__drive.camDir?.() ?? null })) as { at: { x: number; y: number; z: number }; dir: { x: number; y: number; z: number } | null }
      if (!H || !c.dir) return 180
      const vx = H[0] - c.at.x, vy = H[1] + 1.5 - c.at.y, vz = H[2] - c.at.z, l = Math.hypot(vx, vy, vz) || 1
      return Math.acos(Math.max(-1, Math.min(1, (vx * c.dir.x + vy * c.dir.y + vz * c.dir.z) / l))) * 180 / Math.PI }
    await waitOk(clk, async () => (await ang()) < 20, { gameS: 4 })
    const a = await ang()
    ok(a < 20, `M535 s4 the talk camera points at him (${a.toFixed(1)} deg off his face)`)
    await shot('b0-hollis-talk-from-door.jpg')
    // M535 s6 (s5 shot: the '!', HOLLIS and the bubble sat over 'THE MAN..CH SHOP'): in the talk view the sign's words box (its 4 corners
    // projected) is not overlapped by the '!' (when drawn), his nameplate or the bubble (DOM rects)
    // (a STRING evaluate: tsx wraps named inner functions in __name(), which the page has not got)
    const ui = await p.evaluate(`(() => {
      const w = window, D = w.__drive, sc = w.__hollisShop && w.__hollisShop.signCorners
      const box = pts => ({ l: Math.min(...pts.map(q => q.x)), r: Math.max(...pts.map(q => q.x)), t: Math.min(...pts.map(q => q.y)), b: Math.max(...pts.map(q => q.y)) })
      if (!sc || !D || !D.toScreen) return null
      const sign = box(sc.map(c => D.toScreen(c[0], c[1], c[2])))
      const dom = sel => { const e = document.querySelector(sel); if (!e) return null; const r = e.getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom } }
      const q = w.__questBang, s = (q && q.scale) || 1
      const bang = q && q.on && q.shown ? box([-0.21, 0.21].flatMap(d => [-0.17, 0.89].flatMap(h => [D.toScreen(q.x + d * s, q.y + h * s, q.z), D.toScreen(q.x, q.y + h * s, q.z + d * s)]))) : null
      return { sign, bang, name: dom('[data-talk-name]'), bubble: dom('[data-talk-bubble] > div'), hotbar: dom('[data-hud="hotbar"]') }
    })()`) as { sign: Box; bang: Box | null; name: Box | null; bubble: Box | null; hotbar: Box | null } | null
    const fmt = (b: Box | null) => (b ? `${b.l.toFixed(0)}..${b.r.toFixed(0)} x ${b.t.toFixed(0)}..${b.b.toFixed(0)}` : 'none')
    ok(!!ui, `M535 s6 the sign's words box projects in the talk view (${ui ? fmt(ui.sign) : 'no hook'})`)
    if (ui) for (const k of ['bang', 'name', 'bubble'] as const) ok(!over(ui.sign, ui[k]), `M535 s6 talk view: the ${k === 'bang' ? "'!'" : k === 'name' ? 'nameplate' : 'bubble'} is off the sign's words (${fmt(ui[k])} vs sign ${fmt(ui.sign)})`)
    ok(!!ui?.name && !!ui?.bubble, 'M535 s6 his nameplate + bubble are up in the talk view')
    // ...and moving them off the sign did not push them off the screen's top or under the hotbar (an anchor over his stand spot rode up onto the compass)
    ok(!!ui?.bubble && ui.bubble.t >= 40 && !over(ui.bubble, ui.hotbar) && !!ui.name && !over(ui.name, ui.hotbar), `M535 s6 the bubble sits on screen, under the compass, off the hotbar (${fmt(ui?.bubble ?? null)} vs hotbar ${fmt(ui?.hotbar ?? null)})`)
  }
  // --face: the talk camera aims at his stand spot (door-folk standOf: 0.8 m out, 1.5 m to the door's side; the spine's 'hollis' spot);
  //   step back FACE_BACK m from that spot, out from the wall, so the stand spot sits in front of the shop in frame
  if ((FACE || BODY) && shop) {
    const H = await p.evaluate(() => (window as any).__spine?.spot?.('hollis')) as { x: number; z: number } | null   // M535: spot takes the target (no arg = null: --face never stepped back)
    if (H) { const u = outOf(H)!   // M535 s4: out = toward the door step (he stands behind his counter)
      console.log(`face: stand ${H.x.toFixed(1)},${H.z.toFixed(1)} out ${u.x.toFixed(2)},${u.z.toFixed(2)}`)
      await p.evaluate((x: number, z: number, y: number) => (window as any).__drive.footTp(x, z, y), H.x + u.x * FACE_BACK, H.z + u.z * FACE_BACK, Math.atan2(u.x, u.z))
      await sleep(2500) } else console.log('face: no hollis spot') }
  if (BODY) {
    ok(await drawn(), 'M535 his figure is drawn during the talk')
    ok(await waitOk(clk, async () => { const q = await pose(); return !!q && q.lean < 0.12 && q.head !== null && q.head < 0.1 }, { gameS: 6 }), `M535 he looks up from the casing in the talk (${JSON.stringify(await pose())})`)
  }
  const b0 = await bubble(), o0 = await opts()
  ok(b0?.scene === ACT4_HOLLIS_SCENE && !(b0?.all ?? '').includes(HOLLIS_BARK.ambient), `2 his act-4 talk opens on the scene, not the ambient bark (${JSON.stringify(b0)})`)
  ok(o0.length === 1 && o0[0] === ACT4_HOLLIS_ASK, `2 the keeper's ask (${JSON.stringify(o0)})`)
  ok((await panels()).length === 0, `2 no shop panel (${await panels()})`)
  await shot('b-hollis-ask.jpg')

  // 3 the four lines; line 4 shown = the gate
  await pick(ACT4_HOLLIS_ASK)
  for (let i = 0; i < ACT4_HOLLIS_TALK.length; i++) {
    const want = ACT4_HOLLIS_TALK[i]
    const heard = await waitOk(clk, async () => ((await bubble())?.all ?? '').includes(want), { gameS: 6 })
    ok(heard, `3 line ${i + 1}: "${want}" (${JSON.stringify((await bubble())?.all)})`)
    if (i < ACT4_HOLLIS_TALK.length - 1) { ok((await S())?.hollis === false, `3 line ${i + 1}: still the Hollis step`); await shot(`c-hollis-line${i + 1}.jpg`); await pick('…') }
  }
  await shot('d-hollis-line4.jpg')
  ok((await S())?.hollis === true && await waitOk(clk, async () => (await T()) === 'rune-gate', { gameS: 6 }), `3 line 4 shown: marker on the gate (${await T()})`)
  ok((await opts()).join() === 'Leave', `3 the last line offers Leave (${await opts()})`)
  ok((await panels()).length === 0, `3 no shop panel (${await panels()})`)
  await pick('Leave'); await waitOk(clk, async () => !(await bubble()), { gameS: 4 })
  // the quest line waits out a talk (M432 s6: TradeHud objective = null while talking), so it is read after Leave
  ok(await waitOk(clk, async () => (await text()).includes(ACT4_QUEST_GATE), { gameS: 10 }), `3 tracker after the talk: "${ACT4_QUEST_GATE}"`)
  await shot('e-quest-gate.jpg')

  // 4 again: the repeat bark
  ok(await atDoor(), "in reach of Hollis's door again")
  await p.keyboard.press('KeyE')
  ok(await waitOk(clk, async () => ((await bubble())?.all ?? '').includes(ACT4_HOLLIS_BARK), { gameS: 8 }), `4 the repeat bark (${JSON.stringify((await bubble())?.all)})`)
  ok(!((await bubble())?.scene), '4 the bark has no scene')
  ok((await panels()).length === 0, `4 no shop panel (${await panels()})`)
  await shot('f-hollis-bark.jpg')
  await pick('Leave')
  ok((await repairSave()) === rep0, `4 no repair order opened (repair save ${JSON.stringify(rep0)} -> ${JSON.stringify(await repairSave())})`)
  ok(errs.length === 0, `no page errors (${errs.slice(0, 3).join(' | ')})`)
} catch (e) { ok(false, `threw: ${String(e).slice(0, 300)}`) }
await br.close()
console.log(fails ? `M523 s3 hollis-act4: ${fails} FAILED` : 'M523 s3 hollis-act4: ALL PASS')
process.exit(fails ? 1 : 0)
