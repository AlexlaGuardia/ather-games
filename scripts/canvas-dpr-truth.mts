// canvasDpr truth (world lane 12-06): backing store vs shown size of the portrait cabinets in the two harnesses that disagreed.
//   plain  = arcade-perf-sweep.mts' page (headless, nothing injected: headless answers hover:none, so the desktop block is OFF)
//   inject = m476-crisp-check.mts' page (the real '@media (hover: hover) and (pointer: fine)' block copied in unconditionally)
//   emu    = CDP Emulation.setEmulatedMedia hover/pointer features (does headless honour them?)
// Read-only: no clicks, no POSTs. Box: tools/coord.sh browser run ... -- npx tsx scripts/canvas-dpr-truth.mts
// EliteDesk: tools/edesk-check.sh scripts/canvas-dpr-truth.mts --gl d3d12
import puppeteer from 'puppeteer-core'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const base = flag('--url', 'https://ather.games').replace(/\/$/, ''), gl = flag('--gl', '')
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const glArgs = gl === 'd3d12' ? ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] : []
const glEnv = gl === 'd3d12' ? { ...process.env, GALLIUM_DRIVER: 'd3d12', LD_LIBRARY_PATH: ['/usr/lib/wsl/lib', process.env.LD_LIBRARY_PATH].filter(Boolean).join(':') } : process.env
const br = await puppeteer.launch({ env: glEnv as Record<string, string>, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', ...glArgs] })
const DESKTOP_CSS = `document.addEventListener('DOMContentLoaded', () => { for (const s of document.querySelectorAll('style')) { const t = s.textContent || ''; const i = t.indexOf('@media (hover: hover) and (pointer: fine)'); if (i < 0) continue; const a = t.indexOf('{', i); let d = 0, j = a; for (; j < t.length; j++) { if (t[j] === '{') d++; else if (t[j] === '}') { d--; if (d === 0) break } } const st = document.createElement('style'); st.setAttribute('data-m473-desktop', ''); st.textContent = t.slice(a + 1, j); document.head.appendChild(st); break } })`
const games = flag('--games', 'atherdash,seedfall,updraft,ward').split(',')
const modes = flag('--modes', 'plain,inject,emu').split(',')
console.log('| game | viewport | harness | mq hover+fine | desk block | canvas w x h | rect w x h | backing/shown | verdict |')
console.log('|---|---|---|---|---|---|---|---|---|')
for (const id of games) for (const [W, H] of [[1280, 800], [1920, 1080]]) for (const dsf of [1, 2]) for (const mode of modes) {
  const ctx = await br.createBrowserContext(); const p = await ctx.newPage(); await p.setViewport({ width: W, height: H, deviceScaleFactor: dsf })
  await p.setRequestInterception(true); p.on('request', (r: any) => (r.method() === 'POST' && /\/api\/arcade/.test(r.url()) ? r.abort() : r.continue()))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  if (mode === 'inject') await p.evaluateOnNewDocument(DESKTOP_CSS)
  if (mode === 'emu') { const s = await p.createCDPSession(); await s.send('Emulation.setEmulatedMedia', { features: [{ name: 'hover', value: 'hover' }, { name: 'pointer', value: 'fine' }, { name: 'any-hover', value: 'hover' }, { name: 'any-pointer', value: 'fine' }] }).catch((e: any) => console.log('emu err', e.message)) }
  await p.goto(`${base}/${id}`, { waitUntil: 'networkidle2', timeout: 60000 }); await sleep(2000)
  const m = await p.evaluate(() => { const c = [...document.querySelectorAll('canvas')].sort((a, b) => b.clientWidth * b.clientHeight - a.clientWidth * a.clientHeight)[0] as HTMLCanvasElement | undefined; const r = c?.getBoundingClientRect(); return { mq: matchMedia('(hover: hover) and (pointer: fine)').matches, desk: !!document.querySelector('style[data-m473-desktop]'), w: c?.width ?? 0, h: c?.height ?? 0, rw: r ? Math.round(r.width) : 0, rh: r ? Math.round(r.height) : 0, dpr: devicePixelRatio } })
  const ratio = m.rw ? m.w / (m.rw * m.dpr) : 0
  const v = !m.w ? 'no canvas' : ratio >= 0.999 ? 'crisp' : `stretched x${(1 / ratio).toFixed(2)}`
  console.log(`| ${id} | ${W}x${H}@${dsf} | ${mode} | ${m.mq} | ${m.desk || mode === 'emu' && m.mq} | ${m.w}x${m.h} | ${m.rw}x${m.rh} | ${ratio.toFixed(2)} | ${v} |`)
  await ctx.close()
}
await br.close()
