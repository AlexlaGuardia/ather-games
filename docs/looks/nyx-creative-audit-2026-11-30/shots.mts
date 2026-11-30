// nyx-creative-audit 11-30 (world-nyxaudit): READ-ONLY screenshots for the audit REPORT. Owner opens the Nyx World Builder and
// only presses view keys (no canvas clicks, no Save/Publish/Delete/Reset); a FRESH guest context drives/looks on the continent.
//   OWNER_KEY=... npx tsx docs/looks/nyx-creative-audit-2026-11-30/shots.mts [--url https://ather.games] [--only builder|nyx]
import puppeteer from 'puppeteer-core'
import { writeFileSync } from 'node:fs'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), only = flag('--only', ''), KEY = process.env.OWNER_KEY
const OUT = 'docs/looks/nyx-creative-audit-2026-11-30'
const wait = (ms: number) => new Promise(r => setTimeout(r, ms))
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const notes: Record<string, unknown> = {}
const errs: string[] = []
try {
  if (only !== 'nyx') {
    if (!KEY) throw new Error('OWNER_KEY missing')
    const ctx = await br.createBrowserContext(), p = await ctx.newPage(); await p.setViewport({ width: 1280, height: 800 })
    p.on('pageerror', e => errs.push('builder: ' + String(e).slice(0, 160)))
    await p.evaluateOnNewDocument('window.__name = (f) => f')
    await p.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'domcontentloaded', timeout: 120000 })
    await p.goto(`${url}/shimmer/dev?mode=builder&map=nyx`, { waitUntil: 'load', timeout: 240000 })
    await p.waitForFunction('window.__terrain?.ready === true && window.__terrain?.map === "nyx"', { timeout: 240000, polling: 500 })
    await wait(4000)
    const shot = async (n: string) => { await p.screenshot({ path: `${OUT}/${n}.jpg`, type: 'jpeg', quality: 70 }); console.log('shot', n) }
    await shot('c1-builder-2d')
    notes.builder = await p.evaluate(() => { const t = (window as any).__terrain; return { tile: t.tile, brush: t.brush, radius: t.radius, strength: t.strength, zones: t.zones().map((z: any) => z.id), status: t.status?.() } })
    notes.buttons = await p.evaluate(() => [...document.querySelectorAll('button')].map(b => (b.textContent ?? '').trim()).filter(Boolean))
    await p.keyboard.press('KeyO'); await wait(2500); await shot('c2-builder-2d-overlay'); await p.keyboard.press('KeyO')
    await p.click('[data-testid="view-fly"]'); await wait(9000); await shot('c3-builder-fly')
    await p.mouse.move(640, 560); await wait(1500); await shot('c4-builder-fly-cursor')
    await p.keyboard.press('KeyF'); await wait(4000); await shot('c5-builder-fly-full')
    // move down toward the ground: hold C (down) a moment, then a few S steps (camera keys only)
    await p.keyboard.down('KeyC'); await wait(2500); await p.keyboard.up('KeyC'); await wait(2500); await shot('c6-builder-fly-low')
    await p.keyboard.press('Escape'); await wait(1500)
    await p.keyboard.press('KeyP'); await wait(3000); await shot('c7-builder-scenery-mode')
    await p.keyboard.press('KeyP'); await wait(800)
    notes.builderAfter = await p.evaluate(() => { const t = (window as any).__terrain; return { dirty: t.dirty(), status: t.status?.() } })
    await ctx.close()
  }
  if (only !== 'builder') {
    const ctx = await br.createBrowserContext(), p = await ctx.newPage(); await p.setViewport({ width: 1280, height: 800 })
    p.on('pageerror', e => errs.push('nyx: ' + String(e).slice(0, 160)))
    await p.evaluateOnNewDocument('window.__name = (f) => f')
    await p.evaluateOnNewDocument(() => localStorage.setItem('ather:shimmer:birthRune', 'star'))
    await p.goto(`${url}/shimmer/open/continent?hour=13`, { waitUntil: 'load', timeout: 240000 })
    await p.waitForFunction('!!window.__drive', { timeout: 240000, polling: 500 }); await wait(6000)
    await p.keyboard.press('ShiftLeft'); await wait(1500)
    const shot = async (n: string) => { await p.screenshot({ path: `${OUT}/${n}.jpg`, type: 'jpeg', quality: 70 }); console.log('shot', n) }
    await shot('a0-nyx-arrive')
    const places = await p.evaluate(() => { const d = (window as any).__drive; const s = d.state(); return { at: { x: s.x, z: s.z } } })
    notes.arrive = places
    // aerial over the arrival point
    const ax = (places as any).at.x, az = (places as any).at.z
    await p.evaluate((q: number[]) => (window as any).__drive.shot(q), [ax + 90, 120, az + 90, ax, 0, az]); await wait(6000); await shot('a1-nyx-aerial-arrive')
    await p.evaluate((q: number[]) => (window as any).__drive.shot(q), [-486 + 40, 40, 787 + 40, -486, 0, 787]); await wait(6000); await shot('a2-venue-aerial')
    await p.evaluate(() => (window as any).__drive.shot(null))
    // drive: seat in the courser if one is near, chase cam, full throttle for a while
    await p.evaluate(() => { const d = (window as any).__drive; d.place('rune-hold', 20); d.cam('chase'); d.input({ throttle: 1 }) }); await wait(8000)
    notes.drive1 = await p.evaluate(() => { const s = (window as any).__drive.state(); return { x: s.x, z: s.z, fwd: s.fwd, road: s.road, mode: (window as any).__drive.foot().mode } })
    await shot('b1-drive-throttle')
    await p.evaluate(() => (window as any).__drive.input({ throttle: 1, steer: 0.6 })); await wait(2500); await shot('b2-drive-turn')
    await p.evaluate(() => (window as any).__drive.input(null))
    await ctx.close()
  }
} finally { await br.close() }
console.log(JSON.stringify(notes, null, 1).slice(0, 4000))
console.log('errors', errs.length, errs.slice(0, 6).join(' | '))
writeFileSync(`${OUT}/shots-notes-${only || 'all'}.json`, JSON.stringify({ notes, errs }, null, 1))
