// BETA M399 s1: PLAYER WAYPOINTS on the Ather Wilds fold map (Alex 12-03: player-only, NAMEABLE, their OWN dropdown), 1280x800.
// A fresh keeper (no owner key) stands in the Wilds, opens the fold map (M) and, once on the Wilds (v2, M396 s2) and once on the ?wilds1=1 old-map fallback (was ?athercret off/on; athercret removed in M396 s2):
//   1. the waypoints dropdown is there, apart from the Stops, holding only 'None'
//   2. Add arms the map; a click on the map drops 'Waypoint 1' there (a pin + a dropdown row, picked)
//   3. Rename -> 'Old Oak' (Enter): the dropdown row + the pin say so
//   4. it is NOT in the places list (no Stops row / place row says it; every dropdown row is a waypoint)
//   5. None -> no compass mark; picking it -> the compass marks it at its point (__ather.marks, the compass's own source)
//   6. reload -> still there, still picked, still marked
//   7. Delete -> gone from the dropdown, the map and the compass
//   8. 0 page errors
// Read-only for any real keeper (a fresh browser context per leg).
//   npx tsx scripts/m399-waypoints-check.mts [--url https://ather.games] [--out dir]   (EliteDesk: tools/edesk-check.sh scripts/m399-waypoints-check.mts)
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
import { wildsAt } from './lib/wilds-tp.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const URL = flag('--url', 'https://ather.games'), out = flag('--out', '/tmp/m399-waypoints-check')
mkdirSync(out, { recursive: true })
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const wait = (ms: number) => new Promise(r => setTimeout(r, ms))
const PANEL = '[data-panel="fold-map"]', BOX = `${PANEL} [data-panzoom]`, SEL = `${PANEL} [data-waypoint-select]`
const NAME = 'Old Oak'

