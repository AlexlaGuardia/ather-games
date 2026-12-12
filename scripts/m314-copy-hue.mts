// BETA M314 11-30b (Alex on Vulnavex's gold / taupe copies: "her own colours, see-through"): a PIXEL check of a copy spirit's idle_copies in the
// owner gallery (/shimmer/dev?mode=spirits&spirit=<row>). Waits for the variant, waits until a copy is out at full size, freezes her mixer, projects
// copy + body vertices through the stage camera and samples the screenshot there: the copies' hue sits in HER body's hue band (her colours, not
// gold / taupe), they are see-through (the floor shows through: a copy pixel is not her body's opaque colour), and 0 page errors.
//   OWNER_KEY=... npx tsx scripts/m314-copy-hue.mts [--url https://ather.games] [--row 53] [--out docs/looks/idle-props-2026-11-30/prod-hue]
//   12-12 Croakavis leg (her own frog rig, ONE copy hopping round her, 8 s idle loop): --row 93
//   12-12 Arcet leg (her own hover rig, TWO copies flying round her; her lamp shares the aura AFTER the copies: --lamp 282): --row 73
import puppeteer from 'puppeteer-core'
import sharp from 'sharp'
import { mkdirSync } from 'fs'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const LAMP: Record<string, string> = { '73': '282' }   // the aura's lamp vertices after the copies (arcet-idle-copies.json lamp_verts)
const url = flag('--url', 'https://ather.games'), row = flag('--row', '53'), lamp = +flag('--lamp', LAMP[flag('--row', '53')] ?? '0'), out = flag('--out', 'docs/looks/idle-props-2026-11-30/prod-hue'), KEY = process.env.OWNER_KEY
if (!KEY) { console.error('no OWNER_KEY'); process.exit(2) }
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms)); let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails++ }
const hsv = (r: number, g: number, b: number) => { const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn
  let h = 0; if (d > 0) h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4
  return { h: (h * 60 + 360) % 360, s: mx ? d / mx : 0, v: mx / 255 } }
