// Lark batch 12-07a (SIGNED all MAIN, athernyx 8a2753b) arcade lines, on prod at 1280x800 DESK:
//  W1 dewdrop HUD counter reads "warren 1" under a run (was "level 1")
//  W2 dewdrop between-warrens banner: the served dewdrop bundle draws "WARREN ${n}" and no "LEVEL ${n}" (canvas text: bundle leg)
//  G1 gravitar shield down reads "◇ shield {r}/{cost}" (was "◇ 0/8"); lit stays "◆ shield"
//  G2 gravitar desk side panel first best row reads "endless" (was "best")
//  D1 driftling run that never fed ends "still a Driftling · never fed" (was "became Driftling · ate 0")
// POSTs blocked (arcade-post-guard). Waits that gate an assert count GAME time (scripts/lib/game-time.mts).
// Usage: npx tsx scripts/lark-1207a-arcade-check.mts [baseUrl] [outDir]
import './lib/arcade-post-guard.mts'
import puppeteer from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
import { installGameClock, waitFor, waitGameSeconds } from './lib/game-time.mts'
const base = process.argv[2] ?? 'https://ather.games'
const out = process.argv[3] ?? '/tmp/lark-1207a-check'; mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const res = (pass: boolean, m: string) => { console.log(`${pass ? 'PASS' : 'FAIL'} ${m}`); if (!pass) fails++ }
const DESKTOP_CSS = `document.addEventListener('DOMContentLoaded', () => { for (const s of document.querySelectorAll('style')) { const t = s.textContent || ''; const i = t.indexOf('@media (hover: hover) and (pointer: fine)'); if (i < 0) continue; const a = t.indexOf('{', i); let d = 0, j = a; for (; j < t.length; j++) { if (t[j] === '{') d++; else if (t[j] === '}') { d--; if (d === 0) break } } const st = document.createElement('style'); st.setAttribute('data-m485-desktop', ''); st.textContent = t.slice(a + 1, j) + ' [data-dev=desk]{display:inline !important} [data-dev=phone]{display:none !important}'; document.head.appendChild(st); break } })`
const br = await puppeteer.launch({ protocolTimeout: 180000, executablePath: '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio'] })
const errs: string[] = []
async function open(id: string) {
  const p = await br.newPage(); await p.setViewport({ width: 1280, height: 800 }); await p.evaluateOnNewDocument(DESKTOP_CSS)
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument(() => { try { localStorage.setItem('arcade.player', JSON.stringify({ id: 'jincheck1207a', name: 'jin-check' })) } catch {} })
  p.on('pageerror', (e: any) => errs.push(`${id}: ${String(e).slice(0, 160)}`))
  await p.goto(`${base}/${id}`, { waitUntil: 'networkidle2', timeout: 90000 }); await sleep(1500)
  return p
}
const startRun = async (p: any) => { for (let i = 0; i < 3; i++) { const vis = await p.evaluate(() => { const b = [...document.querySelectorAll('button')].find(x => /START/i.test(x.textContent || '')); return !!b && !!(b as HTMLElement).offsetParent }); if (!vis) break; await p.evaluate(() => (document.activeElement as any)?.blur?.()); await p.keyboard.press('Enter'); await sleep(700) } }

