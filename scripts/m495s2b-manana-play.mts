// M495 s2b MANA'NANA REAL PLAY (exploration + a few hard asserts) at 1280x800 desktop on prod.
//   npx tsx scripts/m495s2b-manana-play.mts [--url https://ather.games] [--out /tmp/m495s2b] [--part story|endless|all] [--levels 1,2,3,5,7,8,13]
// An on-page greedy bot plays through the board's own markup ([data-board] .grid: buttons = orbs with aria-label =
// element name and data-kind = special, divs = cloud puffs). It prefers firing specials (special + special, then a
// special next to anything), then the longest line, goal colour first. It logs every level card, banner, out-of-moves
// card, combo callout (SURGE / PRISM / STAR / BURST / heat Surge), combo-bonus popup and the side panel, and reloads
// once mid-level. Hard asserts: the finder sees the board (64 cells) and its swaps land (moves go down), 0 page errors.
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync, writeFileSync } from 'fs'
import { LEVELS } from '../src/app/manana/lib/quests'

const flag = (k: string, d: string) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', '/tmp/m495s2b'), part = flag('--part', 'all')
const levels = flag('--levels', '1,2,3,5,7,8,13').split(',').map(Number)
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let pass = 0, fail = 0
const log: string[] = []
const say = (s: string) => { console.log(s); log.push(s) }
const chk = (n: string, c: boolean, x = '') => { if (c) pass++; else fail++; say(`  ${c ? 'ok  ' : 'FAIL'} ${n} ${x}`) }
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio'] })
const clickText = (p: Page, t: string | RegExp) => p.evaluate((src, flags) => { const re = new RegExp(src, flags); const b = [...document.querySelectorAll('button')].find(x => re.test(x.textContent ?? '')); (b as HTMLButtonElement | undefined)?.click(); return !!b }, typeof t === 'string' ? t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') : t.source, typeof t === 'string' ? '' : t.flags)
const live = (p: Page) => p.evaluate(() => !!document.querySelector('[data-board] .grid[data-live]'))
const moves = (p: Page) => p.evaluate(() => Number(document.querySelector('[data-hud="MOVES"] div:last-child')?.textContent ?? -1))
const score = (p: Page) => p.evaluate(() => Number((document.querySelector('[data-score-meter]')?.getAttribute('title') ?? '').replace(/[^\d]/g, '')))
const txt = (p: Page) => p.evaluate(() => document.body.innerText.replace(/\n{2,}/g, '\n'))
const shot = (p: Page, n: string) => p.screenshot({ path: `${out}/${n}.jpg`, type: 'jpeg', quality: 78 })
const drag = async (p: Page, mv: { a: number[]; b: number[] }) => { await p.mouse.move(mv.a[0], mv.a[1]); await p.mouse.down(); await p.mouse.move(mv.b[0], mv.b[1], { steps: 4 }); await p.mouse.up() }

// the finder: reads the board's own markup (M495 s2b: the old '.grid.gap-1\.5' class is gone; gap is inline now)
const pickMove = (p: Page, goal: string) => p.evaluate((goal) => {
  const g = document.querySelector('[data-board] .grid') as HTMLElement | null; if (!g) return null
  const cells = [...g.children] as HTMLElement[]; const W = 8; if (cells.length !== 64) return { n: cells.length } as never
  const lab = cells.map(c => c.getAttribute('aria-label') ?? '')
  const kind = cells.map(c => c.getAttribute('data-kind') ?? '')
  const locked = cells.map(c => c.tagName !== 'BUTTON' || !!c.querySelector('.border-\\[\\#e7c878\\]'))
  const score = (b: string[]) => { const m = new Set<number>(); for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const c = b[y * W + x]; if (!c || c === 'Cloud-puff') continue
      let k = x; while (k < 8 && b[y * W + k] === c) k++; if (k - x >= 3) for (let q = x; q < k; q++) m.add(y * W + q)
      k = y; while (k < 8 && b[k * W + x] === c) k++; if (k - y >= 3) for (let q = y; q < k; q++) m.add(q * W + x) }
    return m }
  // only lines the swap itself makes count: a collared orb does not match, so a standing 'line' through a collar is
  // not a move (the first bot looped 415 swaps on L13 picking one)
  const m0 = score(lab)
  const gain = (b: string[], i: number, j: number) => { const m = score(b); if (!m.has(i) && !m.has(j)) return 0
    let n = 0, gs = 0; m.forEach(k => { if (!m0.has(k)) { n++; if (b[k] === goal) gs++ } }); return gs * 10 + n }
  let best: [number, number, number, string] | null = null
  const bad = ((window as unknown as { __bad?: string[] }).__bad ?? [])
  for (let i = 0; i < 64; i++) for (const j of [i + 1, i + W]) { if (j >= 64 || (j === i + 1 && j % W === 0) || locked[i] || locked[j] || bad.includes(`${i}-${j}`)) continue
    let sc = 0, why = 'line'
    if (kind[i] && kind[j]) { sc = 1000; why = `combo ${kind[i]}+${kind[j]}` }
    else if (kind[i] || kind[j]) { sc = 300; why = `fire ${kind[i] || kind[j]}` }
    else { const b = lab.slice(); [b[i], b[j]] = [b[j], b[i]]; sc = gain(b, i, j); if (sc >= 5) why = 'line5'; else if (sc >= 4) why = 'line4' }
    if (sc && (!best || sc > best[2])) best = [i, j, sc, why] }
  if (!best) return null
  const ctr = (i: number) => { const r = cells[i].getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2] }
  return { a: ctr(best[0]), b: ctr(best[1]), why: best[3], pair: `${best[0]}-${best[1]}`, specials: kind.filter(Boolean) }
}, goal)

