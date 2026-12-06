// M467 s1 check (Dewdrop basics) on prod, 1280x800 desktop + 390x844 phone:
//  #ready  the ready card shows best (both modes) + today's Daily leader (matches GET /api/arcade/leaderboard)
//  #pause  Esc pauses (score holds), P resumes, window blur pauses (desk); blur pauses (phone)
//  #hold   after a lost life the warren holds a beat (no second death within 2.5 s of standing still)
//  #daily  a Daily run that scores > 0 submits: our player id is on the board with the shown score
//  #again  Enter on the over screen goes back to the ready card (desk)
// M467 s2 (full control + our own maze), desk keys + phone REAL CDP touch on the deck D-pad:
//  #stop   hold a direction, let go: the Dewbear stands on a tile center and stays put (no auto-run)
//  #late   a turn pressed just PAST a junction (the spawn junction, going left) still turns up there
//  #early  a turn held before a junction is taken at it
// Usage: npx tsx scripts/m467-dewdrop-check.mts [outdir] [baseUrl] [s2 = only the s2 control legs]
import { postLeg, boardLeg, blockedPosts, POST_BLOCKED, testPlayer } from './lib/arcade-post-guard.mts'
import puppeteer from 'puppeteer-core'
import { mkdirSync } from 'fs'
const out = process.argv[2] ?? 'docs/looks/m467-2026-12-06'; mkdirSync(out, { recursive: true })
const url = process.argv[3] ?? 'https://ather.games'
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const check = (ok: boolean, msg: string) => { console.log(`${ok ? 'PASS' : 'FAIL'} ${msg}`); if (!ok) fails++ }

const api = await (await fetch(`${url}/api/arcade/leaderboard?game=dewdrop`, { cache: 'no-store' })).json() as any
console.log('GET board', JSON.stringify(api).slice(0, 200))

const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio'] })
const errs: string[] = []
const text = (p: any, sel: string) => p.evaluate((s: string) => document.querySelector(s)?.textContent?.replace(/\s+/g, ' ').trim() ?? null, sel)
const has = (p: any, sel: string) => p.evaluate((s: string) => !!document.querySelector(s), sel)
const clickText = (p: any, t: string) => p.evaluate((t: string) => { const b = [...document.querySelectorAll('button')].find(x => x.textContent?.toLowerCase().includes(t)); (b as HTMLButtonElement | undefined)?.click(); return !!b }, t)
// HUD score: the [data-score] hook, else the span after the 'dew' label (prod before this slice)
const score = (p: any) => p.evaluate(() => {
  const d = document.querySelector('[data-score]') ?? [...document.querySelectorAll('span')].find(s => s.textContent === 'dew')?.nextElementSibling
  return d ? +(d.textContent || 0) : -1
})
const lives = (p: any) => p.evaluate(() => {
  const d = document.querySelector('[data-lives]') ?? [...document.querySelectorAll('span')].find(s => s.textContent === 'dew')?.parentElement?.lastElementChild
  return d ? d.children.length : -1
})
const isOver = (p: any) => p.evaluate(() => /collared|warren cleared/i.test(document.body.innerText))