// ── W1 + W2 dewdrop ──
{
  const p = await open('dewdrop'); await startRun(p); await sleep(800)
  const hud = await p.evaluate(() => document.querySelector('[data-level]')?.textContent?.replace(/\s+/g, ' ').trim() ?? null)
  res(hud === 'warren 1', `W1 dewdrop HUD counter reads "${hud}" (want "warren 1")`)
  await p.screenshot({ path: `${out}/w1-dewdrop-hud.png` })
  const srcs: string[] = await p.evaluate(() => [...document.querySelectorAll('script[src]')].map(s => (s as HTMLScriptElement).src))
  let warren = false, level = false
  for (const s of srcs) { const t = await (await fetch(s)).text(); if (/WARREN \$\{|"WARREN "/.test(t)) warren = true; if (/LEVEL \$\{|"LEVEL "/.test(t)) level = true }
  res(warren && !level, `W2 dewdrop bundle banner: "WARREN \${n}" ${warren ? 'found' : 'MISSING'}, "LEVEL \${n}" ${level ? 'STILL THERE' : 'gone'} (${srcs.length} chunks)`)
  await p.close()
}

// ── G1 + G2 gravitar ──
{
  const p = await open('gravitar')
  const panel = await p.evaluate(() => [...document.querySelectorAll('span.gx-label')].map(s => (s.textContent || '').trim().toLowerCase()).filter(t => t === 'best' || t === 'endless' || /^daily #\d+$/.test(t)))
  res(panel[0] === 'endless' && !panel.includes('best'), `G2 gravitar side panel best rows read [${panel.join(', ')}] (want endless first, no "best")`)
  const state = () => p.evaluate(() => { const c = document.querySelector('canvas') as HTMLCanvasElement | null; const sh = document.querySelector('[data-gv-shield]') as HTMLElement | null; return { ship: c?.dataset.ship ?? null, near: c?.dataset.near ?? null, t: c?.dataset.t ?? null, shield: sh?.dataset.gvShield ?? null, txt: sh?.textContent?.replace(/\s+/g, ' ').trim() ?? null, over: /dashed on the rocks/i.test(document.body.innerText) } })
  const cb = await (await p.$('canvas'))!.boundingBox()
  await p.mouse.move(cb!.x + cb!.width * 0.5, cb!.y + cb!.height * 0.85); await p.mouse.down(); await sleep(900); await p.mouse.up()
  const clk = await installGameClock(p)
  await waitFor(clk, async () => (await state()).shield === '1', { gameS: 4, capRealS: 60 })
  const lit = await state()
  res(lit.txt === '◆ shield', `G1 gravitar lit shield reads "${lit.txt}" (want "◆ shield")`)
  await waitGameSeconds(clk, 2.3) // past the start grace
  // dive the spark at the nearest world (m465's velocity-aim driver) until the shield is spent
  let s = await state(), prev: any = null; const t0 = Date.now()
  while (Date.now() - t0 < 120000 && s.shield !== '0' && !s.over) {
    const [x, y, a] = (s.ship ?? '0,0,0').split(',').map(Number), [nx, ny] = (s.near ?? '0,0').split(',').map(Number)
    let vx = 0, vy = 0
    if (prev) { const [px, py] = (prev.ship ?? '0,0,0').split(',').map(Number); const dtS = Number(s.t) - Number(prev.t); if (dtS > 0.02) { vx = (x - px) / dtS; vy = (y - py) / dtS } }
    const dx = nx - x, dy = ny - y, dd = Math.hypot(dx, dy) || 1
    const want = Math.atan2(dy / dd * 150 - vy, dx / dd * 150 - vx), da = Math.atan2(Math.sin(want - a), Math.cos(want - a))
    if (Math.abs(da) > 0.15) { const k = da > 0 ? 'ArrowRight' : 'ArrowLeft'; await p.keyboard.down(k); await sleep(Math.min(120, Math.abs(da) / 3.3 * 1000)); await p.keyboard.up(k) }
    await p.keyboard.down('ArrowUp'); await sleep(140); await p.keyboard.up('ArrowUp')
    prev = s; s = await state()
  }
  await p.screenshot({ path: `${out}/g1-gravitar-shield-down.png` })
  res(s.shield === '0' && /^◇ shield \d+\/\d+$/.test(s.txt ?? ''), `G1 gravitar shield down reads "${s.txt}" (want "◇ shield {r}/{cost}")`)
  await p.close()
}

// ── D1 driftling ──
{
  const p = await open('driftling'); await startRun(p)
  const clk = await installGameClock(p)
  const summary = () => p.evaluate(() => { const m = /(became|still a)\s+(\S+)\s*·\s*(never fed|ate\s+[\d,]+)/i.exec((document.body.textContent || '').replace(/\s+/g, ' ')); return m ? m[0] : null })
  await waitFor(clk, async () => !!(await summary()), { gameS: 200, capRealS: 420 }) // idle: eaten, or the 3-minute current
  const line = await summary()
  await p.screenshot({ path: `${out}/d1-driftling-never-fed.png` })
  res(line === 'still a Driftling · never fed', `D1 driftling never-fed run ends "${line}" (want "still a Driftling · never fed")`)
  await p.close()
}

res(errs.length === 0, `no page errors (${errs.length}${errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''})`)
await br.close()
console.log(fails ? `${fails} FAIL` : 'ALL PASS')
process.exit(fails ? 1 : 0)
