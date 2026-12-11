// tools/coord.sh browser run "m544 caverns look" -- node_modules/.bin/tsx docs/looks/m544-ancient2-2026-12-11/render.mts
import puppeteer from 'puppeteer-core'
import { execSync } from 'node:child_process'
const dir = 'docs/looks/m544-ancient2-2026-12-11'
const js = execSync(`node_modules/.bin/esbuild ${dir}/entry.ts --bundle --format=iife --log-level=error`, { maxBuffer: 1 << 26 }).toString()
const css = `body{margin:0;background:#07080c;color:#d8dce6;font:13px ui-monospace,monospace;width:1720px}h2{font:bold 16px sans-serif;color:#fff;margin:16px 16px 4px}.row{display:flex;gap:16px;margin:6px 16px}canvas{border:1px solid #2a2f3c;border-radius:6px}`
const html = `<html><head><style>${css}</style></head><body>
<h2>PASS 2 · THE ANCIENT'S HEAD (close-up, zoom 0.42): asleep · one eye peeking (a serpent's head near)</h2>
<div class=row><canvas data-v=head data-w=840 data-h=640></canvas><canvas data-v=head-peek data-w=840 data-h=640></canvas></div>
<h2>THE RIM AT PLAY ZOOM 0.64: full ring (3200) · closed ring (2200): the body tightens with it</h2>
<div class=row><canvas data-v=rim data-w=840 data-h=600></canvas><canvas data-v=rim-closed data-w=840 data-h=600></canvas></div>
<h2>PLAY ZOOM 0.64 at its head, a serpent near: the eye peeks</h2>
<div class=row><canvas data-v=rimhead-peek data-w=840 data-h=600></canvas><canvas data-v=rimhead-peek-closed data-w=840 data-h=600></canvas></div>
<script>${js}</script></body></html>`
const b = await puppeteer.launch({ executablePath: '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage'] })
const p = await b.newPage(); await p.setViewport({ width: 1720, height: 1000 })
const errs: string[] = []; p.on('pageerror', (e) => errs.push(String(e)))
await p.setContent(html); await p.waitForFunction('window.__done', { timeout: 60000 }).catch(() => errs.push('timeout'))
console.log('errors', errs.slice(0, 5)); console.log('contrast', JSON.stringify(await p.evaluate('window.__ct')))
await p.screenshot({ path: `${dir}/sheet-draw.jpg`, type: 'jpeg', quality: 86, fullPage: true })
const cvs = await p.$$('canvas'); const names = ['ancient-head', 'ancient-head-peek', 'rim-full', 'rim-closed', 'play-head-peek', 'play-head-peek-closed']
for (let i = 0; i < cvs.length; i++) await cvs[i].screenshot({ path: `${dir}/${names[i]}.jpg`, type: 'jpeg', quality: 88 })
await b.close(); process.exit(errs.length ? 1 : 0)
