// BETA M131 s2b FIX diag (edesk only, the Wilds): after wildsAt to the rim spot the check uses, log every 1 s for ~40 wall s where the
// keeper stands (__ather.state), the zone, the sim clock, the Hollow count + root bodies, and every __ather.travel call (with a stack).
// Then the same spot on a BARE url (no flag): no root body. npx tsx scripts/m131-vanish-diag.mts [--url ..] [--q rootmodel=0]
import puppeteer from 'puppeteer-core'
import { wildsAt } from './lib/wilds-tp.mts'
import { passBirthKit } from './lib/birth-kit.mts'   // M407: the kit after the look
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), q = flag('--q', '')
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
let fails = 0
const errs: string[] = []
try {
  const p = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  const run = async (qs: string, secs: number) => {
    await p.goto(`${url}/shimmer/open/ather?spine=0&hour=13${qs}`, { waitUntil: 'load', timeout: 240000 })
    await p.waitForFunction(() => !!(window as any).__ather?.state, { timeout: 240000 }); await sleep(3000)
    await p.evaluate(() => { const W = window as any, A = W.__ather; W.__jumps = []; W.__trav = []; let last: any = null; const t0 = performance.now()
      const hook = () => { const t = W.__ather.travel; if (t && !t.__diag) { const f = (...a: any[]) => { W.__trav.push({ t: Math.round(performance.now() - t0), a: JSON.stringify(a).slice(0, 120) }); return t(...a) }; (f as any).__diag = 1; W.__ather.travel = f } }
      setInterval(() => { hook(); const S = W.__ather.state?.(); if (!S) return; const x = S.px ?? S.x, z = S.pz ?? S.z, zn = W.__ather.zone?.()
        if (!last || last.zn !== zn || Math.hypot(x - last.x, z - last.z) > 20) W.__jumps.push({ t: Math.round(performance.now() - t0), zn, x: Math.round(x), z: Math.round(z), spot: (Object.keys(localStorage).filter(k => k.includes('lastspot')).map(k => localStorage.getItem(k)).join(' ') || '').slice(0, 140) })
        last = { x, z, zn } }, 100) })
    if (qs) {   // a fresh profile: born in the Glade (the main check's route), the creator closed
      for (let t = 0; t < 90000 && !(await p.evaluate(() => (window as any).__ather.zone() === 'glade' || !!document.querySelector('[data-panel="birth"]'))); t += 500) await sleep(500)
      if (await p.evaluate(() => !!document.querySelector('[data-panel="birth"]'))) {
        const box = await p.evaluate(() => { let best: DOMRect | null = null, area = Infinity
          for (const e of document.querySelectorAll<HTMLElement>('button, a, [role="button"], div, span')) { const t = (e.innerText ?? '').trim(); if (!t || !/^BE BORN/i.test(t) || t.length > 40) continue
            const r = e.getBoundingClientRect(); if (r.width < 4 || r.height < 4) continue; if (r.width * r.height < area) { area = r.width * r.height; best = r } }
          return best && { x: best.x + best.width / 2, y: best.y + best.height / 2 } })
        if (box) await p.mouse.click(box.x, box.y)
      }
      await p.waitForFunction(() => (window as any).__ather.zone() === 'glade', { timeout: 90000 })
      for (let t = 0; t < 20000; t += 500) { const d = await p.$('[data-creator-done]'); if (d) { await d.click().then(() => passBirthKit(p)); break } await sleep(500) }
      await sleep(2000)
    }
    const at = await wildsAt(p, -307.83, -427.31)
    console.log(`  at ${JSON.stringify(at)}`)
    let gone = false
    for (let i = 0; i < secs; i++) {
      await sleep(1000)
      const s = await p.evaluate(() => { const A = (window as any).__ather, C = A.combat?.(), S = A.state(), K = { x: S.px ?? S.x, z: S.pz ?? S.z }, r = A.roots?.(), rb = (C?.hollows ?? []).filter((h: any) => h.root)
        return { kx: Math.round(K.x), kz: Math.round(K.z), zone: A.zone?.(), clock: +(C?.clock ?? 0).toFixed(1), n: C?.hollows?.length, roots: (C?.hollows ?? []).filter((h: any) => h.root).length,
          near: (C?.hollows ?? []).filter((h: any) => Math.hypot(h.x - K.x, h.z - K.z) < 130).length, hordes: r?.hordes?.length ?? null, rootD: rb.length ? Math.round(Math.min(...rb.map((h: any) => Math.hypot(h.x - K.x, h.z - K.z)))) : null, strayAt: (C?.hollows ?? []).filter((h: any) => !h.root).slice(0, 2).map((h: any) => `${Math.round(h.x)},${Math.round(h.z)}`).join(' '), trav: (window as any).__trav?.length ?? 0 } })
      console.log('   ' + JSON.stringify(s))
      if (qs && s.roots === 0 && i > 2) gone = true
    }
    console.log('   travels: ' + JSON.stringify(await p.evaluate(() => (window as any).__trav)))
    console.log('   jumps: ' + JSON.stringify(await p.evaluate(() => (window as any).__jumps)))
    return gone
  }
  const gone = await run(`&rootwalkers=1${q ? '&' + q : ''}`, 16)
  console.log(gone ? '✗ the horde vanished' : '✓ the horde held 40 s'); if (gone) fails++
  await run('', 12)
  const off = await p.evaluate(() => { const A = (window as any).__ather; return { hook: typeof A.roots, bodies: (A.combat?.()?.hollows ?? []).filter((h: any) => h.root).length } })
  const okBare = off.hook === 'undefined' && off.bodies === 0
  console.log(`${okBare ? '✓' : '✗'} bare url: ${JSON.stringify(off)}`); if (!okBare) fails++
  console.log(`${errs.length ? '✗' : '✓'} page errors: ${errs.length} ${errs.slice(0, 3).join(' | ')}`); if (errs.length) fails++
} catch (e) { console.log('✗ threw', String(e).slice(0, 400), errs.slice(0, 3).join(' | ')); fails++ }
finally { await br.close() }
console.log(fails ? `FAIL ${fails}` : 'ALL PASS')
process.exit(fails ? 1 : 0)
