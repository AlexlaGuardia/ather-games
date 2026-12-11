// node_modules/.bin/tsx docs/looks/m548-s1b-2026-12-11/render.mts   (run under the box browser lock; no Wilds, a plain scene)
import puppeteer from 'puppeteer-core'
import { execSync } from 'node:child_process'
import { OPT } from '../../../src/app/shimmer/open/shared/keeper-look'
const dir = 'docs/looks/m548-s1b-2026-12-11'
const js = execSync(`node_modules/.bin/esbuild ${dir}/entry.ts --bundle --format=iife --alias:three=${process.cwd()}/node_modules/three --log-level=error`, { maxBuffer: 1 << 26 }).toString()
const cv = (id: string) => `<canvas id="${id}"></canvas>`
const head = `<div class=row><div class=lab></div>${OPT.mouth.map(m => `<div class=mh>${m}</div>`).join('')}</div>`
const row = (e: number) => `<div class=row><div class=lab>${OPT.eyes[e]}</div>${OPT.mouth.map((_, m) => `<div class=cell>${cv(`c-${e}-${m}-m`)}${cv(`c-${e}-${m}-f`)}</div>`).join('')}</div>`
const html = `<html><body style="margin:0;background:#1a120a;font:14px sans-serif;color:#efe0bc">
<style>.row{display:flex;align-items:center;margin:3px 0}.lab{width:120px;padding:6px;font-weight:bold;font-size:15px}.mh{width:306px;text-align:center;font-weight:bold}.cell{display:flex;gap:2px;margin:0 2px}h2{margin:10px}p{margin:0 10px 6px;color:#c8b48c}.g{margin:4px 10px}.g b{display:block;margin:4px 0}</style>
<h2>M548 s1b KEEPER FACES (bolder mouths): the creator's Eyes (rows) x Mouth (columns), live builder, Classic head</h2>
<p>Each cell: male (default keeper) left, female (Long hair, darker skin) right. Close-up, creator distance.</p>
${head}${OPT.eyes.map((_, e) => row(e)).join('')}
<h2>Before / after: the five mouths on one head (s1 top, s1b bottom)</h2><p>Each mouth: creator close-up, then the same head 5 m away (zoomed lens, 1:1 px of a 1280 px screen are smaller; the 5 m rows below are true size).</p>
${['b','a'].map(r => `<div class=row><div class=lab>${r === 'b' ? 's1 (before)' : 's1b (after)'}</div>${OPT.mouth.map((_, m) => `<div class=cell>${cv(`s-${r}-${m}-c`)}${cv(`s-${r}-${m}-g`)}</div>`).join('')}</div>`).join('')}
<h2>At game distance (5 m, 1280 px desktop, eye boost on)</h2><p>Per eye row: the five mouths left to right, each male then female.</p>
${OPT.eyes.map((n, e) => `<div class=g><b>${n}</b>${cv(`g-${e}`)}</div>`).join('')}
<script>${js}</script></body></html>`
const b = await puppeteer.launch({ executablePath: '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const p = await b.newPage(); await p.setViewport({ width: 1700, height: 1000 })
const errs: string[] = []; p.on('pageerror', e => errs.push(String(e))); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()) })
await p.setContent(html); await p.waitForFunction('window.__done', { timeout: 240000 }).catch(() => errs.push('timeout'))
console.log('errors', errs.slice(0, 5))
await p.screenshot({ path: `${dir}/sheet-all-combos.jpg`, type: 'jpeg', quality: 88, fullPage: true }); await b.close()
process.exit(errs.length ? 1 : 0)
