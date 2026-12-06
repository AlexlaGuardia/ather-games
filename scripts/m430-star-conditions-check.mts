// M430 STAR CONDITIONS check (Mana'nana Story): each star its own condition.
//   npx tsx scripts/m430-star-conditions-check.mts [--url https://ather.games] [--out docs/looks/m430-2026-12-05] [--clears 6]
// 1280x800 desktop. L1's card shows the 3 conditions (goal / score / bonus). Then real L1 clears by an on-page bot
// (replaying L1 from the trail) until it has seen a goal-only clear (1 star) and a goal+score clear (>= 2 stars, the
// score row met), or runs out of tries. Every clear: banner stars == 1 + the met conditions, the score row met iff the
// clear's score >= the ★2 target, the moves row met iff moves left >= the bonus N. Old saves: an s8-shape count map
// ({"1":3,"2":1}) still loads onto the trail nodes. 0 page errors.
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync } from 'fs'
import { LEVELS } from '../src/app/manana/lib/quests'

const flag = (k: string, d: string) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', '/tmp/m430'), maxClears = Number(flag('--clears', '6'))
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let pass = 0, fail = 0
const chk = (n: string, c: boolean, x = '') => { if (c) { pass++; console.log('  ok  ', n, x) } else { fail++; console.log('  FAIL', n, x) } }
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio'] })
const clickText = (p: Page, t: string) => p.evaluate((t) => { const b = [...document.querySelectorAll('button')].find(x => x.textContent?.includes(t)); (b as HTMLButtonElement | undefined)?.click(); return !!b }, t)

// greedy on-page bot: best visible swap (goal colour first when given); returns screen points for a drag
const pickMove = (p: Page, goal: string) => p.evaluate((goal) => {
  const g = document.querySelector('[data-board] .grid') as HTMLElement; const cells = [...g.children] as HTMLElement[]
  const lab = cells.map(c => c.getAttribute('aria-label') ?? ''); const locked = cells.map(c => c.tagName !== 'BUTTON' || !!c.querySelector('.border-\\[\\#e7c878\\]'))
  const W = 8
  const score = (b: string[]) => { const m = new Set<number>(); for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const c = b[y * W + x]; if (!c || c === 'Cloud-puff') continue
      let k = x; while (k < 8 && b[y * W + k] === c) k++; if (k - x >= 3) for (let q = x; q < k; q++) m.add(y * W + q)
      k = y; while (k < 8 && b[k * W + x] === c) k++; if (k - y >= 3) for (let q = y; q < k; q++) m.add(q * W + x) }
    let gs = 0; m.forEach(i => { if (b[i] === goal) gs++ }); return gs * 10 + m.size }
  let best: [number, number, number] | null = null
  for (let i = 0; i < 64; i++) for (const j of [i + 1, i + W]) { if (j >= 64 || (j === i + 1 && j % W === 0) || locked[i] || locked[j]) continue
    const b = lab.slice(); [b[i], b[j]] = [b[j], b[i]]; const sc = score(b); if (sc && (!best || sc > best[2])) best = [i, j, sc] }
  if (!best) return null
  const ctr = (i: number) => { const r = cells[i].getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2] }
  return { a: ctr(best[0]), b: ctr(best[1]) }
}, goal)
const live = (p: Page) => p.evaluate(() => !!document.querySelector('[data-board] .grid[data-live]'))
const drag = async (p: Page, mv: { a: number[]; b: number[] }) => { await p.mouse.move(mv.a[0], mv.a[1]); await p.mouse.down(); await p.mouse.move(mv.b[0], mv.b[1], { steps: 4 }); await p.mouse.up() }