// ── M467 s2: full movement control. Real input only (keyboard / CDP touch on the D-pad); positions via __dewdrop.pos()
async function controlLeg(tag: string, phone: boolean) {
  const ctx = await br.createBrowserContext(); const p = await ctx.newPage()
  if (phone) {
    await p.setUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1')
    await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 })
  } else await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', e => errs.push(`${tag} ${String(e).slice(0, 200)}`))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument(testPlayer(tag))
  // captureBeyondViewport off: the default resize re-lays the phone cabinet out and remounts the run mid-attempt
  const shot = (n: string) => p.screenshot({ path: `${out}/${n}.jpg`, type: 'jpeg', quality: 82, captureBeyondViewport: false })
  const cdp = await p.createCDPSession()
  await p.goto(`${url}/dewdrop`, { waitUntil: 'networkidle2', timeout: 120000 }); await sleep(1200)
  const pos = (): Promise<any> => p.evaluate(() => (window as any).__dewdrop?.pos?.() ?? null)
  const probe = !!(await pos())
  check(probe, `${tag} s2: the __dewdrop probe is served`)
  if (!probe) { await ctx.close(); return }
  const tol = await p.evaluate(() => (window as any).__dewdrop.tol as number)
  const KEY: Record<string, string> = { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight' }
  const padXY = async (d: string) => p.evaluate((l: string) => { const el = [...document.querySelectorAll('button')].find(x => (x.getAttribute('aria-label') || x.textContent || '').trim().toLowerCase() === l); if (!el) return null; const r = el.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 } }, d)
  // phone: real multi-touch on the D-pad. A swap puts a 2nd finger on the new way (the old one stays down,
  // the newest press wins); a release lifts every finger.
  let touching: { d: string; x: number; y: number }[] = []
  const hold = async (d: string) => {
    if (!phone) { await p.keyboard.down(KEY[d]); return }
    const xy = await padXY(d); if (!xy) throw new Error(`no d-pad ${d}`)
    touching.push({ d, ...xy })
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: touching.map(t => ({ x: t.x, y: t.y, id: touching.indexOf(t) })) })
  }
  const release = async (d: string) => {
    if (!phone) { await p.keyboard.up(KEY[d]); return }
    if (touching.length) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); touching = [] }
  }
  // press the new way, THEN let go of the old one (a thumb rolling across the pad / a finger moving keys)
  const swap = async (from: string, to: string) => { await hold(to); if (!phone) await release(from) }
  // where the Dewbear was when the press ACTUALLY reached the page (CDP touch on a software-GL box lags;
  // judging 'how far past' from the moment we sent it would flatter or punish the game for the instrument)
  await p.evaluate(() => {
    const rec = (e: Event) => { const w = window as any; w.__ddPress = { t: (e as any).key ?? (e.target as HTMLElement)?.getAttribute?.('aria-label'), pos: w.__dewdrop?.pos?.() } }
    window.addEventListener('keydown', rec, true); window.addEventListener('pointerdown', rec, true)
  })
  const pressPos = (): Promise<any> => p.evaluate(() => (window as any).__ddPress?.pos ?? null)
  const waitPos = (fn: string, ms = 4000) => p.waitForFunction(`(() => { const q = window.__dewdrop.pos(); return q && (${fn}) })()`, { polling: 'raf', timeout: ms }).then(() => true, () => false)
  const lives0 = () => lives(p)

  if (phone) { await p.touchscreen.tap(...(Object.values((await p.evaluate(() => { const b = [...document.querySelectorAll('button')].find(x => /start/i.test(x.textContent || '')); const r = b!.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 } }))) as [number, number])) }
  else await p.keyboard.press('Enter')
  await sleep(300)
  const sp = await pos()
  check(sp?.state === 'playing' && sp.x === 7 && sp.y === 15, `${tag} s2: run started, Dewbear at the spawn junction (7,15) (${JSON.stringify(sp)})`)
  await shot(`${tag}-s2-a-start`)

  let lateOk = false, lateMsg = 'not run', earlyOk = false, earlyMsg = 'not run', stopOk = false, stopMsg = 'not run'
  let lateBad = false, earlyBad = false
  let lag = 0 // tiles the bear travels between sending a press and the page seeing it (measured, phone CDP touch lags)
  // each attempt starts on the spawn junction (7,15) and stays near it (the Moglins reach the spoke in ~3 s):
  //  stop: step right, let go -> stands on (8|9,15) and stays;  then roll LEFT back through (7,15) and press UP
  //  either just PAST the junction (#late, snap back + turn) or just BEFORE it (#early, turn there), then come back down
  for (let attempt = 1; attempt <= 8 && !(lateOk && earlyOk && stopOk); attempt++) {
    await waitPos('q.hold === 0 && q.dir === null', 5000)
    const q1 = await pos()
    if (!q1 || q1.x !== 7 || q1.y !== 15) { console.log(`  (attempt ${attempt}: bear not at the spawn junction ${JSON.stringify(q1)}, wait for a catch to reset it)`); const lv = await lives0(); const t0 = Date.now(); while (Date.now() - t0 < 30000 && (await lives0()) === lv) await sleep(200); continue }
    const L = await lives0()
    await hold('right'); await waitPos('q.x >= 8.3', 2000); await release('right')
    await waitPos('q.dir === null', 1500)
    const s1 = await pos(); await sleep(800); const s2 = await pos()
    if (!stopOk && (await lives0()) === L && s1 && s2) {
      stopOk = s1.dir === null && s1.x === Math.round(s1.x) && s1.x > 7 && s1.x === s2.x && s1.y === s2.y && s1.y === 15
      stopMsg = `let go at x>=8.3: ${JSON.stringify(s1)} -> 0.8 s later ${JSON.stringify(s2)}`
      await shot(`${tag}-s2-b-stopped`)
    }
    const kind = !lateOk ? 'late' : 'early'
    const fire = kind === 'late' ? (phone ? 6.85 + lag : 6.8) : (phone ? 7.25 + lag : 7.3)
    await hold('left')
    const reached = await waitPos(`q.x <= ${fire.toFixed(3)} && q.y === 15`, 3000)
    const sent = await pos()
    await swap('left', 'up')
    await sleep(220)
    const after = await pos()
    const at = await pressPos()
    if (sent && at && at.y === 15) lag = Math.max(0, Math.min(0.5, sent.x - at.x))
    const turned = !!(reached && after && after.x === 7 && after.y < 15 && after.dir === 'up')
    // a catch mid-sample (the hold resets the bear to spawn) is not a sample; the DOM lives pip lags, so read the sim's hold too
    const same = (await lives0()) === L && sent?.hold === 0 && after?.hold === 0 && after?.state === 'playing'
    if (at && at.y === 15 && same) {
      const d = +(at.x - 7).toFixed(3) // > 0 = before the junction (early), < 0 = past it (late)
      const msg = `press reached the page ${Math.abs(d)} tile (${+(Math.abs(d) * 26).toFixed(1)} canvas px) ${d < 0 ? 'PAST' : 'before'} the junction, tol ${tol}: after ${JSON.stringify(after)}`
      // an in-window sample that did NOT turn is a hard fail (a later lucky one cannot cover it)
      console.log(`  (attempt ${attempt} ${kind} sample: turned=${turned} reached=${reached} sent=${JSON.stringify(sent)} ${msg})`)
      if (d < 0 && -d <= tol && !lateOk) { lateOk = turned; if (!lateBad) lateMsg = msg; if (!turned) lateBad = true }
      else if (d > 0 && d <= 0.6 && !earlyOk) { earlyOk = turned; if (!earlyBad) earlyMsg = msg; if (!turned) earlyBad = true }
      else console.log(`  (attempt ${attempt} ${kind}: ${msg}: outside the window, retry; lag now ${lag.toFixed(2)})`)
    }
    // back down onto the spawn junction for the next attempt
    await release('up'); await release('left')
    await waitPos('q.dir === null', 1500)
    const q2 = await pos()
    if (q2 && q2.x === 7 && q2.y < 15) { await hold('down'); await waitPos('q.y === 15 && q.dir === null', 2500); await release('down') }
    else if (q2 && q2.y === 15 && q2.x !== 7) { const d = q2.x < 7 ? 'right' : 'left'; await hold(d); await waitPos('Math.abs(q.x - 7) < 0.6', 3000); await release(d); await waitPos('q.dir === null', 1500) }
    console.log(`  (attempt ${attempt}: late ${lateOk} / stop ${stopOk} / early ${earlyOk}; lives ${L} -> ${await lives0()})`)
  }
  check(stopOk, `${tag} #stop: let go -> stands still (${stopMsg})`)
  check(lateOk && !lateBad, `${tag} #late: a turn pressed just past a junction still turns (${lateMsg})`)
  check(earlyOk && !earlyBad, `${tag} #early: a turn held before a junction is taken at it (${earlyMsg})`)
  await shot(`${tag}-s2-c-after`)
  await ctx.close()
}

