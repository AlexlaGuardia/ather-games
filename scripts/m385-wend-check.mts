// M385 s3 prod check: WEND stands beside Benji at the ATC counter (wend-model.tsx, design-briefs/wend.md): his Moglin figure is
// mounted, on screen at the counter, apart from Benji (no overlap), and the counter's E reads "E · Benji" at Benji; M385 s5: "E · Wend" at Wend, whose E opens the same Co. book; Benji's own s2
// points hold (keeper-built, Strixen on his left); 0 page errors. 1280x800.
//   BROWSER, renders the Wilds: run it on the EliteDesk (tools/edesk-check.sh scripts/m385-wend-check.mts), never on the box.
//   npx tsx scripts/m385-wend-check.mts [--url https://ather.games] [--out /tmp/m385w]
import { mkdirSync } from 'fs'
import { ATC, COUNTER, BENJI, BENJI_X, WEND_X, toWorld, atcWorld } from '../src/app/shimmer/open/ather/lingston'
import { tileOf, TILE_M } from '../src/app/shimmer/open/ather/wilds-world'
import { HALL_TALK } from '../src/app/shimmer/open/ather/exchange-hall-lines'

const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', '/tmp/m385w')
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const errs: string[] = [], fails: string[] = []
const ok = (c: unknown, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails.push(m) }
{
  const puppeteer = (await import('puppeteer-core')).default
  const { dismissStartCard } = await import('./lib/start-card.mts')
  const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
  try {
    const p = await (await br.createBrowserContext()).newPage()
    await p.setViewport({ width: 1280, height: 800 })
    p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
    const TUT = { v: 1, live: true, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: [], gifts: ['pruner', 'spike'], b2: 'none', baitDay: null, m70: 'none', m70node: null, m70side: 'none', folded: true }
    await p.evaluateOnNewDocument('window.__name = (f) => f')
    await p.evaluateOnNewDocument((s: any) => {
      if (sessionStorage.getItem('m385-seeded')) return
      sessionStorage.setItem('m385-seeded', '1')
      localStorage.setItem('ather:shimmer:birthRune', 'star')
      localStorage.setItem('open.tutorial.v1', JSON.stringify(s.TUT))
      localStorage.setItem('open.rinquest.v1', JSON.stringify({ v: 1, state: 'done', step: 0 }))
    }, { TUT } as any)
    await p.goto(`${url}/shimmer/open/ather?spine=0&hour=14`, { waitUntil: 'load', timeout: 240000 })
    await p.waitForFunction(() => !!(window as any).__ather?.travel, { timeout: 180000, polling: 1000 })
    await sleep(3000); await dismissStartCard(p)
    for (let i = 0; i < 4 && await p.evaluate(() => /Resume[\s\S]{0,40}Tooltips/.test(document.body.innerText)); i++) { await p.keyboard.press('Escape'); await sleep(600) }
    const A = (fn: string, ...a: unknown[]) => p.evaluate((f: string, x: unknown[]) => (window as any).__ather?.[f]?.(...x), fn, a)
    const face = (from: { x: number; z: number }, to: { x: number; z: number }) => Math.atan2(-(to.x - from.x), -(to.z - from.z))
    const tp = async (at: { x: number; z: number }, look: { x: number; z: number }, pitch = -0.05) => { await p.evaluate((a: any) => { const X = (window as any).__ather; X.tp(a.x, a.z, a.yaw); X.look?.(a.yaw, a.pitch) }, { ...at, yaw: face(at, look), pitch }); await sleep(2500) }
    // travel: a waymark on the tile under the Green (waymark x/z are the tile's local metres)
    const land = atcWorld(0, 9), { tx, ty } = tileOf(land.x, land.z), tile = `w${tx}_${ty}`
    for (let i = 0; i < 6 && (await A('zone')) !== 'wilds'; i++) { await A('travel', { kind: 'waymark', w: { id: 'm385', tile, x: land.x - tx * TILE_M, y: 0, z: land.z - ty * TILE_M, biome: 2, made: 0 } }); for (let k = 0; k < 30 && (await A('zone')) !== 'wilds'; k++) await sleep(1000) }
    ok((await A('zone')) === 'wilds', `1. travelled to the ATC (tile ${tile})`)
    await sleep(5000)
    await tp(land, ATC)
    let atc: any = null
    for (let i = 0; i < 60 && !atc; i++) { atc = await A('lingstonAtc'); if (!atc) await sleep(1000) }
    const v = await A('voidAt', land.x, land.z)
    ok(!!atc && (await A('zone')) === 'wilds' && (v?.w ?? 0) <= 0, `2. at the Green, on solid Wilds ground (void ${JSON.stringify(v)})`)
    ok(atc?.benji, '2b. Benji stands at his counter')
    const bj: any = await p.evaluate(() => (window as any).__benji ?? null)
    ok(bj?.keeper === true, `3. Benji is the KEEPER-BUILT model, not the folk stand-in (${JSON.stringify(bj)})`)
    ok(typeof bj?.strixenX === 'number' && bj.strixenX > 0, `4. Strixen rides his LEFT shoulder (x ${bj?.strixenX})`)
    // M385 s4: his ARMS (sleeve shoulder -> elbow, forearm elbow -> glove) are on the deployed model, both sides, spanning down to the glove
    const arm = (k: 'l' | 'r') => { const a = bj?.arms?.[k]; return !!a && a.shoulder[1] > a.elbow[1] && a.elbow[1] > a.wrist[1] && a.shoulder[1] - a.wrist[1] > 0.3 && Math.sign(a.wrist[0]) === (k === 'l' ? 1 : -1) }
    ok(arm('l') && arm('r'), `4b. Benji's arms span shoulder to glove, both sides (${JSON.stringify(bj?.arms)})`)
    const front = toWorld(BENJI_X, COUNTER.z + 1.5), ahead = toWorld(BENJI_X, COUNTER.z - 2)
    await tp(front, ahead)
    let prompt = ''
    for (let i = 0; i < 20 && !/E · Benji/.test(prompt); i++) { await sleep(500); prompt = await p.evaluate(() => document.body.innerText) }
    ok(/E · Benji/.test(prompt) && !/E · Wend/.test(prompt), '5. at his counter the prompt reads "E · Benji" (and never "E · Wend" with it)')
    const sight = (await A('lingstonSight')) ?? []
    const bs = sight.find((s: any) => s.i === BENJI)
    ok(bs?.head?.onScreen, `6. Benji is on screen at the counter (${JSON.stringify(bs?.head)})`)
    // Wend: mounted, on screen from Benji's counter spot, apart from Benji
    const wd: any = await p.evaluate(() => (window as any).__wend ?? null)
    ok(wd?.moglin === true, `8. Wend's Moglin figure is mounted (${JSON.stringify(wd)})`)
    const midW = (BENJI_X + WEND_X) / 2
    await tp(toWorld(midW, COUNTER.z + 2.0), toWorld(midW, COUNTER.z - 2), -0.08)
    const at2: any = await A('lingstonAtc')
    ok(at2?.wend?.onScreen, `9. Wend is on screen beside Benji (${JSON.stringify(at2?.wend)})`)
    ok((at2?.wend?.fromBenji ?? 0) > 0.75, `10. Wend stands apart from Benji, no overlap (${at2?.wend?.fromBenji} m)`)
    const bs2 = ((await A('lingstonSight')) ?? []).find((s: any) => s.i === BENJI)
    ok(bs2?.head?.onScreen && bs2?.head?.clear, `11. Benji's head stays clear with Wend beside him (${JSON.stringify(bs2?.head)})`)
    await p.screenshot({ path: `${out}/a-benji-wend.jpg`, type: 'jpeg', quality: 82 })
    // M385 s5 (12 rewritten: Wend IS a counter spot now): in front of Wend the prompt names him, never Benji with him, and E opens
    // the SAME Co. panel Benji opens (the hall talk -> Enter -> the Exchange book)
    await tp(toWorld(WEND_X, COUNTER.z + 1.4), toWorld(WEND_X, COUNTER.z - 2), -0.06)
    let pw = ''
    for (let i = 0; i < 20 && !/E · Wend/.test(pw); i++) { await sleep(500); pw = await p.evaluate(() => document.body.innerText) }
    ok(/E · Wend/.test(pw) && !/E · Benji/.test(pw), '12. at Wend the prompt reads "E · Wend" (and never "E · Benji" with it)')
    await p.screenshot({ path: `${out}/b-wend-close.jpg`, type: 'jpeg', quality: 82 })
    await p.keyboard.press('KeyE'); await sleep(1500)
    const bubble = await p.evaluate(() => document.querySelector('[data-talk-bubble]')?.textContent ?? '')
    ok(/Wend/.test(bubble) && bubble.includes(HALL_TALK.hello), `12b. E at Wend: Wend greets with the counter's own line (bubble: "${bubble.slice(0, 70)}")`)
    await p.screenshot({ path: `${out}/c-wend-talk.jpg`, type: 'jpeg', quality: 82 })
    await p.keyboard.press('Enter'); await sleep(2500)
    let xp = false
    for (let i = 0; i < 20 && !xp; i++) { xp = !!(await p.$('[data-panel="exchange"]')); if (!xp) await sleep(500) }
    ok(xp, '12c. ...and opens the same Ather Trading Co. book (the Exchange panel)')
    await p.screenshot({ path: `${out}/d-wend-book.jpg`, type: 'jpeg', quality: 82 })
    ok(errs.length === 0, `7. no page errors (${errs.slice(0, 2).join(' | ')})`)
  } finally { await br.close() }
}
console.log(fails.length ? `FAIL ${fails.length}` : 'PASS', `· shots ${out}`)
process.exit(fails.length ? 1 : 0)
