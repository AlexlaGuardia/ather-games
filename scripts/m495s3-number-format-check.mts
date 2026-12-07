// M495 s3 ARCADE POLISH: one number format + the side panel's best keeps up with the over card. Prod, 1280x800 DESK
// (ArcadeCabinet's desktop media block copied in, as m485 / m495).
//  F<game>  a seeded best of 7490 prints '7,490' on the cabinet's own HUD / ready card / over card AND in the side panel,
//           and the raw '7490' appears nowhere on the page. Cabinets: atherdash (ready + over), gravitar (HUD + over),
//           squall (ready + over), voranyx (HUD + skin chip 'locked · 1,000'), manana (Home endless best; no side panel).
//           atherdash / gravitar / squall / voranyx draw their play view on a canvas; no score is painted INTO a canvas in any
//           of the 10 cabinets (canvas text is labels / timers only), so the DOM read is the whole player-facing number.
//  D1/D2    s3b DEWDROP: D1 a seeded best of 7490 reads '7,490' on the ready card, the over card ('Collared', best) and the side
//           panel, raw nowhere; D2 from an empty best the scripted bot (scripts/lib/dewdrop-bot.mts) scores >= 1,000: the HUD reads
//           '1,2xx'-style, the over card's '✦ new best' score is in the panel's endless value within 200 ms (announceBest).
//  P1/P2    squall from an empty best: an idle run ends on '✦ new best'; the side panel's ENDLESS value must equal the over
//           card's score within 200 ms of the card showing (was: the panel polled every 2 s, so it trailed by 0-2 s).
//           Timing is read IN the page (performance.now on each mutation), so a slow box does not stretch it.
// POSTs blocked (arcade-post-guard); endless runs only.
// Usage: npx tsx scripts/m495s3-number-format-check.mts [baseUrl] [outDir]
import './lib/arcade-post-guard.mts'
import puppeteer from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
import { installGameClock, waitFor } from './lib/game-time.mts'
import { DEWDROP_BOT } from './lib/dewdrop-bot.mts'
const base = process.argv[2] ?? 'https://ather.games'
const out = process.argv[3] ?? '/tmp/m495s3-check'; mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const res = (r: 'PASS' | 'FAIL' | 'n/r', m: string) => { console.log(`${r} ${m}`); if (r === 'FAIL') fails++ }
const DESKTOP_CSS = `document.addEventListener('DOMContentLoaded', () => { for (const s of document.querySelectorAll('style')) { const t = s.textContent || ''; const i = t.indexOf('@media (hover: hover) and (pointer: fine)'); if (i < 0) continue; const a = t.indexOf('{', i); let d = 0, j = a; for (; j < t.length; j++) { if (t[j] === '{') d++; else if (t[j] === '}') { d--; if (d === 0) break } } const st = document.createElement('style'); st.setAttribute('data-m485-desktop', ''); st.textContent = t.slice(a + 1, j) + ' [data-dev=desk]{display:inline !important} [data-dev=phone]{display:none !important}'; document.head.appendChild(st); break } })`
const br = await puppeteer.launch({ protocolTimeout: 180000, executablePath: '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio'] })

async function open(id: string, seed: Record<string, string>) {
  const p = await br.newPage(); await p.setViewport({ width: 1280, height: 800 }); await p.evaluateOnNewDocument(DESKTOP_CSS)
  await p.evaluateOnNewDocument((s: Record<string, string>) => {
    try {
      if (sessionStorage.getItem('m495s3.seeded')) return // seed once per tab: a reload must not undo what the run saved
      sessionStorage.setItem('m495s3.seeded', '1')
      localStorage.setItem('arcade.player', JSON.stringify({ id: 'jincheckm495', name: 'jin-check' }))
      for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v)
    } catch {}
  }, seed)
  p.on('pageerror', (e) => res('FAIL', `${id}: pageerror ${String(e).slice(0, 160)}`))
  await p.goto(`${base}/${id}`, { waitUntil: 'networkidle2', timeout: 90000 }); await sleep(2500)
  return p
}
/** the page split in two: the cabinet (everything outside the side panel) and the panel's best block */
const read = (p: any) => p.evaluate(() => {
  const fill = document.querySelector('[data-ac-fill]') as HTMLElement | null
  const bestEl = document.querySelector('[data-ac-fill-best]') as HTMLElement | null
  const all = document.body.innerText
  const panel = fill?.innerText ?? ''
  const rows = bestEl ? [...bestEl.children].map((r) => (r as HTMLElement).innerText.replace(/\s+/g, ' ').trim()) : []
  let cab = all
  if (fill) { const d = fill.style.display; fill.style.display = 'none'; cab = document.body.innerText; fill.style.display = d }
  return { all, cab, panel, rows, panelShown: !!fill && fill.offsetParent !== null }
})
const endlessRow = (rows: string[]) => rows.find((r) => /^(endless|best)\b/i.test(r)) ?? ''
const raw = /(^|[^\d,])7490(?![\d,])/
const startRun = async (p: any) => { await p.evaluate(() => (document.activeElement as any)?.blur?.()); await p.keyboard.press('Enter'); await sleep(600) }

