// M495 s1 ARCADE POLISH (first half) fixes, on prod at 1280x800 DESK (ArcadeCabinet's desktop media block copied in, as m485).
//  S1 squall end card: "survived Xs · N graze(s)" agrees in number (N=1 -> "graze"). Idle runs until one ends on N=1 (cap 14 runs);
//     every observed card is held to the rule; never seeing N=1 reads n/r, not PASS.
//  D1 driftling desk side panel: once the branch label shows (first bite), every item of the tier/depth row stays inside the row
//     (was: the depth bar pushed past the panel into the screen edge).
//  R1 rekindle daily play view: the "daily · YYYY-MM-DD" line sits on one line (was: wrapped mid-date in the desk panel).
//  R2 rekindle: the reset button and the under-board hint keep a gap (was: touching, "RESET" ran into the hint).
// POSTs blocked (arcade-post-guard), endless runs only for S1/D1; rekindle opens its Daily Machine but posts nothing.
// Usage: npx tsx scripts/m495-arcade-polish-check.mts [baseUrl] [outDir]
import './lib/arcade-post-guard.mts'
import puppeteer from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
const base = process.argv[2] ?? 'https://ather.games'
const out = process.argv[3] ?? '/tmp/m495-check'; mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const res = (r: 'PASS' | 'FAIL' | 'n/r', m: string) => { console.log(`${r} ${m}`); if (r === 'FAIL') fails++ }
const DESKTOP_CSS = `document.addEventListener('DOMContentLoaded', () => { for (const s of document.querySelectorAll('style')) { const t = s.textContent || ''; const i = t.indexOf('@media (hover: hover) and (pointer: fine)'); if (i < 0) continue; const a = t.indexOf('{', i); let d = 0, j = a; for (; j < t.length; j++) { if (t[j] === '{') d++; else if (t[j] === '}') { d--; if (d === 0) break } } const st = document.createElement('style'); st.setAttribute('data-m485-desktop', ''); st.textContent = t.slice(a + 1, j) + ' [data-dev=desk]{display:inline !important} [data-dev=phone]{display:none !important}'; document.head.appendChild(st); break } })`
const br = await puppeteer.launch({ protocolTimeout: 180000, executablePath: '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio'] })
const text = (p: any) => p.evaluate(() => document.body.innerText) as Promise<string>
async function open(id: string) {
  const p = await br.newPage(); await p.setViewport({ width: 1280, height: 800 }); await p.evaluateOnNewDocument(DESKTOP_CSS)
  await p.evaluateOnNewDocument(() => { try { localStorage.setItem('arcade.player', JSON.stringify({ id: 'jincheckm495', name: 'jin-check' })) } catch {} })
  await p.goto(`${base}/${id}`, { waitUntil: 'networkidle2', timeout: 90000 }); await sleep(2000)
  const deskOk = await p.evaluate(() => !!document.querySelector('style[data-m485-desktop]'))
  if (!deskOk) res('FAIL', `${id}: the desktop media block was not found (DESK leg cannot run)`)
  return p
}
const startRun = async (p: any) => { for (let i = 0; i < 3; i++) { const vis = await p.evaluate(() => { const b = [...document.querySelectorAll('button')].find(x => /START/.test(x.textContent || '')); return !!b && !!(b as HTMLElement).offsetParent }); if (!vis) break; await p.evaluate(() => (document.activeElement as any)?.blur?.()); await p.keyboard.press('Enter'); await sleep(700) } }

// ── S1 squall ──
{
  const p = await open('squall'); let saw1 = false; const seen: string[] = []
  for (let run = 0; run < 14 && !saw1; run++) {
    await startRun(p)
    // steer up into the first wave for a varying beat: short runs land on 0-1 grazes (idle runs graze 2-13)
    await p.keyboard.down('w'); await sleep(400 + (run % 4) * 400); await p.keyboard.up('w')
    for (let i = 0; i < 240 && !/Unmade/i.test(await text(p)); i++) await sleep(500)
    const m = /survived\s+[\d.]+s\s*·\s*(\d+)\s+(grazes?)\b/i.exec(await text(p))
    if (!m) { res('FAIL', `S1 squall run ${run + 1}: no "survived ... graze(s)" line on the end card`); break }
    const n = +m[1], noun = m[2].toLowerCase(); seen.push(`${n} ${noun}`)
    if ((n === 1) !== (noun === 'graze')) res('FAIL', `S1 squall end card reads "${n} ${noun}"`)
    if (n === 1) { saw1 = true; await p.screenshot({ path: `${out}/s1-squall-one-graze.png` }) }
    await p.evaluate(() => (document.activeElement as any)?.blur?.()); await p.keyboard.press('Enter'); await sleep(1200)
  }
  const bad = seen.some(s => { const [n, w] = s.split(' '); return (n === '1') !== (w === 'graze') })
  res(bad ? 'FAIL' : saw1 ? 'PASS' : 'n/r', `S1 squall graze noun agrees with the count (cards: ${seen.join(', ') || 'none'})`)
  await p.close()
}

