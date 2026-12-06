// BETA M150 s6 (Alex 11-29: "my guns ingame are still using the old models" -> "All 6 now"): in the Wilds, each of the six range guns
// is drawn in first person as its NEW-FAMILY model (live-guns.ts), read off the rig (__fpGun.model: family tag, part count, tris, draw
// calls), at the hip and aimed, at 390x844 and 1280x760. One leg with ?guns=old proves the old models are still one flag away.
// Fails before s6 (no __fpGun.model / family false). WILDS = EliteDesk only:  tools/edesk-check.sh scripts/m150s6-guns-live-check.mts
//   [--url https://ather.games] [--out dir] [--sizes 390,1280]
import puppeteer from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
import { dismissStartCard } from './lib/start-card.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', '/tmp/m150s6'), sizes = flag('--sizes', '390,1280').split(',').map(Number)
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const PAIRS: [string, string][] = [['backbone', 'charred-rifle'], ['lance', 'spitter'], ['repeater', 'roar']]
const VIEW: Record<number, { width: number; height: number }> = { 390: { width: 1280, height: 800 }, 1280: { width: 1280, height: 760 } }
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const errs: string[] = []
const res: Record<string, any> = { url, guns: {} as Record<string, any> }
let fails: string[] = []
const say = (c: boolean, l: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${l}`); if (!c) fails.push(l) }

async function leg(size: number, pair: [string, string], old = false) {
  const p = await (await br.createBrowserContext()).newPage(); await p.setViewport(VIEW[size])
  p.on('pageerror', e => errs.push(`${size} ${pair.join('+')}: ${String(e).slice(0, 200)}`))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument((a: string, b: string) => {
    localStorage.setItem('ather:shimmer:birthRune', 'star')
    localStorage.setItem('open.loadout.v1', JSON.stringify({ v: 1, guns: [a, b], primary: a, secondary: b, kael: true,
      vessels: [{ id: 'starter-bracelet', kind: 'bracelet', label: 'Bracelet', word: null }, { id: 'starter-glove', kind: 'glove', label: 'Glove', word: null }], tactical: 'starter-bracelet', signature: 'starter-glove' }))
  }, pair[0], pair[1])
  const G = () => p.evaluate(() => { const g = (window as any).__fpGun; return g ? { shown: g.shown(), key: g.key(), ads: +g.ads().toFixed(2), optic: g.optic(), model: g.model ? g.model() : null } : null })
  const poll = async (fn: () => Promise<boolean>, ms = 8000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await fn()) return true; await sleep(150) } return false }
  const tapR = async () => { await p.keyboard.down('KeyR'); await sleep(80); await p.keyboard.up('KeyR'); await sleep(500) }
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=13&waymark=greg${old ? '&guns=old' : ''}`, { waitUntil: 'load', timeout: 240000 })
  await dismissStartCard(p)
  await p.waitForFunction(() => (window as any).__ather?.zone?.() === 'wilds' && !!(window as any).__fpGun, { timeout: 240000 }); await sleep(4000)
  const cx = VIEW[size].width / 2, cy = VIEW[size].height / 2
  await p.mouse.click(cx, cy); await sleep(800)
  for (const [n, id] of pair.entries()) {
    await tapR(); await poll(async () => { const g = await G(); return !!g?.shown && g.key.startsWith(`${id}:`) }); await sleep(700)
    const hip = await G(); const tag = old ? `old-${id}` : id
    await p.screenshot({ path: `${out}/${size}-${tag}-hip.png` })
    await p.mouse.down({ button: 'right' }); await poll(async () => ((await G())?.ads ?? 0) >= 0.99); await sleep(400)
    const ads = await G()
    await p.screenshot({ path: `${out}/${size}-${tag}-ads.png` })
    await p.mouse.up({ button: 'right' }); await poll(async () => ((await G())?.ads ?? 1) <= 0.01)
    const r = { hip, ads }; if (old) res[`old-${id}-${size}`] = r; else res.guns[`${id}-${size}`] = r
    if (old) say(hip?.shown && hip.model && hip.model.family === false && hip.model.old === true, `${size} ?guns=old ${id}: the old model in hand (${JSON.stringify(hip?.model)})`)
    else {
      const m = hip?.model
      say(!!hip?.shown && hip.key.startsWith(`${id}:`), `${size} ${id}: drawn in hand (${hip?.key})`)
      say(!!m && m.family === true && m.old === false && m.parts >= 50, `${size} ${id}: the FAMILY model (${JSON.stringify(m)})`)
      say((ads?.ads ?? 0) >= 0.99 && ads?.shown === true && (ads?.optic === 'irons' || ads?.optic === 'irons-long'), `${size} ${id}: aims down its irons, model up (${ads?.optic}, ads ${ads?.ads})`)
    }
    if (n === 0) await sleep(300)
  }
  await p.close()
}
for (const size of sizes) for (const pair of PAIRS) await leg(size, pair)
await leg(sizes[0], PAIRS[0], true)
say(errs.length === 0, `0 page errors (${errs.length}) ${errs.slice(0, 3).join(' | ')}`)
// the phone cost note: the gun in hand, per gun (the rig's own meshes)
console.log('COST ' + JSON.stringify(Object.fromEntries(Object.entries(res.guns).filter(([k]) => k.endsWith(`-${sizes[0]}`)).map(([k, v]: [string, any]) => [k, { tris: v.hip?.model?.tris, draws: v.hip?.model?.draws, parts: v.hip?.model?.parts }]))))
console.log(JSON.stringify(res))
console.log(fails.length ? `FAIL (${fails.length})` : 'ALL PASS'); await br.close(); process.exit(fails.length ? 1 : 0)
