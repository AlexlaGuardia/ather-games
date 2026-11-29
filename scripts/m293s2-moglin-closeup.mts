// BETA M293 s2: the plain Moglin, close up on the owner Moglin Bench (plush + chibi), with the WebGL draw calls of one frame.
// Before/after proof that the merge changed nothing you can see (shots) and cut the calls. Box-safe (the bench, never the Wilds).
//   OWNER_KEY=... npx tsx scripts/m293s2-moglin-closeup.mts <outdir> [--url https://ather.games] [--tag before|after] [--max-calls N]
import puppeteer from 'puppeteer-core'
import { mkdirSync } from 'fs'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const out = process.argv[2], url = flag('--url', 'https://ather.games').replace(/\/$/, ''), tag = flag('--tag', 'shot'), maxCalls = Number(flag('--max-calls', '0'))
mkdirSync(out, { recursive: true })
const KEY = process.env.OWNER_KEY ?? ''
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const errs: string[] = []; let fail = 0
const b = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
try {
  if (!KEY) throw new Error('needs OWNER_KEY (the bench is owner-gated)')
  const p = await b.newPage(); await p.setViewport({ width: 1280, height: 720 })
  p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.evaluateOnNewDocument(() => {
    const w = window as any; w.__calls = 0
    for (const C of [WebGL2RenderingContext, WebGLRenderingContext]) for (const f of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) {
      const o = (C.prototype as any)[f]; if (!o) continue
      ;(C.prototype as any)[f] = function (...a: unknown[]) { w.__calls++; return o.apply(this, a) }
    }
  })
  await p.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'domcontentloaded', timeout: 120000 })
  await p.goto(`${url}/shimmer/dev/moglins`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForSelector('canvas', { timeout: 240000 }); await sleep(6000)
  const frame = () => p.evaluate(() => new Promise<number>(res => { const w = window as any; requestAnimationFrame(() => { const a = w.__calls; requestAnimationFrame(() => res(w.__calls - a)) }) }))
  const click = (label: string) => p.evaluate((l: string) => { const el = [...document.querySelectorAll('button')].find(x => x.textContent?.trim().toLowerCase() === l.toLowerCase()); (el as HTMLElement | undefined)?.click(); return !!el }, label)
  // keeper off: only the two Moglins + the ground (+ the shadow pass)
  await click('Keeper for height'); await sleep(1500)
  for (const [name, act, garb] of [['idle', 'idle', 'Bare'], ['waddle', 'waddle', 'Bare'], ['cook', 'idle', 'Cook'], ['traveller', 'wave', 'Traveller']] as const) {
    await click(act); await click(garb); await sleep(1800)
    const calls = await frame()
    await p.screenshot({ path: `${out}/${tag}-${name}.png` as `${string}.png` })
    console.log(`${tag} ${name}: ${calls} draw calls / frame (2 Moglins + ground, shadows on)`)
    if (maxCalls && name === 'idle' && calls > maxCalls) { fail++; console.log(`  FAIL idle calls ${calls} > ${maxCalls}`) }
  }
} catch (e) { fail++; console.log('FAIL', String(e)) }
console.log(errs.length ? `page errors:\n${errs.join('\n')}` : '0 page errors')
await b.close(); process.exit(fail || errs.length ? 1 : 0)
