// M513 s2: the keeper hands MODEL (stitched leather mitt, ?hands=model) against today's ovals, on prod at 1280x800.
//   --leg fp    (EliteDesk: the Wilds render) Spitter drawn at the hip, ovals then ?hands=model, same session: shots of the
//               grip; asserts with the flag: __handsModel.on(), a first-person hand in the GRIP pose on screen, no free (rest)
//               hand on screen under the drawn gun, 0 page errors; and without it: no model hand built at all. Frame cost
//               = median rAF interval over 150 frames, standing still, each leg (quote beside each other only).
//   --leg lobby (the box, OWNER_KEY: m411-s3's faked session + stubbed game page, never Alex's save) the FULL CHORD on the
//               landing lobby stage (4 keepers), ovals then the model: shots + a close crop of the hands; asserts with the
//               flag: 8 body hands (4 keepers x 2) on screen in the rest pose, 0 page errors; plus the 5-pose close-up drawn
//               from the game's own baked geometry (__handsModel.sheet()).
// Usage: npx tsx scripts/m513-hands-check.mts --leg fp|lobby [--url https://ather.games] [--out docs/looks/m513-s2-2026-12-09]
//        [--mut-off]  (mutation: the model leg loads WITH ?hands=0; every model assert must go red)
import puppeteer from 'puppeteer-core'
import { mkdirSync, writeFileSync } from 'node:fs'
const argv = process.argv.slice(2)
const flag = (n: string, d: string) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : d }
const URL_ = flag('--url', 'https://ather.games'), OUT = flag('--out', 'docs/looks/m513-s2-2026-12-09'), LEG = flag('--leg', 'lobby')
const MUT = argv.includes('--mut-off')
mkdirSync(OUT, { recursive: true })
const wait = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const check = (c: boolean, m: string) => { if (!c) fails++; console.log(`${c ? 'PASS' : 'FAIL'} ${m}`) }
type Hand = { where: string; pose: string; shown: boolean; name: string }
const qs = (model: boolean) => model && !MUT ? '' : 'hands=0'   // M513 s5: the model is the DEFAULT (no param); the ovals = ?hands=0
const hands = (p: import('puppeteer-core').Page) => p.evaluate(() => { const h = (window as unknown as { __handsModel?: { on: () => boolean; hands: () => Hand[] } }).__handsModel; return h ? { on: h.on(), hands: h.hands() } : { on: false, hands: [] as Hand[] } })
const frameMs = (p: import('puppeteer-core').Page) => p.evaluate(() => new Promise<number>(res => {
  const t: number[] = []; let last = performance.now()
  const f = (n: number) => { t.push(n - last); last = n; if (t.length < 150) requestAnimationFrame(f); else { t.sort((a, b) => a - b); res(+t[75].toFixed(2)) } }
  requestAnimationFrame(f)
}))