const L1 = LEVELS[0], S2 = L1.score2!, N3 = L1.bonus!.kind === 'moves' ? L1.bonus!.n : -1
const ctx = await br.createBrowserContext()
const p = await ctx.newPage(); await p.setViewport({ width: 1280, height: 800 })
const errs: string[] = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
await p.evaluateOnNewDocument('window.__name = (f) => f')
await p.goto(`${url}/manana`, { waitUntil: 'networkidle2', timeout: 120000 }); await sleep(1000)
chk('story opens', await clickText(p, 'Story')); await sleep(1300)
await p.evaluate(() => (document.querySelector('[data-pitstop="0"]') as HTMLButtonElement)?.click()); await sleep(1800)
const conds = await p.evaluate(() => [...document.querySelectorAll('[data-star-checklist] [data-star-cond]')].map(e => (e.textContent ?? '').replace(/[★✓]/g, '').trim()))
chk('L1 card shows 3 star conditions', conds.length === 3, JSON.stringify(conds))
chk('L1 conditions = goal / score / bonus', /^Clear 15 Water$/.test(conds[0] ?? '') && (conds[1] ?? '').includes(S2.toLocaleString()) && (conds[2] ?? '').includes(String(N3)), JSON.stringify(conds))
chk('the meter carries the ★2 score notch', await p.evaluate(() => document.querySelectorAll('[data-star-notch]').length === 1))
await p.screenshot({ path: `${out}/l1-card-1280.jpg`, type: 'jpeg', quality: 80 })
await p.evaluate(() => { const W = window as unknown as { __wins: unknown[]; __seen: boolean; __bonus: string[]; __bonusSum: number }; W.__wins = []; W.__seen = false; W.__bonus = []; W.__bonusSum = 0
  new MutationObserver((recs) => {
    // M430 fix: every combo-bonus popup ("+N", its own span) and the meter's running bonus total
    for (const r of recs) r.addedNodes.forEach(n => { if (n instanceof HTMLElement && n.hasAttribute('data-bonus-popup')) W.__bonus.push(n.textContent ?? '') })
    W.__bonusSum = Math.max(W.__bonusSum, Number(document.querySelector('[data-score-meter]')?.getAttribute('data-combo-bonus') ?? 0))
    const e = document.querySelector('[data-win-stars]')
    if (!e) { W.__seen = false; return }
    if (W.__seen) return
    W.__seen = true
    const m = document.querySelector('[data-score-meter]'); const score = Number((m?.getAttribute('title') ?? '').replace(/[^\d]/g, ''))
    const moves = Number(document.querySelector('[data-hud="MOVES"] div:last-child')?.textContent ?? -1)
    const met = [...document.querySelectorAll('[data-win-cond]')].map(c => c.getAttribute('data-win-met') === '1')
    W.__wins.push({ stars: Number(e.getAttribute('data-win-stars')), score, moves, met })
  }).observe(document.body, { childList: true, subtree: true }) })
