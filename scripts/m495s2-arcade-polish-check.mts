// M495 s2 ARCADE POLISH CHECK (second half), prod at 1280x800 DESK, non-owner, POSTs refused (arcade-post-guard):
//   B1 a daily over card whose submit is refused still shows TODAY'S board: the card's board header reads
//      'daily board · #N' (it read 'daily board' + 'no runs yet today' when the POST failed, even over a full board)
//      and lists the same rows GET /api/arcade/leaderboard serves (min 8). Seedfall daily: an idle seed shatters on a
//      branch at depth > 0, so the card SUBMITS (a 0 score only reads the board and never showed the bug).
//   L1 Lucernyx (owner, back-room): the board keeps drawing through moves. The draw loop threw on a move's first
//      frame (rAF ts earlier than the move's t0 -> hop -1 -> NaN gradient) and, as it re-armed AFTER render, the board
//      froze for the rest of the session. 6 fresh games x the opening slide (7,0)->(6,1) + the AI answer: no page
//      error, and the canvas still changes frame to frame (the backdrop pulses) after each.
// Usage: OWNER_KEY=... npx tsx scripts/m495s2-arcade-polish-check.mts [baseUrl]
import './lib/arcade-post-guard.mts'
import puppeteer from 'puppeteer-core'
import { existsSync, readFileSync } from 'node:fs'
const KEY = process.env.OWNER_KEY || (existsSync('.env') ? /OWNER_KEY=(.+)/.exec(readFileSync('.env', 'utf8'))?.[1]?.trim() : undefined)
const base = process.argv[2] ?? 'https://ather.games'
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const DESKTOP_CSS = `document.addEventListener('DOMContentLoaded', () => { for (const s of document.querySelectorAll('style')) { const t = s.textContent || ''; const i = t.indexOf('@media (hover: hover) and (pointer: fine)'); if (i < 0) continue; const a = t.indexOf('{', i); let d = 0, j = a; for (; j < t.length; j++) { if (t[j] === '{') d++; else if (t[j] === '}') { d--; if (d === 0) break } } const st = document.createElement('style'); st.setAttribute('data-m485-desktop', ''); st.textContent = t.slice(a + 1, j) + ' [data-dev=desk]{display:inline !important} [data-dev=phone]{display:none !important}'; document.head.appendChild(st); break } })`
let fails = 0
const ok = (c: boolean, m: string) => { if (!c) fails++; console.log(`${c ? 'PASS' : 'FAIL'} ${m}`) }
const br = await puppeteer.launch({ protocolTimeout: 180000, executablePath: '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio'] })
const END: Record<string, RegExp> = { updraft: /Down he goes/i, seedfall: /Snatched|Shattered|Perfect|Rooted/i }
for (const g of ['seedfall']) {
  const ctx = await br.createBrowserContext(); const p = await ctx.newPage(); await p.setViewport({ width: 1280, height: 800 })
  await p.evaluateOnNewDocument(DESKTOP_CSS)
  await p.evaluateOnNewDocument(() => { try { localStorage.setItem('arcade.player', JSON.stringify({ id: 'jincheckm495s2', name: 'jin-check' })) } catch {} })
  await p.goto(`${base}/${g}`, { waitUntil: 'networkidle2', timeout: 90000 }); await sleep(1500)
  await p.evaluate(() => { const b = [...document.querySelectorAll('button')].find(x => /^daily/i.test(x.textContent || '')); (b as HTMLButtonElement | undefined)?.click() })
  await sleep(500); await p.evaluate(() => (document.activeElement as any)?.blur?.()); await p.keyboard.press('Enter')
  const t0 = Date.now(); while (Date.now() - t0 < 120000 && !END[g].test(await p.evaluate(() => document.body.innerText))) await sleep(500)
  await sleep(3000) // the card's board settles (POST refused -> GET)
  const card = await p.evaluate(() => {
    // the over card's board = the DailyLeaderboard holding the RENAME button (the side panel has none)
    const ren = [...document.querySelectorAll('button')].find(b => /rename/i.test(b.textContent || ''))
    let box: HTMLElement | null = ren as HTMLElement | null
    while (box && !/daily board/i.test(box.querySelector('span')?.textContent || '')) box = box.parentElement
    if (!box) return null
    return { head: (box.querySelector('span')?.textContent || '').trim(), rows: box.querySelectorAll('ol > li').length, empty: /no runs yet today/i.test(box.innerText) }
  })
  const got = await p.evaluate(async (g: string) => { try { const r = await fetch(`/api/arcade/leaderboard?game=${g}`, { cache: 'no-store' }); return r.ok ? await r.json() : null } catch { return null } }, g)
  const want = Math.min(8, got?.top?.length ?? 0)
  console.log(`  ${g} card=${JSON.stringify(card)} GET top=${got?.top?.length ?? 'n/a'} (#${got?.number})`)
  ok(!!card && /#\d+/.test(card.head), `B1 ${g} over card board header names today's board ('${card?.head}')`)
  ok(!!card && card.rows === want && (want > 0 ? !card.empty : true), `B1 ${g} over card lists the GET board's rows (${card?.rows} vs ${want})`)
  await ctx.close()
}
if (!KEY) { console.log('FAIL L1 no OWNER_KEY (lucernyx is back-room)'); fails++ } else {
  const ctx = await br.createBrowserContext(); const p = await ctx.newPage(); await p.setViewport({ width: 1280, height: 800 })
  await p.goto(`${base}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'domcontentloaded', timeout: 60000 })
  await p.evaluateOnNewDocument(DESKTOP_CSS)
  const errs: string[] = []; p.on('pageerror', (e: any) => errs.push(String(e.message ?? e).slice(0, 160)))
  await p.goto(`${base}/lucernyx`, { waitUntil: 'networkidle2', timeout: 90000 }); await sleep(1500)
  await p.keyboard.press('Enter'); await sleep(800)
  const box = await p.evaluate(() => { const c = document.querySelector('canvas')!.getBoundingClientRect(); return { x: c.left, y: c.top, w: c.width, h: c.height } })
  const at = (r: number, c: number) => p.mouse.click(box.x + (c + 0.5) * box.w / 8, box.y + (r + 0.5) * box.h / 10)
  const hash = () => p.evaluate(() => { const d = document.querySelector('canvas')!.toDataURL(); let h = 0; for (let i = 0; i < d.length; i += 7) h = (h * 31 + d.charCodeAt(i)) | 0; return h })
  let moved = 0, alive = 0
  for (let g = 0; g < 6; g++) {
    if (g > 0) { await p.evaluate(() => { const b = [...document.querySelectorAll('button')].find(x => /^new$/i.test((x.textContent || '').trim())); (b as HTMLButtonElement | undefined)?.click() }); await sleep(700) }
    const before = await p.evaluate(() => document.body.innerText.includes('your move'))
    await at(7, 0); await sleep(150); await at(6, 1)
    await sleep(2500) // our slide + the AI's answer
    if (before && await p.evaluate(() => document.body.innerText.includes('your move'))) moved++
    const h1 = await hash(); await sleep(350); const h2 = await hash()
    if (h1 !== h2) alive++
  }
  console.log(`  lucernyx moves answered ${moved}/6, canvas live ${alive}/6, errors ${JSON.stringify(errs)}`)
  ok(errs.length === 0, `L1 lucernyx no page error across 6 opening moves (${errs.length})`)
  ok(alive === 6, `L1 lucernyx board keeps drawing after each move (${alive}/6)`)
  await ctx.close()
}
await br.close()
console.log(fails ? `${fails} FAIL` : 'ALL PASS'); process.exit(fails ? 1 : 0)