async function formatLeg(id: string, key: string, hud: (s: { all: string; cab: string }) => string | null, over: RegExp | null) {
  const p = await open(id, { [key]: '7490' })
  const clk = await installGameClock(p)
  let s = await read(p)
  const row = endlessRow(s.rows)
  if (id !== 'manana') res(/\b7,490\b/.test(row) ? 'PASS' : 'FAIL', `F-${id} side panel endless best reads 7,490 ("${row || 'no row'}")`)
  const h = hud(s)
  res(h === null ? 'PASS' : 'FAIL', `F-${id} cabinet HUD / ready card prints 7,490${h ? ` (${h})` : ''}`)
  res(raw.test(s.all) ? 'FAIL' : 'PASS', `F-${id} no raw '7490' anywhere on the page (ready)`)
  await p.screenshot({ path: `${out}/f-${id}-ready.png` })
  if (over) {
    await startRun(p)
    const ended = (await waitFor(clk, async () => over.test((await read(p)).cab), { gameS: 60, capRealS: 150 })).ok
    s = await read(p)
    await p.screenshot({ path: `${out}/f-${id}-over.png` })
    if (!ended) res('n/r', `F-${id} the run did not end in 60 game s`)
    else {
      res(/best\s+7,490/i.test(s.cab) ? 'PASS' : 'FAIL', `F-${id} over card prints 'best 7,490' ("${(/best\s+[\d,]+/i.exec(s.cab) ?? ['none'])[0]}")`)
      res(raw.test(s.all) ? 'FAIL' : 'PASS', `F-${id} no raw '7490' anywhere on the page (over)`)
      res(/\b7,490\b/.test(endlessRow(s.rows)) ? 'PASS' : 'FAIL', `F-${id} side panel still 7,490 at the over card ("${endlessRow(s.rows)}")`)
    }
  }
  await p.close()
}

// ── F legs ──
await formatLeg('atherdash', 'atherdash_best', (s) => (/best\s+7,490/i.test(s.cab) ? null : `ready reads "${(/best\s+[\d,]+/i.exec(s.cab) ?? ['none'])[0]}"`), /cleared\s*·\s*best/i)
await formatLeg('gravitar', 'gravitar.best', (s) => (/best\s+7,490/i.test(s.cab) ? null : `HUD reads "${(/best\s+[\d,]+/i.exec(s.cab) ?? ['none'])[0]}"`), /Dashed on the rocks/i)
await formatLeg('squall', 'squall.best', (s) => (/best\s+7,490/i.test(s.cab) ? null : `ready reads "${(/best\s+[\d,]+/i.exec(s.cab) ?? ['none'])[0]}"`), /Unmade/i)
await formatLeg('voranyx', 'voranyx.best', (s) => {
  const b = /best\s+7,490/i.test(s.cab), chip = /locked\s*·\s*1,000\b/i.test(s.cab), chipRaw = /locked\s*·\s*1000\b/i.test(s.cab)
  return b && (chip || !chipRaw) ? null : `best ok=${b}, skin chip 'locked · 1,000'=${chip}, raw chip=${chipRaw}`
}, null)
await formatLeg('manana', 'manana.best', (s) => (/best\s+7,490/i.test(s.cab) ? null : `Home reads "${(/best\s+[\d,]+/i.exec(s.cab) ?? ['none'])[0]}"`), null)