type Win = { stars: number; score: number; moves: number; met: boolean[] }
let goalOnly = false, withScore = false, clears = 0, tries = 0, shot1 = false, shot2 = false
const t0 = Date.now()
while (clears < maxClears && !(goalOnly && withScore) && Date.now() - t0 < 900000) {
  tries++
  // play L1 to its end
  const t1 = Date.now(); let ended = ''
  while (Date.now() - t1 < 240000) {
    if (await p.evaluate(() => !!document.querySelector('[data-win-stars]'))) {
      const wins = await p.evaluate(() => (window as unknown as { __wins: Win[] }).__wins); const w = wins[wins.length - 1]
      if (w && w.stars === 1 && !shot1) { shot1 = true; await p.screenshot({ path: `${out}/clear-1star-1280.jpg`, type: 'jpeg', quality: 80 }) }
      if (w && w.met[1] && !shot2) { shot2 = true; await p.screenshot({ path: `${out}/clear-score-1280.jpg`, type: 'jpeg', quality: 80 }) }
      ended = 'win'; break
    }
    if (await p.evaluate(() => /OUT OF MOVES/.test(document.body.innerText))) { ended = 'lost'; break }
    if (!(await live(p))) { await sleep(150); continue }
    const mv = await pickMove(p, 'Water'); if (!mv) { await sleep(300); continue }
    await drag(p, mv); await sleep(400)
  }
  if (ended === 'win') {
    clears++
    const w = (await p.evaluate(() => (window as unknown as { __wins: Win[] }).__wins)).at(-1)!
    const n = 1 + (w.met[1] ? 1 : 0) + (w.met[2] ? 1 : 0)
    chk(`clear ${clears}: banner stars = 1 + conditions met`, w.met[0] && w.stars === n, JSON.stringify(w))
    chk(`clear ${clears}: score row met iff score >= ${S2}`, w.met[1] === (w.score >= S2), `score ${w.score}`)
    chk(`clear ${clears}: moves row met iff moves left >= ${N3}`, w.met[2] === (w.moves >= N3), `moves ${w.moves}`)
    if (w.stars === 1) goalOnly = true
    if (w.met[1] && w.stars >= 2) withScore = true
    await sleep(2600) // banner -> trail
    const saved = await p.evaluate(() => JSON.parse(localStorage.getItem('manana.quest.stars') ?? '{}')['1'])
    chk(`clear ${clears}: saved best >= this run`, saved >= w.stars, `saved ${saved}`)
    await p.evaluate(() => (document.querySelector('[data-pitstop="0"]') as HTMLButtonElement)?.click()); await sleep(1800)
  } else if (ended === 'lost') { await clickText(p, 'Retry level'); await sleep(1500) }
  else break
}
console.log(`  clears ${clears} in ${tries} tries`)
// M430 fix (Alex 12-06 'bonuses on combos'): a chain link past the first or a special set off / forged pays a combo bonus
const bon = await p.evaluate(() => { const W = window as unknown as { __bonus: string[]; __bonusSum: number }; return { pops: W.__bonus, sum: W.__bonusSum } })
chk('a combo or chain awarded a bonus popup (+N)', bon.pops.length > 0 && bon.pops.every(t => /^\+\d[\d,]*$/.test(t)), `${bon.pops.length} popups ${JSON.stringify(bon.pops.slice(0, 6))}`)
chk('the combo bonus counted into the run (meter bonus total > 0)', bon.sum > 0, `max run bonus ${bon.sum}`)
chk('a goal-only clear showed 1 star', goalOnly)
chk('a goal + score clear showed >= 2 stars with the score row met', withScore)
// old saves: the s8 count map loads onto the trail nodes
await p.evaluate(() => { localStorage.setItem('manana.quest.stars', JSON.stringify({ 1: 3, 2: 1 })); localStorage.setItem('manana.quest.level', '2') })
await p.goto(`${url}/manana`, { waitUntil: 'networkidle2', timeout: 120000 }); await sleep(1000)
await clickText(p, 'Story'); await sleep(1500)
const nodes = await p.evaluate(() => [0, 1].map(i => Number(document.querySelector(`[data-pitstop="${i}"] [data-node-stars]`)?.getAttribute('data-node-stars') ?? 0)))
chk('an old save loads (node 1 = 3 stars, node 2 = 1)', nodes[0] === 3 && nodes[1] === 1, JSON.stringify(nodes))
await p.screenshot({ path: `${out}/old-save-trail-1280.jpg`, type: 'jpeg', quality: 80 })
// lark 12-05d (signed): L13's surge bonus row reads 'Set off the Ather Surge' on the card
await p.evaluate(() => { const s: Record<number, number> = {}; for (let i = 1; i <= 12; i++) s[i] = 1
  localStorage.setItem('manana.quest.stars', JSON.stringify(s)); localStorage.setItem('manana.quest.level', '12') })
await p.goto(`${url}/manana`, { waitUntil: 'networkidle2', timeout: 120000 }); await sleep(1000)
await clickText(p, 'Story'); await sleep(1500)
await p.evaluate(() => (document.querySelector('[data-pitstop="12"]') as HTMLButtonElement)?.click()); await sleep(1800)
const c13 = await p.evaluate(() => [...document.querySelectorAll('[data-star-checklist] [data-star-cond]')].map(e => (e.textContent ?? '').replace(/[★✓]/g, '').trim()))
chk("L13 card's bonus row = 'Set off the Ather Surge' (lark 12-05d)", c13.length === 3 && c13[2] === 'Set off the Ather Surge', JSON.stringify(c13))
await p.screenshot({ path: `${out}/l13-card-1280.jpg`, type: 'jpeg', quality: 80 })
chk('0 page errors', errs.length === 0, errs.join(' | '))
await ctx.close(); await br.close()
console.log(`\nm430: ${pass} pass, ${fail} fail`)
process.exit(fail ? 1 : 0)