const br = await puppeteer.launch({ protocolTimeout: 900000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--enable-unsafe-swiftshader', '--window-size=1280,800'] })
const errs: string[] = []
for (const leg of ['', '?wilds1=1']) {
  const tag = leg ? 'old Wilds (wilds1)' : 'Wilds v2'
  console.log(`── leg: ${tag}`)
  const ctx = await br.createBrowserContext(), p: Page = await ctx.newPage()
  try {
    await p.setViewport({ width: 1280, height: 800 })
    p.on('pageerror', e => errs.push(`${tag}: ${String(e).slice(0, 200)}`))
    await p.evaluateOnNewDocument('window.__name = (f) => f')
    await p.evaluateOnNewDocument(() => { try { localStorage.setItem('ather:shimmer:birthRune', 'star'); localStorage.setItem('open.chain.v1', JSON.stringify({ v: 1, step: 'dig', past: true, read: true, died: false, pinged: true, nudged: true, hinted: true, flipped: true, page: true, pageRead: true })) } catch { /* sandboxed */ } })
    const load = async () => {
      await p.goto(`${URL}/shimmer/open/ather${leg}${leg ? '&' : '?'}spine=0`, { waitUntil: 'load', timeout: 240000 })
      await p.waitForFunction(() => typeof (window as any).__ather?.travel === 'function', { timeout: 240000 })
      await wait(3000)
      await wildsAt(p, -250, 330, { yaw: Math.PI / 4, pin: true })
      await wait(2500)
    }
    const openMap = async () => {
      for (let i = 0; i < 6 && !(await p.$(BOX)); i++) { await p.keyboard.press('KeyM'); await wait(2500) }
      await p.evaluate(() => { for (const a of document.getAnimations()) try { a.finish() } catch { /* infinite */ } })
      await wait(800)
      return !!(await p.$(BOX))
    }
    const options = () => p.$$eval(`${SEL} option`, os => os.map(o => ({ v: (o as HTMLOptionElement).value, t: o.textContent ?? '', sel: (o as HTMLOptionElement).selected })))
    const stored = () => p.evaluate(() => { for (const k of Object.keys(localStorage)) if (k.endsWith('open.waypoints.v1')) return JSON.parse(localStorage.getItem(k)!); return null })
    const marks = () => p.evaluate(() => ((window as any).__ather.marks() as { x: number; z: number; title?: string }[]))
    const pins = () => p.$$eval(`${BOX} [data-waypoint-pin]`, es => es.map(e => ({ id: e.getAttribute('data-waypoint-pin'), picked: e.getAttribute('data-picked') })))
    const waitMark = async (want: boolean) => { for (let i = 0; i < 20; i++) { if ((await marks()).some(m => m.title === NAME) === want) return true; await wait(250) } return false }

    await load()
    ok(await openMap(), 'M opens the fold map')
    // 1
    const o0 = await options()
    ok(!!(await p.$(`${PANEL} [data-waypoints]`)) && o0.length === 1 && o0[0].t === 'None', `the waypoints dropdown is there, holding only None (${o0.map(o => o.t).join(',')})`)
    // 2
    await p.click(`${PANEL} [data-waypoint-add]`); await wait(300)
    ok(!!(await p.$(`${BOX} [data-waypoint-layer]`)), 'Add arms the map (the crosshair layer is up)')
    const b = await p.$eval(BOX, el => { const r = el.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height } })
    await p.mouse.click(b.x + b.w * 0.62, b.y + b.h * 0.38); await wait(600)
    const o1 = await options(), s1 = await stored()
    ok(o1.length === 2 && o1[1].t === 'Waypoint 1' && o1[1].sel, `a map click drops 'Waypoint 1', picked in the dropdown (${o1.map(o => `${o.t}${o.sel ? '*' : ''}`).join(',')})`)
    ok(!(await p.$(`${BOX} [data-waypoint-layer]`)), 'the click disarms Add')
    const pn1 = await pins()
    ok(pn1.length === 1 && pn1[0].picked === '1', `its pin is on the map (${pn1.length})`)
    const w = s1?.list?.[0] as { id: string; x: number; z: number } | undefined
    ok(!!w && Number.isFinite(w.x) && Number.isFinite(w.z), `saved under the keeper key (${JSON.stringify(w)})`)
    // 3
    await p.click(`${PANEL} [data-waypoint-rename]`); await wait(300)
    ok(await p.evaluate(() => { const e = document.activeElement as HTMLInputElement | null; return !!e?.matches('[data-waypoint-name]') && e.selectionStart === 0 && e.selectionEnd === e.value.length }), 'Rename opens the name field focused, its name selected (typing replaces it)')
    await p.keyboard.type(NAME); await p.keyboard.press('Enter'); await wait(500)
    const o2 = await options()
    ok(!!(await p.$(BOX)), 'typing the name did not close the map or move the keeper (keys stay in the box)')
    ok(o2.length === 2 && o2[1].t === NAME, `Rename -> '${NAME}' in the dropdown (${o2.map(o => o.t).join(',')})`)
    const tipText = await p.$eval(`${BOX} [data-waypoint-pin] [data-map-label]`, e => e.textContent).catch(() => '')
    ok(tipText === NAME, `the pin's label says it too ("${tipText}")`)
    // 4
    const leak = await p.evaluate((PANEL, NAME) => {
      const panel = document.querySelector(PANEL)!, hits: string[] = []
      panel.querySelectorAll('button, [data-map-place], [data-waymark-stop], div, span').forEach(el => {
        if (el.closest('[data-waypoints]') || el.closest('[data-panzoom]')) return
        if (el.children.length === 0 && (el.textContent ?? '').includes(NAME)) hits.push(el.outerHTML.slice(0, 80))
      })
      return hits
    }, PANEL, NAME)
    ok(leak.length === 0, `not in the places list: no Stops / place row names it (${leak.join(' | ')})`)
    const places = await p.$$eval(`${PANEL} [data-map-place]`, es => es.length)
    ok(places >= 1 && o2.slice(1).every(o => /^wp/.test(o.v)), `the Stops keep their places (${places}) and every dropdown row is a player waypoint`)
    await p.screenshot({ path: `${out}/${leg ? 'on' : 'off'}-a-map-waypoint.png` })
    // 5
    await p.select(SEL, ''); await wait(300)
    ok(await waitMark(false), 'None: no compass mark for it')
    await p.select(SEL, w!.id); await wait(300)
    console.log(`  (diag: zone=${await p.evaluate(() => (window as any).__ather.zone?.())} tut=${JSON.stringify(await p.evaluate(() => (window as any).__tutBeat?.()?.on))} marks=${JSON.stringify((await marks()).map(k => k.title))})`)
    ok(await waitMark(true), `picking it marks the compass`)
    const m = (await marks()).find(k => k.title === NAME)
    ok(!!m && Math.abs(m.x - w!.x) < 0.01 && Math.abs(m.z - w!.z) < 0.01, `the compass points at its point (${m?.x},${m?.z} vs ${w?.x},${w?.z})`)
    await p.keyboard.press('Escape'); await wait(1200)
    await p.screenshot({ path: `${out}/${leg ? 'on' : 'off'}-b-compass.png` })
    // 6
    await load()
    ok(await openMap(), 'the map opens again after a reload')
    const o3 = await options()
    ok(o3.length === 2 && o3[1].t === NAME && o3[1].sel, `reload: still there + picked (${o3.map(o => `${o.t}${o.sel ? '*' : ''}`).join(',')})`)
    ok((await pins()).length === 1, 'reload: its pin is on the map')
    ok(await waitMark(true), 'reload: the compass still marks it')
    // 7
    await p.click(`${PANEL} [data-waypoint-delete]`); await wait(500)
    const o4 = await options()
    ok(o4.length === 1 && (await pins()).length === 0, `Delete: gone from the dropdown + the map (${o4.map(o => o.t).join(',')})`)
    ok(await waitMark(false), 'Delete: gone from the compass')
    ok(((await stored())?.list ?? []).length === 0, 'Delete: gone from the save')
  } catch (e) { ok(false, `${tag}: check ran (${String(e).slice(0, 300)})`) }
  await ctx.close()
}
ok(errs.length === 0, `0 page errors (${errs.slice(0, 2).join(' | ')})`)
await br.close()
console.log(fails ? `FAIL ${fails}` : 'ALL PASS')
process.exit(fails ? 1 : 0)