// ── D1 driftling ──
{
  const p = await open('driftling'); let measured = false
  const probe = () => p.evaluate(() => {
    const row = [...document.querySelectorAll('div.font-mono')].find(d => [...d.querySelectorAll('span')].some(s => s.textContent?.trim().toLowerCase() === 'depth')) as HTMLElement | undefined
    if (!row) return null
    const r = row.getBoundingClientRect(); const kids = [...row.children].map(c => c.getBoundingClientRect())
    const hasBranch = row.children.length >= 4
    return { hasBranch, rowR: r.right, maxR: Math.max(...kids.map(k => k.right)), txt: (row as HTMLElement).innerText.replace(/\s+/g, ' ') }
  })
  const keys = ['w', 'a', 's', 'd']
  for (let run = 0; run < 5 && !measured; run++) {
    await startRun(p)
    for (let i = 0; i < 200; i++) {
      const q = await probe(); if (q?.hasBranch) { measured = true; await p.screenshot({ path: `${out}/d1-driftling-branch.png` })
        res(q.maxR <= q.rowR + 1 ? 'PASS' : 'FAIL', `D1 driftling desk HUD row holds its items once the branch shows ("${q.txt}": item right ${q.maxR.toFixed(0)} vs row ${q.rowR.toFixed(0)})`); break }
      if (/Swallowed|The Deep Holds/i.test(await text(p))) break
      const k = keys[(Math.random() * 4) | 0]; await p.keyboard.down(k); await sleep(300); await p.keyboard.up(k)
    }
    if (!measured) { await p.evaluate(() => (document.activeElement as any)?.blur?.()); await p.keyboard.press('Enter'); await sleep(1200) }
  }
  if (!measured) res('n/r', 'D1 driftling: no run bit anything (branch never showed) in 5 runs')
  await p.close()
}

// ── R1 / R2 rekindle ──
{
  const p = await open('rekindle')
  await p.keyboard.press('Enter'); await sleep(900)
  await p.evaluate(() => { const b = [...document.querySelectorAll('button')].find(x => /Daily Machine/i.test(x.textContent || '')); (b as any)?.click() }); await sleep(1500)
  const q = await p.evaluate(() => {
    const date = [...document.querySelectorAll('div')].find(d => d.children.length === 0 && /^daily · \d{4}-\d{2}-\d{2}$/i.test((d.textContent || '').trim())) as HTMLElement | undefined
    const reset = [...document.querySelectorAll('button')].find(b => (b.textContent || '').trim().toLowerCase() === 'reset') as HTMLElement | undefined
    const hint = reset?.nextElementSibling as HTMLElement | undefined
    const lh = date ? parseFloat(getComputedStyle(date).lineHeight) || 15 : 0
    const head = date?.parentElement?.parentElement as HTMLElement | undefined
    const hr = head?.getBoundingClientRect(); const hk = head ? [...head.children].map(c => c.getBoundingClientRect()) : []
    const fit = hr && hk.length ? { l: Math.min(...hk.map(k => k.left)) - hr.left, r: hr.right - Math.max(...hk.map(k => k.right)) } : null
    return { fit, date: date ? { h: date.getBoundingClientRect().height, lh, t: date.textContent } : null, gap: reset && hint ? hint.getBoundingClientRect().left - reset.getBoundingClientRect().right : null }
  })
  await p.screenshot({ path: `${out}/r-rekindle-daily.png` })
  if (!q.date) res('FAIL', 'R1 rekindle: no "daily · date" line in the play view')
  else res(q.date.h < q.date.lh * 1.5 ? 'PASS' : 'FAIL', `R1 rekindle "${q.date.t}" on one line (height ${q.date.h.toFixed(0)} px, line ${q.date.lh.toFixed(0)} px)`)
  res(q.fit && q.fit.l >= -1 && q.fit.r >= -1 ? 'PASS' : 'FAIL', `R1b rekindle play header (network · title/date · sound) stays inside its row (slack left ${q.fit?.l.toFixed(0)} right ${q.fit?.r.toFixed(0)} px)`)
  res(q.gap !== null && q.gap >= 8 ? 'PASS' : 'FAIL', `R2 rekindle reset button and hint keep a gap (${q.gap?.toFixed(1)} px, want >= 8)`)
  await p.close()
}
await br.close()
console.log(fails ? `M495 CHECK: ${fails} FAIL` : 'M495 CHECK: ALL PASS')
process.exit(fails ? 1 : 0)
