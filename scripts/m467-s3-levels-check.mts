// M467 s3 check (Dewdrop LEVELS) on prod, 1280x800 desktop:
//  #pin    level 1's warren is unchanged: the served warren-1 hashes to the pinned value (dewdrop.test.ts pins the same),
//          and the fresh board's walls ARE warren 1; the HUD reads level 1; pressure = the s2 tuning
//  #graph  every served warren passes the no-dead-end / no-bridge / reachability proof
//  #bot    a scripted bot (scripts/lib/dewdrop-bot.mts, pressing arrow keys through the page's own key listeners)
//          clears level 1 and the game loads level 2: its warren, the HUD level 2, score + lives carried, harder tuning
//  #shots  one shot per level reached (docs/looks/m467-s3-<date>/)
// Usage: npx tsx scripts/m467-s3-levels-check.mts [outdir] [baseUrl] [attempts=4]
import { testPlayer } from './lib/arcade-post-guard.mts'
import { installGameClock, waitFor } from './lib/game-time.mts'
import { DEWDROP_BOT } from './lib/dewdrop-bot.mts'
import puppeteer from 'puppeteer-core'
import { mkdirSync } from 'fs'
const out = process.argv[2] ?? `docs/looks/m467-s3-${new Date().toISOString().slice(0, 10)}`; mkdirSync(out, { recursive: true })
const url = process.argv[3] ?? 'https://ather.games'
const ATTEMPTS = +(process.argv[4] ?? 4)
const L1_HASH = 'eaacf9f8'
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const check = (ok: boolean, msg: string) => { console.log(`${ok ? 'PASS' : 'FAIL'} ${msg}`); if (!ok) fails++ }
const fnv = (t: string) => { let h = 0x811c9dc5; for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0 } return h.toString(16) }
const walls = (rows: string[]) => rows.map(r => r.replace(/[^#]/g, '_')).join('/')

// the warren graph proof (same rules as dewdrop.test.ts section 11)
function graph(rows: string[]) {
  const H = rows.length, W = rows[0].length
  const wx = (x: number) => (x < 0 ? W - 1 : x > W - 1 ? 0 : x)
  const walk = (x: number, y: number) => y >= 0 && y < H && rows[y][wx(x)] !== '#'
  const nb = (x: number, y: number) => ([[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]] as [number, number][]).filter(([a, b]) => walk(a, b)).map(([a, b]) => `${wx(a)},${b}`)
  const cells: string[] = []
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (walk(x, y)) cells.push(`${x},${y}`)
  const xy = (k: string) => k.split(',').map(Number) as [number, number]
  const dead = cells.filter(k => nb(...xy(k)).length < 2).length
  const edges: [string, string][] = []
  for (const k of cells) for (const n of nb(...xy(k))) if (k < n) edges.push([k, n])
  const reach = (from: string, cut?: [string, string]) => {
    const seen = new Set([from]); const st = [from]
    while (st.length) { const c = st.pop()!; for (const n of nb(...xy(c))) { if (cut && ((cut[0] === c && cut[1] === n) || (cut[1] === c && cut[0] === n))) continue; if (!seen.has(n)) { seen.add(n); st.push(n) } } }
    return seen.size
  }
  const bridges = edges.filter(e => reach(e[0], e) !== cells.length).length
  const sp = rows.join('').indexOf('P')
  const reachable = reach(`${sp % W},${Math.floor(sp / W)}`)
  return { dead, bridges, reachable, cells: cells.length }
}

const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio'] })
const errs: string[] = []
const ctx = await br.createBrowserContext(); const p = await ctx.newPage()
await p.setViewport({ width: 1280, height: 800 })
p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
await p.evaluateOnNewDocument('window.__name = (f) => f')
await p.evaluateOnNewDocument(testPlayer('m467s3'))
const clk = await installGameClock(p)
const shot = (n: string) => p.screenshot({ path: `${out}/${n}.jpg`, type: 'jpeg', quality: 84, captureBeyondViewport: false })
await p.goto(`${url}/dewdrop`, { waitUntil: 'networkidle2', timeout: 120000 }); await sleep(1200)
const st = (): Promise<any> => p.evaluate(() => (window as any).__dewdrop?.state?.() ?? null)
const hud = () => p.evaluate(() => document.querySelector('[data-level]')?.textContent?.replace(/\s+/g, ' ').trim() ?? null)

// ── #pin + #graph ──
const mazes: string[] | null = await p.evaluate(() => (window as any).__dewdrop?.mazes ?? null)
check(!!mazes && mazes.length >= 3, `probe serves the warrens (${mazes?.length ?? 'none'})`)
if (!mazes) { await br.close(); console.log('RESULT FAIL (no probe)'); process.exit(1) }
const rows = mazes.map(m => m.split('/'))
check(fnv(mazes[0]) === L1_HASH, `#pin level-1 warren hash ${fnv(mazes[0])} === pinned ${L1_HASH}`)
const s0 = await st()
check(s0?.level === 1 && walls(s0.grid) === walls(rows[0]), `#pin the fresh board is warren 1 at level 1 (level ${s0?.level})`)
check(s0?.tune?.ghost === 3.5 && s0?.tune?.fright === 6.5 && s0?.tune?.scatter === 6 && s0?.tune?.chase === 18, `#pin level-1 pressure = s2 tuning ${JSON.stringify(s0?.tune)}`)
check(/warren 1/i.test((await hud()) ?? ''), `#pin HUD reads "${await hud()}"`) // MOVED 12-07 (M495): lark 12-07a §1 HUD 'level {n}' -> 'warren {n}' (79834f70 moved the level-2 probe, missed this one)
rows.forEach((r, i) => { const g = graph(r); check(g.dead === 0 && g.bridges === 0 && g.reachable === g.cells, `#graph warren ${i + 1}: ${g.dead} dead ends, ${g.bridges} bridges, ${g.reachable}/${g.cells} reachable from spawn`) })
check(new Set(mazes).size === mazes.length, '#graph every warren is different')

// ── #bot ── the bot runs in the page each frame and presses the arrow keys the game listens to
await p.evaluate(`(function () {
  var bot = ${DEWDROP_BOT}
  var KEY = { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight' }
  var held = null, mem = {}, lives = null
  window.__ddBot = { on: true, frames: 0, deaths: [] }
  function step() {
    requestAnimationFrame(step)
    var s = window.__dewdrop && window.__dewdrop.state && window.__dewdrop.state()
    // the bot's log: each life lost (level, dewdrops left, the Moglins' modes, a * = within 1.5 tiles at the last frame)
    if (s && lives !== null && s.lives < lives && window.__ddBot.last) { var L = window.__ddBot.last
      window.__ddBot.deaths.push('L' + L.level + ' ' + L.motesLeft + ' left [' + L.ghosts.map(function (g) { return g.mode[0] + (Math.abs(g.x - L.px) + Math.abs(g.y - L.py) < 1.5 ? '*' : '') }).join('') + ' f' + L.frightT.toFixed(1) + ']') }
    if (s) lives = s.lives
    if (!window.__ddBot.on || !s || s.state !== 'playing') { mem = {}; if (held) { window.dispatchEvent(new KeyboardEvent('keyup', { key: KEY[held] })); held = null } return }
    window.__ddBot.last = s
    var d = s.holdT > 0 ? null : bot(s, mem)
    if (d !== held) {
      if (d) window.dispatchEvent(new KeyboardEvent('keydown', { key: KEY[d] }))
      if (held) window.dispatchEvent(new KeyboardEvent('keyup', { key: KEY[held] }))
      held = d
    }
    window.__ddBot.frames++
  }
  requestAnimationFrame(step)
})()`)
await p.keyboard.press('Enter'); await sleep(400)
await shot('a-level1-start')
let reached2 = false, shotL3 = false, beforeClear: any = null, at2: any = null
for (let attempt = 1; attempt <= ATTEMPTS && !reached2; attempt++) {
  if (attempt > 1) { await sleep(500); await p.keyboard.press('Enter'); await sleep(600); await p.keyboard.press('Enter'); await sleep(400) } // over card -> ready -> start
  const s = await st(); console.log(`  attempt ${attempt}: ${JSON.stringify({ level: s?.level, state: s?.state, left: s?.motesLeft, lives: s?.lives })}`)
  let last: any = null
  const r = await waitFor(clk, async () => {
    const q = await st(); if (q?.level === 1 && q.state === 'playing') last = q
    return q?.level >= 2 || q?.state === 'dead'
  }, { gameS: 300, pollMs: 250 })
  const q = await st()
  console.log(`  attempt ${attempt}: ${r.ok ? '' : 'TIMEOUT '}${JSON.stringify({ level: q?.level, state: q?.state, left: q?.motesLeft, lives: q?.lives, score: q?.score })} after ${r.gameS.toFixed(0)} game s`)
  console.log(`  attempt ${attempt}: bot log ${JSON.stringify(await p.evaluate(() => (window as any).__ddBot.deaths.splice(0)))}`)
  if (q?.level >= 2) { reached2 = true; beforeClear = last; at2 = q }
}
check(reached2, `#bot the bot cleared level 1 and the game moved on to level 2 (within ${ATTEMPTS} runs)`)
if (reached2) {
  await sleep(150); await shot('b-level2-banner')
  check(walls(at2.grid) === walls(rows[1]), '#bot level 2 is warren 2')
  check(/warren 2/i.test((await hud()) ?? ''), `#bot HUD reads "${await hud()}"`)
  check(at2.score >= (beforeClear?.score ?? 1e9) && at2.score >= 900, `#bot score carried (${beforeClear?.score} before the last dewdrop -> ${at2.score})`)
  check(at2.lives >= 1 && at2.lives === (beforeClear?.lives ?? -1), `#bot lives carried (${beforeClear?.lives} -> ${at2.lives})`)
  check(at2.tune.ghost > 3.5 && at2.tune.fright < 6.5 && at2.tune.scatter < 6, `#bot level 2 is harder ${JSON.stringify(at2.tune)}`)
  check(at2.motesLeft > 50 && at2.holdT > 0, `#bot a fresh full warren, held for its level beat (${at2.motesLeft} dewdrops, hold ${at2.holdT.toFixed(2)})`)
  await waitFor(clk, async () => (await st())?.holdT === 0, { gameS: 4 })
  await sleep(2500); await shot('c-level2-play')
  // let the bot keep going for a level-3 look (a bonus, not an assert: the bot is a forager, not a player)
  const r3 = await waitFor(clk, async () => { const q = await st(); return q?.level >= 3 || q?.state === 'dead' }, { gameS: 240, pollMs: 250 })
  const q3 = await st()
  if (q3?.level >= 3) {
    shotL3 = true; await sleep(150); await shot('d-level3-banner')
    check(walls(q3.grid) === walls(rows[2]), '#bot (bonus) level 3 is warren 3')
    await waitFor(clk, async () => (await st())?.holdT === 0, { gameS: 4 }); await sleep(2500); await shot('e-level3-play')
  } else console.log(`  (level 3 not reached by the bot: ${JSON.stringify({ level: q3?.level, state: q3?.state, left: q3?.motesLeft })} after ${r3.gameS.toFixed(0)} game s)`)
}
const frames = await p.evaluate(() => (window as any).__ddBot?.frames ?? 0)
console.log(`  bot frames ${frames}; level-3 shot ${shotL3}`)
check(errs.length === 0, `no page errors (${errs.join(' | ')})`)
await br.close()
console.log(`RESULT ${fails ? 'FAIL' : 'PASS'} (${fails} failed)`)
process.exit(fails ? 1 : 0)
