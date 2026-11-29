// BETA M299 s4 (Alex 11-29: decimate the MOGLINS, one unified Moglin look): before / after shots of every Moglin on the two owner
// benches. Close-up = ?who=<look> (front / side / back) at 1300x640 + the plain chibi on the Moglin Bench; play distance = the
// five in a line on a 390x844 phone (each ~70 px tall, about a Wilds / Glade view). Box-safe (benches only, never the Wilds).
//   OWNER_KEY=... npx tsx scripts/m299s4-moglin-lod-shots.mts <outdir> [--url https://ather.games] [--tag before|after]
import puppeteer from 'puppeteer-core'
import { mkdirSync } from 'fs'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const out = process.argv[2], url = flag('--url', 'https://ather.games').replace(/\/$/, ''), tag = flag('--tag', 'shot')
mkdirSync(out, { recursive: true })
const KEY = process.env.OWNER_KEY ?? ''
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const errs: string[] = []; let fail = 0
const b = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'] })
try {
  if (!KEY) throw new Error('needs OWNER_KEY (the benches are owner-gated)')
  { const p = await b.newPage(); await p.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'domcontentloaded', timeout: 120000 }); await p.close() }
  const looks = async (name: string, q: string, w: number, h: number) => {
    const p = await b.newPage(); await p.setViewport({ width: w, height: h }); p.on('pageerror', e => errs.push(`${name}: ${String(e).slice(0, 200)}`))
    await p.goto(`${url}/shimmer/dev/moglin-looks?${q}`, { waitUntil: 'domcontentloaded', timeout: 240000 })
    await p.waitForFunction(() => !!(window as any).__moglinBench, { timeout: 240000 }); await sleep(3000)
    const calls = await p.evaluate(() => (window as any).__moglinBench.calls())
    await p.screenshot({ path: `${out}/${tag}-${name}.png` as `${string}.png` }); console.log(`${tag} ${name}: ${calls} draw calls`)
    await p.close()
  }
  for (const who of ['hazel', 'sax', 'yarrow', 'fennel', 'mallow']) await looks(`close-${who}`, `who=${who}`, 1300, 640)
  await looks('line-1300', '', 1300, 640)
  await looks('line-390', '', 390, 844)
  // the plain chibi (Wilds, settlement, plots, workshops) on the Moglin Bench, keeper off
  const p = await b.newPage(); await p.setViewport({ width: 1280, height: 720 }); p.on('pageerror', e => errs.push(`bench: ${String(e).slice(0, 200)}`))
  await p.goto(`${url}/shimmer/dev/moglins`, { waitUntil: 'load', timeout: 240000 }); await p.waitForSelector('canvas', { timeout: 240000 }); await sleep(6000)
  const click = (label: string) => p.evaluate((l: string) => { const el = [...document.querySelectorAll('button')].find(x => x.textContent?.trim().toLowerCase() === l.toLowerCase()); (el as HTMLElement | undefined)?.click(); return !!el }, label)
  await click('Keeper for height'); await sleep(1200)
  for (const [name, act, garb] of [['plain-idle', 'idle', 'Bare'], ['plain-cook', 'work', 'Cook'], ['plain-traveller', 'wave', 'Traveller']] as const) {
    await click(act); await click(garb); await sleep(1800)
    await p.screenshot({ path: `${out}/${tag}-${name}.png` as `${string}.png` }); console.log(`${tag} ${name}`)
  }
  await p.setViewport({ width: 390, height: 844 }); await click('idle'); await click('Bare'); await sleep(2500)
  await p.screenshot({ path: `${out}/${tag}-plain-390.png` as `${string}.png` }); console.log(`${tag} plain-390`)
} catch (e) { fail++; console.log('FAIL', String(e)) }
console.log(errs.length ? `page errors:\n${errs.join('\n')}` : '0 page errors')
await b.close(); process.exit(fail || errs.length ? 1 : 0)