const watch = (p: Page) => p.evaluate(() => {
  const W = window as unknown as Record<string, unknown> & { __ev: string[]; __seenWin: boolean }
  W.__ev = []; W.__seenWin = false
  new MutationObserver((recs) => {
    for (const r of recs) r.addedNodes.forEach(n => {
      if (!(n instanceof HTMLElement)) return
      if (n.hasAttribute('data-bonus-popup')) W.__ev.push('bonus ' + n.textContent)
      const c = n.querySelector?.('.manana-callout') ?? (n.classList?.contains('manana-callout') ? n : null)
      if (c) W.__ev.push('callout ' + c.textContent?.trim())
    })
    const e = document.querySelector('[data-win-stars]')
    if (e && !W.__seenWin) { W.__seenWin = true
      const met = [...document.querySelectorAll('[data-win-cond]')].map(c => (c.getAttribute('data-win-met') === '1' ? '★' : '☆') + (c.textContent ?? '').replace(/[★☆]/g, ''))
      W.__ev.push(`WIN stars=${e.getAttribute('data-win-stars')} ${met.join(' | ')}`) }
    if (!e) W.__seenWin = false
  }).observe(document.body, { childList: true, subtree: true })
})
const events = (p: Page) => p.evaluate(() => { const W = window as unknown as { __ev: string[] }; const e = W.__ev ?? []; W.__ev = []; return e })
const goalName = (id: number) => { const lv = LEVELS.find(l => l.id === id)!; return lv.goal.kind === 'collect' ? ['Storm', 'Water', 'Mana', 'Earth', 'Heart', 'Ember'][lv.goal.color!] ?? '' : '' }