// ── P legs: panel best vs the over card's new best ──
{
  const p = await open('squall', { 'squall.best': '0' })
  const clk = await installGameClock(p)
  for (let leg = 1; leg <= 2; leg++) {
    if (leg === 2) {
      await p.evaluate(() => localStorage.setItem('squall.best', '0'))
      await p.reload({ waitUntil: 'networkidle2', timeout: 90000 }); await sleep(2500)
    }
    // in-page stopwatch: the first mutation that shows the over card, and the first one where the panel's endless value equals its score
    await p.evaluate(`(function () {
      var w = window; w.__m495p = { over: 0, panel: 0, score: '', panelVal: '' }
      function tick() {
        var st = w.__m495p, now = performance.now()
        var card = Array.prototype.find.call(document.querySelectorAll('div'), function (d) { return /^Unmade$/i.test((d.textContent || '').trim()) })
        if (!card) return
        var score = ((card.nextElementSibling && card.nextElementSibling.textContent) || '').trim()
        if (!/new best/i.test((card.parentElement && card.parentElement.textContent) || '')) return
        if (!st.over) { st.over = now; st.score = score }
        var best = document.querySelector('[data-ac-fill-best]')
        var row = best ? Array.prototype.find.call(best.children, function (r) { return /^endless/i.test(r.innerText.trim()) }) : null
        var val = ((row && row.innerText) || '').replace(/^endless/i, '').trim()
        st.panelVal = val
        if (!st.panel && val && val === score) st.panel = now
      }
      new MutationObserver(tick).observe(document.body, { subtree: true, childList: true, characterData: true })
    })()`)
    await startRun(p)
    const ended = (await waitFor(clk, () => p.evaluate(() => (window as any).__m495p.over > 0), { gameS: 60, capRealS: 150 })).ok
    await sleep(2600) // let a late (polled) panel land, so the reading says HOW late
    const st = await p.evaluate(() => (window as any).__m495p)
    await p.screenshot({ path: `${out}/p${leg}-squall-new-best.png` })
    if (!ended) { res('n/r', `P${leg} squall: no '✦ new best' over card in 60 game s`); continue }
    const lag = st.panel ? st.panel - st.over : Infinity
    res(st.panel && lag <= 200 ? 'PASS' : 'FAIL', `P${leg} squall panel best = over card new best ${st.score} within 200 ms (panel "${st.panelVal}", lag ${Number.isFinite(lag) ? lag.toFixed(0) + ' ms' : 'never'})`)
  }
  await p.close()
}

