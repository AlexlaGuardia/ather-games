// ── M362 s3+s4 (desktop 1280x800): the PACK (Bag tab) reskin behind ?ui2=1.
// Fresh browser context (never Alex's save), a bag holding the four kit items + others, garden at 14:00.
// OFF: today's pack, untouched (no kit frame, no kit slot, the old plaque colour). ON: the frame's border-image is the kit
// frame and the image loads, the slot tiles hover + select, the "Bag" title is gold with a glow, the four redone icons show.
// fps: the Bag open for 6 s, OFF then ON in the same browser, must agree within ±2. 0 page errors.
//   npx tsx scripts/m362-pack-ui2-check.mts [--url https://ather.games] [--gl d3d12|swiftshader] [--out dir] [--b64 1]
import puppeteer from 'puppeteer-core'
import { existsSync, mkdirSync, readFileSync } from 'fs'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), out = flag('--out', '/tmp/m362-ui2'), gl = flag('--gl', 'd3d12'), B64 = flag('--b64', '0') === '1'
mkdirSync(out, { recursive: true })
const KEY = process.env.OWNER_KEY || (existsSync('.env') ? /OWNER_KEY=(.+)/.exec(readFileSync('.env', 'utf8'))?.[1]?.trim() : undefined)
const IDS = ['raw_mana_shard', 'water_crystal', 'earth_crystal', 'violet_crystal', 'storm_crystal', 'fuli_powder', 'golden_tonic', 'aqual_sauce', 'kael_invite', 'storm_broth', 'shard_salt']
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const errs: string[] = []
type W = any
const glArgs = gl === 'd3d12' ? ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
const glEnv = gl === 'd3d12' ? { ...process.env, GALLIUM_DRIVER: 'd3d12', LD_LIBRARY_PATH: ['/usr/lib/wsl/lib', process.env.LD_LIBRARY_PATH].filter(Boolean).join(':') } : process.env
const br = await puppeteer.launch({ env: glEnv as Record<string, string>, protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', ...glArgs] })
const shots: string[] = []
const shot = async (p: any, name: string, sel?: string) => {
  try { if (sel) { const el = await p.$(sel); await el.screenshot({ path: `${out}/${name}.png` }) } else await p.screenshot({ path: `${out}/${name}.png` }); shots.push(`${name}.png`) } catch (e) { console.log(`  (shot ${name} missed: ${String(e).slice(0, 80)})`) }
}
const fps = (p: any, ms: number) => p.evaluate((ms: number) => new Promise<number>(res => { let n = 0; const t0 = performance.now(); const f = () => { n++; if (performance.now() - t0 < ms) requestAnimationFrame(f); else res(n * 1000 / (performance.now() - t0)) }; requestAnimationFrame(f) }), ms) as Promise<number>

const openBag = async (q: string, tag: string) => {
  const p = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', (e: unknown) => errs.push(`${tag}: ${String(e).slice(0, 200)}`)); await p.evaluateOnNewDocument('window.__name = (f) => f')
  if (KEY) {
    await p.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(() => {})
    await p.goto(`${url}/api/owner`, { waitUntil: 'load', timeout: 60000 }).catch(() => {})
  }
  await p.evaluateOnNewDocument((ids: string[]) => {
    if (sessionStorage.getItem('m362')) return; sessionStorage.setItem('m362', '1')
    localStorage.setItem('ather:shimmer:birthRune', 'star')
    const slots: unknown[] = Array(32).fill(null)
    ids.forEach((id, k) => { slots[k + 1] = { id, n: 1 + ((k * 7) % 9) } }); slots[0] = { id: 'waymark', n: 12 }
    localStorage.setItem('open.inv.v1', JSON.stringify({ v: 1, slots, gifts: ['bait1', 'kael_invite'] }))
  }, IDS)
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=14${q}`, { waitUntil: 'load', timeout: 300000 })
  await p.waitForFunction(() => !!(window as W).__ather?.state, { timeout: 300000 }); await sleep(3000)
  await p.keyboard.press('KeyI'); await sleep(1500)
  ok(!!(await p.$('[data-panel="pack-bag"]')), `${tag}: I opens the Bag`)
  await p.mouse.move(5, 5); await sleep(300)
  return p
}
const look = (p: any) => p.evaluate(() => {
  const pan = document.querySelector('[data-panel="pack-bag"]') as HTMLElement
  const fr = pan.querySelector('[data-kit-frame]') as HTMLElement | null
  const t = (pan.querySelector('[data-kit-title]') ?? [...pan.querySelectorAll('span')].find(s => s.textContent === 'Bag')) as HTMLElement | null
  const cs = t ? getComputedStyle(t) : null
  return { frame: fr ? getComputedStyle(fr).borderImageSource : '', frameW: fr ? getComputedStyle(fr).borderTopWidth : '',
    kitSlots: pan.querySelectorAll('.ui2-slot').length, slots: pan.querySelectorAll('[data-slot]').length,
    title: cs ? { color: cs.color, shadow: cs.textShadow } : null,
    imgs: [...pan.querySelectorAll('img')].map(i => (i as HTMLImageElement).getAttribute('src') ?? ''),
    slotImgs: [...pan.querySelectorAll('[data-slot] img')].map(i => (i as HTMLImageElement).getAttribute('src') ?? ''),
    label: (() => { const l = pan.querySelector('[data-ui2-label]') as HTMLElement | null; return l ? getComputedStyle(l).textShadow : '' })() }
})
const bgOf = (p: any, at: number) => p.evaluate((at: number) => getComputedStyle(document.querySelector(`[data-panel="pack-bag"] [data-slot="${at}"]`) as HTMLElement).backgroundImage, at) as Promise<string>

try {
  // ── OFF: today's pack
  const r: Record<string, number> = {}
  {
    const p = await openBag('', 'off')
    const l = await look(p)
    ok(l.frame === '' && l.kitSlots === 0 && l.slots === 32, `off: no kit frame, no kit slot, 32 slots (${l.kitSlots}/${l.slots})`)
    ok(!!l.title && l.title.color === 'rgb(246, 228, 194)', `off: the old plaque title colour (${l.title?.color})`)
    ok(!l.imgs.some(s => s.includes('/open/ui2/')), 'off: no kit icon')
    // M362 s4: flag off, every bag item shows its own (old) icon
    ok(l.slotImgs.length === IDS.length + 1 && l.slotImgs.every(s => s.startsWith('/open/icons/')), `off: all ${l.slotImgs.length} bag item icons are today's /open/icons/ (${l.slotImgs.filter(s => !s.startsWith('/open/icons/')).join(',') || 'none other'})`)
    await shot(p, 'off-screen'); await shot(p, 'off-panel', '[data-panel="pack-bag"]')
    r.off = await fps(p, 6000); console.log(`  READING off: Bag open fps ${r.off.toFixed(1)}`)
    await p.close()
  }
  // ── ON: the kit
  {
    const p = await openBag('&ui2=1', 'on')
    const l = await look(p)
    ok(/\/open\/ui2\/frame\.webp/.test(l.frame) && l.frameW === '36px', `on: frame border-image = the kit frame, 36 px (${l.frame.slice(-40)} ${l.frameW})`)
    const loaded = await p.evaluate(async () => { const im = new Image(); im.src = '/open/ui2/frame.webp'; try { await im.decode(); return im.naturalWidth } catch { return 0 } })
    const entry = await p.evaluate(() => performance.getEntriesByType('resource').some(e => e.name.includes('/open/ui2/frame.webp')))
    ok(loaded === 512 && entry, `on: the frame image loaded by the page (${loaded} px, resource entry ${entry})`)
    ok(l.kitSlots === 32 && l.slots === 32, `on: 32 kit slot tiles (${l.kitSlots})`)
    ok(!!l.title && l.title.color === 'rgb(246, 207, 106)', `on: "Bag" title is gold (${l.title?.color})`)
    ok(!!l.title && /rgba\(255, 196, 84, 0\.75\) 0px 0px 6px/.test(l.title.shadow), `on: title glow shadow (${l.title?.shadow.slice(0, 60)})`)
    ok(/rgba\(255, 200, 96/.test(l.label), 'on: section labels carry the gold glow')
    const kitIcons = ['icon-shard', 'icon-dinloid', 'icon-glaze', 'icon-note'].filter(k => l.imgs.some(s => s.includes(k)))
    ok(kitIcons.length === 4, `on: the four redone icons show (${kitIcons.join(',')})`)
    // M362 s4: every bag item (the 11 + the waymark) resolves to a kit icon, none to an old path, and each image decoded
    const old = l.slotImgs.filter(s => !s.startsWith('/open/ui2/icon-'))
    ok(l.slotImgs.length === IDS.length + 1 && old.length === 0, `on: all ${l.slotImgs.length} bag item icons are kit icons (old: ${old.join(',') || 'none'})`)
    ok(new Set(l.slotImgs).size === l.slotImgs.length, `on: ${new Set(l.slotImgs).size} distinct kit icons`)
    const bad = await p.evaluate(() => [...document.querySelectorAll('[data-panel="pack-bag"] [data-slot] img')].filter(i => !(i as HTMLImageElement).complete || (i as HTMLImageElement).naturalWidth !== 96).map(i => i.getAttribute('src')))
    ok(bad.length === 0, `on: every kit icon loaded at 96 px (${bad.join(',') || 'all'})`)
    // slot states: empty, hover, selected (an empty bag slot for hover, the shard for select)
    const emptyAt = 31, shardAt = 1
    ok(/slot-empty\.webp/.test(await bgOf(p, emptyAt)), 'on: an empty slot = slot-empty tile')
    const box = await (await p.$(`[data-panel="pack-bag"] [data-slot="${emptyAt}"]`))!.boundingBox()
    await p.mouse.move(box!.x + box!.width / 2, box!.y + box!.height / 2); await sleep(400)
    ok(/slot-hover\.webp/.test(await bgOf(p, emptyAt)), 'on: hover = slot-hover tile')
    await shot(p, 'on-hover', '[data-panel="pack-bag"]')
    await p.click(`[data-panel="pack-bag"] [data-slot="${shardAt}"]`); await sleep(500)
    const sel = await p.evaluate((at: number) => { const e = document.querySelector(`[data-panel="pack-bag"] [data-slot="${at}"]`) as HTMLElement; const c = getComputedStyle(e); return { st: e.dataset.ui2State, bg: c.backgroundImage, rim: c.boxShadow } }, shardAt)
    ok(sel.st === 'selected' && /slot-selected\.webp/.test(sel.bg) && /rgb\(233, 177, 58\)/.test(sel.rim), `on: click = selected tile + gold rim (${sel.st}, ${sel.rim.slice(0, 40)})`)
    await p.mouse.move(5, 5); await sleep(300)
    await shot(p, 'on-screen'); await shot(p, 'on-panel', '[data-panel="pack-bag"]')
    r.on = await fps(p, 6000); console.log(`  READING on: Bag open fps ${r.on.toFixed(1)}`)
    ok(Math.abs(r.on - r.off) <= 2, `fps unchanged ±2: off ${r.off.toFixed(1)} vs on ${r.on.toFixed(1)}`)
    // the other tabs are today's
    await p.keyboard.press('ArrowRight'); await sleep(800)
    ok(await p.evaluate(() => !document.querySelector('[data-kit-frame]') && !!document.querySelector('[data-panel="pack-character"]')), 'on: the Character tab is not reskinned')
    await p.close()
  }
  ok(errs.length === 0, `0 page errors${errs.length ? ': ' + errs.join(' | ') : ''}`)
} finally { await br.close() }
if (B64) for (const f of shots) { try { console.log(`B64_BEGIN ${f}\n${readFileSync(`${out}/${f}`).toString('base64')}\nB64_END`) } catch { /* */ } }
console.log(fails ? `FAIL ${fails}` : 'PASS'); process.exit(fails ? 1 : 0)