let finderLanded = false
// play the board until a win banner, an out-of-moves card or the cap; returns the end
async function play(p: Page, goal: string, capS: number, tag: string, reloadAt = -1): Promise<string> {
  const t0 = Date.now(); let n = 0, rejected = 0, whys: Record<string, number> = {}
  while (Date.now() - t0 < capS * 1000) {
    if (await p.evaluate(() => !!document.querySelector('[data-win-stars]'))) { await sleep(500); await shot(p, `${tag}-win`); return `win after ${n} swaps (${rejected} refused) ${JSON.stringify(whys)}` }
    if (/OUT OF MOVES/.test(await txt(p))) { await shot(p, `${tag}-over`); return `over after ${n} swaps (${rejected} refused) ${JSON.stringify(whys)}` }
    if (!(await live(p))) { await sleep(150); continue }
    const mv = await pickMove(p, goal) as { a: number[]; b: number[]; why: string; pair: string; n?: number } | null
    if (mv && 'n' in mv && mv.n !== undefined) { say(`  ${tag}: board has ${mv.n} cells, not 64`); return 'finder-miss' }
    if (!mv) { await sleep(400); continue }
    const m0 = await moves(p); await drag(p, mv); n++; whys[mv.why.split(' ')[0]] = (whys[mv.why.split(' ')[0]] ?? 0) + 1
    if (mv.why !== 'line') say(`  ${tag} swap ${n}: ${mv.why}`)
    await sleep(350)
    const m1 = await moves(p); if (m0 > 0 && m1 === m0 - 1) { finderLanded = true; await p.evaluate(() => { (window as unknown as { __bad?: string[] }).__bad = [] }) }
    else if (m1 === m0 && await live(p)) { rejected++; await p.evaluate((k) => { const w = window as unknown as { __bad?: string[] }; (w.__bad ??= []).push(k) }, mv.pair) }
    if (n === reloadAt) return 'reload'
  }
  return `cap after ${n} swaps (${rejected} refused)`
}

const ctx = await br.createBrowserContext()
const p = await ctx.newPage(); await p.setViewport({ width: 1280, height: 800 })
const errs: string[] = []
p.on('pageerror', e => errs.push('PAGEERR ' + String(e).slice(0, 200)))
p.on('console', m => { if (m.type() === 'error') errs.push('console ' + m.text().slice(0, 200)) })
await p.evaluateOnNewDocument('window.__name = (f) => f')
const home = async () => { await p.goto(`${url}/manana`, { waitUntil: 'networkidle2', timeout: 120000 }); await sleep(1200); await watch(p) }
await home()
await shot(p, '0-home'); say('--- HOME\n' + (await txt(p)).slice(0, 600))