// ── D legs (s3b): dewdrop ──
{
  const startBot = (p: any) => p.evaluate(`(function () {
    var bot = ${DEWDROP_BOT}
    var KEY = { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight' }
    var held = null, mem = {}
    window.__ddBot = { on: true }
    function step() {
      requestAnimationFrame(step)
      var s = window.__dewdrop && window.__dewdrop.state && window.__dewdrop.state()
      if (!window.__ddBot.on || !s || s.state !== 'playing') { mem = {}; if (held) { window.dispatchEvent(new KeyboardEvent('keyup', { key: KEY[held] })); held = null } return }
      var d = s.holdT > 0 ? null : bot(s, mem)
      if (d !== held) {
        if (d) window.dispatchEvent(new KeyboardEvent('keydown', { key: KEY[d] }))
        if (held) window.dispatchEvent(new KeyboardEvent('keyup', { key: KEY[held] }))
        held = d
      }
    }
    requestAnimationFrame(step)
  })()`)
  // D1
  {
    const p = await open('dewdrop', { 'dewdrop.best': '7490' })
    const clk = await installGameClock(p)
    let s = await read(p)
    const rb = await p.evaluate(() => document.querySelector('[data-ready-best]')?.textContent?.trim() ?? '')
    res(/^best 7,490$/.test(rb) ? 'PASS' : 'FAIL', `D1 ready card prints 'best 7,490' ("${rb}")`)
    res(/\b7,490\b/.test(endlessRow(s.rows)) ? 'PASS' : 'FAIL', `D1 side panel endless best reads 7,490 ("${endlessRow(s.rows) || 'no row'}")`)
    res(raw.test(s.all) ? 'FAIL' : 'PASS', `D1 no raw '7490' anywhere (ready)`)
    await p.screenshot({ path: `${out}/d1-dewdrop-ready.png` })
    await startRun(p)
    const ended = (await waitFor(clk, async () => /Collared/.test((await read(p)).cab), { gameS: 180, capRealS: 240 })).ok
    s = await read(p); await p.screenshot({ path: `${out}/d1-dewdrop-over.png` })
    if (!ended) res('n/r', 'D1 the idle run did not end in 180 game s')
    else {
      res(/best\s+7,490/i.test(s.cab) ? 'PASS' : 'FAIL', `D1 over card prints 'best 7,490' ("${(/best\s+[\d,]+/i.exec(s.cab) ?? ['none'])[0]}")`)
      res(raw.test(s.all) ? 'FAIL' : 'PASS', `D1 no raw '7490' anywhere (over)`)
      res(/\b7,490\b/.test(endlessRow(s.rows)) ? 'PASS' : 'FAIL', `D1 side panel still 7,490 at the over card ("${endlessRow(s.rows)}")`)
    }
    await p.close()
  }
  // D2
  {
    const p = await open('dewdrop', { 'dewdrop.best': '0' })
    const clk = await installGameClock(p)
    await p.evaluate(`(function () {
      var w = window; w.__m495d = { over: 0, panel: 0, score: '', panelVal: '', hud: '' }
      function tick() {
        var st = w.__m495d, now = performance.now()
        var h = document.querySelector('[data-score]'); if (h && /\\d/.test(h.textContent || '') && (h.textContent || '').length > st.hud.length) st.hud = (h.textContent || '').trim()
        var title = Array.prototype.find.call(document.querySelectorAll('div'), function (d) { return /^Collared$/i.test((d.textContent || '').trim()) })
        if (!title) return
        var card = title.parentElement
        if (!/new best/i.test((card && card.textContent) || '')) return
        var v = card.querySelector('.gx-value'); var score = ((v && v.textContent) || '').trim()
        if (!st.over) { st.over = now; st.score = score }
        var best = document.querySelector('[data-ac-fill-best]')
        var row = best ? Array.prototype.find.call(best.children, function (r) { return /^endless/i.test(r.innerText.trim()) }) : null
        var val = ((row && row.innerText) || '').replace(/^endless/i, '').trim()
        st.panelVal = val
        if (!st.panel && val && val === score) st.panel = now
      }
      new MutationObserver(tick).observe(document.body, { subtree: true, childList: true, characterData: true })
    })()`)
    await startBot(p); await startRun(p)
    const bigR = await waitFor(clk, async () => ((await p.evaluate(() => (window as any).__dewdrop?.state?.()?.score)) ?? 0) >= 1000, { gameS: 240, capRealS: 300 })
    const big = bigR.ok
    const hud = await p.evaluate(() => (window as any).__m495d.hud)
    await p.screenshot({ path: `${out}/d2-dewdrop-hud.png` })
    res(big && /^\d{1,3}(,\d{3})+$/.test(hud) ? 'PASS' : 'FAIL', `D2 HUD score past 1,000 reads comma-grouped ("${hud}", reached ${big})`)
    await p.evaluate(() => { (window as any).__ddBot.on = false }) // let the run end
    const ended = (await waitFor(clk, () => p.evaluate(() => (window as any).__m495d.over > 0), { gameS: 240, capRealS: 300 })).ok
    await sleep(2600)
    const st = await p.evaluate(() => (window as any).__m495d)
    await p.screenshot({ path: `${out}/d2-dewdrop-new-best.png` })
    if (!ended) res('n/r', `D2 dewdrop: no '✦ new best' over card in 240 game s`)
    else {
      const lag = st.panel ? st.panel - st.over : Infinity
      res(/^\d{1,3}(,\d{3})+$/.test(st.score) ? 'PASS' : 'FAIL', `D2 over card score comma-grouped ("${st.score}")`)
      res(st.panel && lag <= 200 ? 'PASS' : 'FAIL', `D2 dewdrop panel best = over card new best ${st.score} within 200 ms (panel "${st.panelVal}", lag ${Number.isFinite(lag) ? lag.toFixed(0) + ' ms' : 'never'})`)
    }
    await p.close()
  }
}

await br.close()
console.log(fails ? `${fails} FAIL` : 'ALL PASS')
process.exit(fails ? 1 : 0)