const b = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
try {
  if (LEG === 'fp') {
    const ms: Record<string, number> = {}
    for (const model of [false, true]) {
      const tag = model ? 'model' : 'oval'
      const p = await (await b.createBrowserContext()).newPage(); await p.setViewport({ width: 1280, height: 800 })
      const errs: string[] = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
      await p.evaluateOnNewDocument('window.__name = (f) => f')
      await p.evaluateOnNewDocument(() => {
        localStorage.setItem('ather:shimmer:birthRune', 'star')
        localStorage.setItem('open.loadout.v1', JSON.stringify({ v: 1, guns: ['spitter', 'backbone'], primary: 'spitter', secondary: 'backbone', kael: true,
          vessels: [{ id: 'starter-bracelet', kind: 'bracelet', label: 'Bracelet', word: null }, { id: 'starter-glove', kind: 'glove', label: 'Glove', word: null }], tactical: 'starter-bracelet', signature: 'starter-glove' }))
      })
      const q = qs(model)
      await p.goto(`${URL_}/shimmer/open/ather?spine=0&hour=13&waymark=greg${q ? '&' + q : ''}`, { waitUntil: 'load', timeout: 240000 })
      await p.waitForFunction(() => (window as any).__ather?.zone?.() === 'wilds' && !!(window as any).__fpGun, { timeout: 240000 }); await wait(4000)
      await p.mouse.click(640, 380); await wait(800)
      await p.keyboard.down('KeyR'); await wait(80); await p.keyboard.up('KeyR')
      const drawn = await p.waitForFunction(() => { const g = (window as any).__fpGun; return !!g?.shown() && String(g.key()).startsWith('spitter') }, { timeout: 60000, polling: 200 }).then(() => true, () => false)
      await wait(1500)
      check(drawn, `${tag}: Spitter drawn at the hip`)
      ms[tag] = await frameMs(p)
      await p.screenshot({ path: `${OUT}/${tag}-fp-grip.png` })
      await p.screenshot({ path: `${OUT}/${tag}-fp-grip-crop.png`, clip: { x: 640, y: 380, width: 640, height: 420 } })
      const h = await hands(p), fp = h.hands.filter(x => x.where === 'fp')
      console.log(`${tag}: on=${h.on} fp hands ${JSON.stringify(fp)} frame ${ms[tag]} ms`)
      if (model) {
        check(h.on, 'model: on with no param (s5 default)')
        check(fp.filter(x => x.pose === 'grip' && x.shown).length >= 1, `model: a first-person mitt in the GRIP pose on screen (${fp.filter(x => x.pose === 'grip' && x.shown).length})`)
        check(fp.filter(x => x.pose === 'rest' && x.shown).length === 0, 'model: no free (rest) mitt on screen under the drawn gun')
      } else check(!h.on && h.hands.length === 0, 'oval: no model hand built with ?hands=0')
      check(errs.length === 0, `${tag}: 0 page errors (${errs.join(' | ')})`)
      await p.browserContext().close()
    }
    console.log(`FRAME median rAF interval: oval ${ms.oval} ms, model ${ms.model} ms (delta ${(ms.model - ms.oval).toFixed(2)} ms, same session)`)
  } else {
    const KEY = process.env.OWNER_KEY
    if (!KEY) { console.error('OWNER_KEY not set'); process.exit(2) }
    const U = 'u_m411s3', ROSTER = `u:${U}:ather:roster.v1`, BIRTH = 'ather:shimmer:birthRune', PLAY = '/shimmer/open/ather'
    const PACKS = ['1011200010500000', '1047210414520033', '1126120417600043', '1024750312660034']
    const MATES = [
      { id: 'u_m411_m1', name: 'Mate one', look: PACKS[1], trio: [{ sp: 'owl' }, { sp: 'fox' }, { sp: 'rabbit' }] },
      { id: 'u_m411_m2', name: 'Mate two', look: PACKS[2], trio: [{ sp: 'rabbit' }, { sp: 'axolotl' }, { sp: 'fox' }] },
      { id: 'u_m411_m3', name: 'Mate three', look: PACKS[3], trio: [{ sp: 'fox' }, { sp: 'owl' }, { sp: 'axolotl' }] },
    ]
    for (const model of [false, true]) {
      const tag = model ? 'model' : 'oval', q = qs(model) ? '?' + qs(model) : ''
      const ctx = await b.createBrowserContext(), p = await ctx.newPage(); await p.setViewport({ width: 1280, height: 800 })
      const errs: string[] = []; p.on('pageerror', e => errs.push(String(e).slice(0, 160)))
      await p.setRequestInterception(true)
      p.on('request', r => {
        const u = r.url()
        if (u.includes('/api/auth/session')) return void r.respond({ status: 200, contentType: 'application/json', body: JSON.stringify({ session: { user_id: U, username: 'm411s3', character_id: null, avatar: null } }) })
        if (r.isNavigationRequest() && new URL(u).pathname === PLAY) return void r.respond({ status: 200, contentType: 'text/html', body: '<!doctype html><p>stub</p>' })
        if (/\/api\/saves\//.test(u)) return void r.respond({ status: 401, contentType: 'application/json', body: '{}' })
        r.continue()
      })
      await p.goto(`${URL_}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'load', timeout: 60000 })
      await p.goto(URL_ + '/' + q, { waitUntil: 'load', timeout: 60000 })
      await p.evaluate((R: string, U: string, B: string) => {
        for (const k of Object.keys(localStorage)) if (k.startsWith(`u:${U}:`)) localStorage.removeItem(k)
        localStorage.setItem(R, JSON.stringify({ v: 1, keepers: [{ id: 'k_aa', created_at: 1 }], active: 'k_aa' }))
        localStorage.setItem(`u:${U}:${B}`, 'manalic')
      }, ROSTER, U, BIRTH)
      await p.goto(URL_ + '/' + q, { waitUntil: 'networkidle2', timeout: 60000 })
      const handle = await p.waitForSelector('[data-testid="lobby-handle"]', { timeout: 15000 }).catch(() => null)
      if (!handle) { check(false, `${tag}: lobby handle`); await ctx.close(); continue }
      await handle.click()
      await p.waitForSelector('[data-testid="lobby-keeper"]', { timeout: 30000 }).catch(() => null)
      await p.evaluate((m: unknown) => {
        const L = (window as unknown as { __landingLobby: { trio: (t: unknown) => void; chord: (l: unknown) => void } }).__landingLobby
        L.trio([{ sp: 'fox' }, { sp: 'rabbit' }, { sp: 'owl' }]); L.chord(m)
      }, MATES)
      const drawn = await p.waitForFunction(() => { const i = (window as any).__landingStage?.info(); return !!i && i.bodies.length === 4 }, { timeout: 60000, polling: 500 }).then(() => true, () => false)
      await wait(3000)
      const info = await p.evaluate(() => (window as any).__landingStage.info())
      check(drawn, `${tag}: full chord drawn, ${info.bodies.length} keepers; ${info.calls} calls ${info.tris} tris`)
      await p.screenshot({ path: `${OUT}/${tag}-lobby-full-chord.png` })
      // the close crop: the stage canvas's middle band, where the hands hang
      const box = await p.evaluate(() => { const c = [...document.querySelectorAll('canvas')].sort((a, b) => b.clientWidth * b.clientHeight - a.clientWidth * a.clientHeight)[0]; const r = c?.getBoundingClientRect(); return r ? { x: r.left, y: r.top, w: r.width, h: r.height } : null })
      // the close crop: the picked keeper + the next one (the 1280x800 full-chord layout, m411 s3), at 3x pixels so a mitt is visible
      if (box) await p.screenshot({ path: `${OUT}/${tag}-lobby-hands-crop.png`, clip: { x: 340, y: 230, width: 560, height: 180, scale: 3 } })
      const h = await hands(p), body = h.hands.filter(x => x.where === 'body' && x.shown)
      console.log(`${tag}: on=${h.on} body hands on screen ${body.length} (${[...new Set(body.map(x => x.pose))].join(',')}), all built ${h.hands.length}`)
      if (model) {
        check(h.on, 'model: on with no param (s5 default)')
        check(body.length >= 8 && body.every(x => x.pose === 'rest'), `model: 8 body mitts on screen (4 keepers x 2), rest pose (${body.length})`)
        check(body.filter(x => x.name === 'hand-r').length >= 4 && body.filter(x => x.name === 'hand-l').length >= 4, 'model: each keeper has its hand-r + hand-l (the names poseKeeper / the gun find)')
        const png = await p.evaluate(() => (window as any).__handsModel.sheet())
        writeFileSync(`${OUT}/poses-5-closeup.png`, Buffer.from(String(png).split(',')[1], 'base64'))
        console.log(`5-pose close-up -> ${OUT}/poses-5-closeup.png`)
      } else check(!h.on && h.hands.length === 0, 'oval: no model hand built with ?hands=0')
      check(errs.length === 0, `${tag}: 0 page errors (${errs.join(' | ')})`)
      await ctx.close()
    }
  }
} finally { await b.close() }
console.log(fails ? `FAILS ${fails}` : 'ALL PASS')
process.exit(fails ? 1 : 0)