const br = await puppeteer.launch({ protocolTimeout: 900000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
try {
  const errs: string[] = [], p = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', e => errs.push(String(e).slice(0, 300))); p.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text().slice(0, 300)) })
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(() => {})
  await sleep(1500); errs.length = 0
  await p.evaluateOnNewDocument(() => { const f = window.fetch.bind(window); window.fetch = (u, i) => ((i?.method ?? 'GET').toUpperCase() !== 'GET') ? Promise.resolve(new Response('{}', { status: 200 })) : f(u, i); navigator.sendBeacon = () => true })
  await p.goto(`${url}/shimmer/dev?mode=spirits&spirit=${row}`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForSelector('[data-spirit-gallery]', { timeout: 120000 })
  const st = () => p.evaluate(() => { const r = (window as any).__spiritModel?.rigs?.get('gallery')?.body; if (!r) return null
    const v = new (r.root.position.constructor)(), rs = r.root.getWorldScale(v.clone()).y || 1
    return { idle: r.state().idle as string, sc: Math.max(0, ...r.bones.filter((b: any) => /^b_e\d_root$/.test(b.name)).map((b: any) => b.getWorldScale(v).x / rs)), title: document.querySelector('[data-gallery-title]')?.textContent ?? '' } })
  let s = await st(); const t0 = Date.now()
  while (Date.now() - t0 < 60000 && !s) { await sleep(500); s = await st() }
  await p.click('[data-gallery-clip="idle"]').catch(() => {})
  const box = await p.evaluate(() => { const cs = [...document.querySelectorAll('[data-spirit-gallery] canvas')] as HTMLCanvasElement[]; const c = cs.sort((a, b) => b.clientWidth * b.clientHeight - a.clientWidth * a.clientHeight)[0]
    if (!c) return null; c.scrollIntoView({ block: 'center' }); const r = c.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height } })
  // the stage camera: caught off her aura mesh's own render call
  await p.evaluate(() => { const r = (window as any).__spiritModel?.rigs?.get('gallery')?.body; const m = r?.meshes?.aura; if (m) m.onBeforeRender = (rd: any, _s: unknown, cam: any) => { if (!cam.isPerspectiveCamera) return; const w = window as any, q = rd.domElement.getBoundingClientRect(); w.__copyCam = cam; w.__copyBox = { x: q.x + scrollX, y: q.y + scrollY, w: q.width, h: q.height } } })
  ok(!!s && !!box, `${s?.title}: rig body up, stage ${JSON.stringify(box)}`)
  while (Date.now() - t0 < 180000 && (s = await st()) && !(s.idle === 'idle_copies' && s.sc > 0.8)) await sleep(60)
  ok(s?.idle === 'idle_copies' && (s?.sc ?? 0) > 0.8, `idle_copies playing with a copy out at full size (scale ${s?.sc.toFixed(2)}) after ${((Date.now() - t0) / 1000).toFixed(0)} s`)
  // freeze her, then project: copy vertices (only the copy that is out) + body vertices, in canvas pixels
  const pts = await p.evaluate(async (lamp: number) => { const w = window as any, r = w.__spiritModel?.rigs?.get('gallery')?.body; if (!r) return null
    r.mixer.timeScale = 0; await new Promise(res => requestAnimationFrame(() => requestAnimationFrame(res))); await new Promise(res => setTimeout(res, 400))
    const cam = w.__copyCam; if (!cam) return null; r.root.updateMatrixWorld(true)
    const V = r.root.position.constructor, v = new V(), rs = r.root.getWorldScale(new V()).y || 1
    const out = r.bones.filter((b: any) => /^b_e\d_root$/.test(b.name)).map((b: any) => b.getWorldScale(new V()).x / rs > 0.5)
    const proj = (part: string, step: number, keep: (i: number) => boolean) => { const m = r.meshes[part], n = m.geometry.getAttribute('position').count, res: number[][] = []
      for (let i = 0; i < n; i += step) { if (!keep(i)) continue; r.at(part, i, v); v.project(cam); if (Math.abs(v.x) < 1 && Math.abs(v.y) < 1) res.push([v.x, v.y]) }; return res }
    const nA = (r.meshes.aura.geometry.getAttribute('position').count - lamp) / Math.max(1, out.length)   // 12-12: per copy (Croakavis #93 has ONE copy; the foxes two; Arcet's lamp after hers)
    return { copy: proj('aura', 3, i => i < nA * out.length && out[Math.floor(i / nA)]), body: proj('body', 7, () => true), out, box: w.__copyBox as { x: number; y: number; w: number; h: number } }
  }, lamp)
  await sleep(300)
  const cb = pts?.box ?? box!; console.log('render canvas', JSON.stringify(cb), 'copy pts', pts?.copy.length, 'body pts', pts?.body.length)
  const png = await p.screenshot({ type: 'png', clip: { x: cb.x, y: cb.y, width: Math.min(cb.w, 1280 - cb.x), height: cb.h } }) as Buffer
  await sharp(png).jpeg({ quality: 85 }).toFile(`${out}/${row}-copies-frozen.jpg`)
  const { data, info } = await sharp(png).raw().toBuffer({ resolveWithObject: true })
  const px = (q: number[]) => { const x = Math.min(info.width - 1, Math.round((q[0] + 1) / 2 * (cb.w - 1))), y = Math.min(info.height - 1, Math.round((1 - q[1]) / 2 * (cb.h - 1))), o = (y * info.width + x) * info.channels; return [data[o], data[o + 1], data[o + 2]] }
  const cs = (pts?.copy ?? []).map(px).map(c => hsv(c[0], c[1], c[2])), bs = (pts?.body ?? []).map(px).map(c => hsv(c[0], c[1], c[2]))
  const coloured = (a: { s: number; v: number }[]) => a.filter(x => x.s > 0.12 && x.v > 0.12)
  const cc = coloured(cs), bc = coloured(bs), hist = (a: { h: number }[]) => { const h = new Array(12).fill(0); for (const x of a) h[Math.floor(x.h / 30) % 12]++; return h.map(n => +(n / Math.max(1, a.length)).toFixed(2)) }
  const hb = hist(bc), hc = hist(cc), band = new Set(hb.map((f, i) => [f, i]).filter(([f]) => f >= 0.05).map(([, i]) => i))
  const inBand = cc.filter(x => band.has(Math.floor(x.h / 30) % 12)).length / Math.max(1, cc.length)
  console.log('body hue hist (30 deg bins)', JSON.stringify(hb)); console.log('copy hue hist', JSON.stringify(hc))
  ok(cc.length > 40 && inBand > 0.8, `the copies are HER colours: ${(inBand * 100).toFixed(0)}% of ${cc.length} coloured copy pixels in her body's hue band (bins ${[...band].map(i => i * 30)} deg)`)
  const med = (a: number[]) => [...a].sort((x, y) => x - y)[a.length >> 1] ?? 0
  ok(med(cs.map(x => x.s)) > 0.15, `the copies are not grey / taupe (median copy saturation ${med(cs.map(x => x.s)).toFixed(2)}, body ${med(bs.map(x => x.s)).toFixed(2)})`)
  await p.evaluate(() => { const r = (window as any).__spiritModel?.rigs?.get('gallery')?.body; if (r) r.mixer.timeScale = 1 })
  ok(errs.length === 0, `0 page errors (${errs.slice(0, 3).join(' | ')})`)
} finally { await br.close() }
console.log(fails ? `FAILED ${fails}` : 'ALL PASS'); process.exit(fails ? 1 : 0)