async function leg(tag: string, phone: boolean) {
  const ctx = await br.createBrowserContext(); const p = await ctx.newPage()
  if (phone) {
    await p.setUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1')
    await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 })
  } else await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', e => errs.push(`${tag} ${String(e).slice(0, 200)}`))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument(testPlayer(tag)) // a recognisable test row, never 'wanderer'
  const nb0 = blockedPosts().length // refused POSTs before this leg (desk + phone share one list)
  const shot = (n: string) => p.screenshot({ path: `${out}/${n}.jpg`, type: 'jpeg', quality: 82 })
  const tap = async (label: string) => {
    const b = await p.evaluate((l: string) => { const el = [...document.querySelectorAll('button')].find(x => (x.getAttribute('aria-label') || x.textContent || '').toLowerCase().includes(l)); if (!el) return null; const r = el.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 } }, label)
    if (b) await p.touchscreen.tap(b.x, b.y)
    return !!b
  }
  await p.goto(`${url}/dewdrop`, { waitUntil: 'networkidle2', timeout: 120000 }); await sleep(1200)
  await shot(`${tag}-a-ready-endless`)
  check(await clickText(p, 'daily #'), `${tag}: daily mode picked`); await sleep(1500)

  // #ready: best + today's Daily leader
  const bestT = await text(p, '[data-ready-best]')
  check(!!bestT && /^best \d+$/.test(bestT), `${tag} #ready: ready card shows best ("${bestT}")`)
  const lead = await text(p, '[data-ready-leader]')
  if (api.top?.length) {
    const t0 = api.top[0]
    check(!!lead && lead.includes(t0.name) && lead.includes(String(t0.score)) && lead.includes(`#${api.number}`), `${tag} #ready: leader line ${t0.name} ${t0.score} ("${lead}")`)
  } else check(lead === null, `${tag} #ready: empty board -> no leader line (got "${lead}")`)
  await shot(`${tag}-b-ready-daily`)

  // start + roam left along the spawn row (eats dew), then let the Moglins come
  if (phone) { await tap('start'); await sleep(300); await tap('left') }
  else { await p.keyboard.press('Enter'); await sleep(300); await p.keyboard.down('ArrowLeft') }
  await sleep(1400)
  const s0 = await score(p)
  check(s0 > 0, `${tag}: the Dewbear ate dew (${s0})`)
  await shot(`${tag}-c-play`)

  // #pause
  if (!phone) {
    await p.keyboard.up('ArrowLeft')
    await p.keyboard.press('Escape'); await sleep(300)
    check(await has(p, '[data-pause]'), `${tag} #pause: Esc shows the pause card`)
    const a = await score(p), la = await lives(p); await sleep(3000); const b = await score(p), lb = await lives(p)
    check(a === b && la === lb, `${tag} #pause: the warren holds while paused (score ${a}->${b}, lives ${la}->${lb})`)
    await shot(`${tag}-d-paused`)
    await p.keyboard.press('p'); await sleep(300)
    check(!(await has(p, '[data-pause]')), `${tag} #pause: P resumes`)
  }
  await p.evaluate(() => window.dispatchEvent(new Event('blur'))); await sleep(300)
  check(await has(p, '[data-pause]'), `${tag} #pause: window blur pauses`)
  if (phone) await shot(`${tag}-d-paused`)
  if (phone) await tap('resume'); else await p.keyboard.press('Escape')
  await sleep(300)
  check(!(await has(p, '[data-pause]')), `${tag} #pause: resume after blur`)

  // #hold: stand still; after the first lost life, the second must not come inside 2.5 s
  const l0 = await lives(p)
  let tLost = 0, tLost2 = 0
  const t0 = Date.now()
  while (Date.now() - t0 < 90000 && !(await isOver(p))) {
    const l = await lives(p)
    if (!tLost && l < l0) tLost = Date.now()
    if (tLost && !tLost2 && l < l0 - 1) tLost2 = Date.now()
    await sleep(100)
  }
  if (tLost && !tLost2) tLost2 = Date.now()
  check(!!tLost && tLost2 - tLost >= 2500, `${tag} #hold: second life lasts >= 2.5 s standing still (${tLost2 - tLost} ms)`)
  check(await isOver(p), `${tag}: run ends (collared)`)
  await sleep(2500)
  const shown = await p.evaluate(() => +(document.querySelector('.gx-value')?.textContent || -1))
  await shot(`${tag}-e-over`)

  // #daily: submitted on the over card
  if (shown > 0 && POST_BLOCKED) {
    // default: the POST was refused in-page; judge the body the game tried to send (n/r when right, no row written)
    const body = blockedPosts().slice(nb0).filter(x => x?.game === 'dewdrop').at(-1)
    postLeg(check, !!body && body.score === shown, `${tag} #daily: the run POSTs its shown score (${shown}) -> ${JSON.stringify(body ?? null)}`)
    await boardLeg(check, `${tag} #daily: board has our run (${shown})`, async () => false)
  } else if (shown > 0) {
    const me = await p.evaluate(() => { try { return JSON.parse(localStorage.getItem('arcade.player') || '{}').id } catch { return null } })
    const b2 = await (await fetch(`${url}/api/arcade/leaderboard?game=dewdrop`, { cache: 'no-store' })).json() as any
    const mine = (b2.top || []).find((e: any) => e.id === me)
    check(!!mine && mine.score === shown, `${tag} #daily: board has our run (${shown}) -> ${JSON.stringify(mine ?? null)}`)
  } else check(false, `${tag} #daily: run scored 0, nothing to submit`)

  // #again
  if (!phone) {
    await p.evaluate(() => (document.activeElement as HTMLElement | null)?.blur?.())
    await p.keyboard.press('Enter'); await sleep(800)
    check(await has(p, '[data-ready-best]') && !(await isOver(p)), `${tag} #again: Enter on the over card -> ready card`)
    await shot(`${tag}-f-again`)
  }
  await ctx.close()
}

try {
  await controlLeg('desk', false)
  await controlLeg('phone', true)
  if (!process.env.M467_ONLY_S2 && process.argv[4] !== 's2') { await leg('desk', false); await leg('phone', true) }
} finally { await br.close() }
check(errs.length === 0, `no page errors (${errs.join(' | ')})`)
console.log(fails ? `\n${fails} FAIL` : '\nALL PASS')
process.exit(fails ? 1 : 0)