if (part === 'story' || part === 'all') {
  for (const id of levels) {
    // unlock up to this level the way a save would (real clears play L1/L2 in order; later ones are seeded)
    if (id > 2) { await p.evaluate((id) => { const s: Record<number, number> = JSON.parse(localStorage.getItem('manana.quest.stars') ?? '{}'); for (let i = 1; i < id; i++) s[i] = s[i] ?? 1
      localStorage.setItem('manana.quest.stars', JSON.stringify(s)); localStorage.setItem('manana.quest.level', String(Math.max(Number(localStorage.getItem('manana.quest.level') ?? 0), id - 1))) }, id); await home() }
    await clickText(p, 'Story'); await sleep(1500)
    if (id === levels[0]) { await shot(p, '1-trail'); say('--- TRAIL\n' + (await txt(p)).slice(0, 900)) }
    const ok = await p.evaluate((i) => { const b = document.querySelector(`[data-pitstop="${i}"]`) as HTMLButtonElement | null; b?.click(); return !!b && !b.disabled }, id - 1); await sleep(1800)
    const conds = await p.evaluate(() => [...document.querySelectorAll('[data-star-checklist] [data-star-cond]')].map(e => (e.textContent ?? '').replace(/[★✓]/g, '').trim()))
    await shot(p, `L${id}-card`)
    say(`--- L${id} ${LEVELS[id - 1].name} pitstop=${ok} conds=${JSON.stringify(conds)} moves=${await moves(p)}`)
    say('  panel: ' + (await p.evaluate(() => (document.querySelector('[data-hud-grid]')?.parentElement?.innerText ?? '').replace(/\s+/g, ' ').slice(0, 300))))
    if (id === 2) {
      // reload mid-level: 4 swaps in, then reload, and see where the game puts us
      const r = await play(p, goalName(id), 60, `L${id}`, 4); say(`  L${id} before reload: ${r} moves=${await moves(p)} score=${await score(p)}`)
      await p.reload({ waitUntil: 'networkidle2' }); await sleep(1500); await watch(p); await shot(p, `L${id}-after-reload`)
      say('  after reload: ' + (await txt(p)).slice(0, 300).replace(/\n/g, ' / '))
      if (!(await p.evaluate(() => !!document.querySelector('[data-board] .grid')))) { await clickText(p, 'Story'); await sleep(1500)
        await p.evaluate((i) => (document.querySelector(`[data-pitstop="${i}"]`) as HTMLButtonElement)?.click(), id - 1); await sleep(1800) }
      say(`  L${id} resumed? moves=${await moves(p)} score=${await score(p)}`)
    }
    for (let att = 1; att <= 3; att++) {
      const end = await play(p, goalName(id), 200, `L${id}a${att}`)
      say(`  L${id} try ${att} END ${end} score=${await score(p)}`)
      for (const e of await events(p)) say('   ev ' + e)
      if (/^over/.test(end)) { say('  over card: ' + (await p.evaluate(() => (document.querySelector('[data-board]')?.textContent ?? '').replace(/\s+/g, ' ').slice(0, 300))))
        if (att < 3) { await clickText(p, 'Retry level'); await sleep(1800); continue }
        await clickText(p, 'To the trail'); await sleep(800); break }
      await sleep(3200); await shot(p, `L${id}-after-win`); say('  after win: ' + (await txt(p)).slice(0, 200).replace(/\n/g, ' / ')); break // banner -> trail
    }
    say(`  saved stars ${await p.evaluate(() => localStorage.getItem('manana.quest.stars'))} level ${await p.evaluate(() => localStorage.getItem('manana.quest.level'))} best ${await p.evaluate(() => localStorage.getItem('manana.quest.best'))}`)
  }
  await shot(p, '2-trail-after')
}

if (part === 'endless' || part === 'all') {
  await home(); await clickText(p, /Endless/); await sleep(1500); await shot(p, 'E-start')
  say('--- ENDLESS moves=' + (await moves(p)) + ' panel: ' + (await p.evaluate(() => (document.querySelector('[data-hud-grid]')?.parentElement?.innerText ?? '').replace(/\s+/g, ' ').slice(0, 300))))
  const end = await play(p, '', 240, 'E')
  say(`  E END ${end} score=${await score(p)} best=${await p.evaluate(() => localStorage.getItem('manana.best'))}`)
  for (const e of await events(p)) say('   ev ' + e)
  if (/^over/.test(end)) { say('  over card: ' + (await p.evaluate(() => (document.querySelector('[data-board]')?.textContent ?? '').replace(/\s+/g, ' ').slice(0, 300))))
    await clickText(p, 'Play again'); await sleep(1500); say(`  play again: moves=${await moves(p)} score=${await score(p)}`) }
  await p.keyboard.press('Escape'); await sleep(800); await shot(p, 'E-pause'); say('  esc: ' + (await txt(p)).slice(-300).replace(/\n/g, ' / '))
  await p.keyboard.press('Escape'); await sleep(600)
  await home(); await shot(p, 'E-home-after'); say('  home after: ' + (await txt(p)).slice(0, 400).replace(/\n/g, ' / '))
}

chk('the finder sees the board and its swaps land (a move spent)', finderLanded)
chk('0 page / console errors', errs.length === 0, errs.slice(0, 5).join(' | '))
writeFileSync(`${out}/log.txt`, log.join('\n'))
await ctx.close(); await br.close()
say(`\nm495s2b manana: ${pass} pass, ${fail} fail`)
process.exit(fail ? 1 : 0)
