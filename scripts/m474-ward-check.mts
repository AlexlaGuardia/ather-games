// M474 s1 check (Ward basics) on prod, 1280x800 desktop + 390x844 phone:
//  #ready  the ready card shows best (both modes) + today's Daily leader (matches GET /api/arcade/leaderboard)
//  #mouse  after START a click / tap on the sky blooms (an Ather charge is spent)
//  #pause  Esc pauses (the field holds: score, spires, Ather), P resumes, window blur pauses
//  #daily  a Daily run that scores > 0 submits (name jin-check-*): our id is on the board with the shown score
//  #again  Enter on the over card defends again (a fresh live run that pauses too) (desk)
//  s2 #hudbest  in daily mode the HUD 'best' is the daily best the over card shows (not the endless best) (desk)
//  s2 #modes    the over card has the endless / daily chips: a chip goes back to the ready card in that mode
//               (HUD best follows); Esc on the over card goes back to the ready card too (desk)
// Also prints the audit readings (screen size, idle run length). Usage: npx tsx scripts/m474-ward-check.mts [outdir] [baseUrl]
import { postLeg, boardLeg, blockedPosts, POST_BLOCKED, testPlayer } from './lib/arcade-post-guard.mts'
import puppeteer from 'puppeteer-core'
import { mkdirSync } from 'fs'
const out = process.argv[2] ?? 'docs/looks/m474-2026-12-06'; mkdirSync(out, { recursive: true })
const url = process.argv[3] ?? 'https://ather.games'
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const check = (ok: boolean, msg: string) => { console.log(`${ok ? 'PASS' : 'FAIL'} ${msg}`); if (!ok) fails++ }

const api = await (await fetch(`${url}/api/arcade/leaderboard?game=ward`, { cache: 'no-store' })).json() as any
console.log('GET board', JSON.stringify(api).slice(0, 200))

const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio'] })
const errs: string[] = []
const text = (p: any, sel: string) => p.evaluate((s: string) => document.querySelector(s)?.textContent?.replace(/\s+/g, ' ').trim() ?? null, sel)
const has = (p: any, sel: string) => p.evaluate((s: string) => !!document.querySelector(s), sel)
const clickText = (p: any, t: string) => p.evaluate((t: string) => { const b = [...document.querySelectorAll('button')].find(x => x.textContent?.toLowerCase().includes(t)); (b as HTMLButtonElement | undefined)?.click(); return !!b }, t)
// HUD readings: [data-*] hooks, else the prod-before DOM (first .gx-value = score, the bar width = Ather)
const field = (p: any) => p.evaluate(() => {
  const sc = document.querySelector('[data-score]') ?? document.querySelector('.gx-value')
  const bar = document.querySelector('[data-ammo]') as HTMLElement | null
    ?? [...document.querySelectorAll('span')].find(s => s.textContent === 'ather')?.nextElementSibling?.firstElementChild as HTMLElement | null
  const spires = [...document.querySelectorAll('span')].filter(s => s.textContent === '▲' && !/14/.test(s.getAttribute('style') || '') && (s as HTMLElement).style.textShadow !== 'none').length
  return { score: sc ? +(sc.textContent || '').replace(/,/g, '') : -1, ammo: bar ? bar.style.width : '?', spires }
})
const isOver = (p: any) => p.evaluate(() => /the line breaks/i.test(document.body.innerText))
const hudBest = (p: any) => p.evaluate(() => {
  const el = document.querySelector('[data-hud-best]') ?? [...document.querySelectorAll('.gx-label')].find(e => e.textContent === 'best')?.nextElementSibling
  return el ? +(el.textContent || '').replace(/,/g, '') : -1
})
const overBest = (p: any) => p.evaluate(() => { const m = document.body.innerText.match(/reached wave \d+ · best ([\d,]+)/); return m ? +m[1].replace(/,/g, '') : -1 })
const waitOver = async (p: any, cap = 120000) => { const t0 = Date.now(); while (Date.now() - t0 < cap && !(await isOver(p))) await sleep(250); return isOver(p) }
const isReady = (p: any) => p.evaluate(() => [...document.querySelectorAll('button')].some(b => /START/.test(b.textContent || '')))

async function leg(tag: string, phone: boolean) {
  const ctx = await br.createBrowserContext(); const p = await ctx.newPage()
  if (phone) {
    await p.setUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1')
    await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 })
  } else await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', e => errs.push(`${tag} ${String(e).slice(0, 200)}`))
  await p.evaluateOnNewDocument(`window.__name = (f) => f; try { localStorage.setItem('arcade.player', JSON.stringify({ id: 'jinchk${tag}' + Date.now().toString(36), name: 'jin-check-${tag}' })) } catch {}`)
  const nb0 = blockedPosts().length // refused POSTs before this leg (desk + phone share one list)
  const shot = (n: string) => p.screenshot({ path: `${out}/${n}.jpg`, type: 'jpeg', quality: 82 })
  const sky = async () => {
    const r = await p.evaluate(() => { const c = document.querySelector('canvas')!.getBoundingClientRect(); return { x: c.x, y: c.y, w: c.width, h: c.height } })
    return { x: r.x + r.w * 0.5, y: r.y + r.h * 0.35, r }
  }
  const tapSky = async () => { const s = await sky(); if (phone) await p.touchscreen.tap(s.x, s.y); else await p.mouse.click(s.x, s.y) }
  const tap = async (label: string) => {
    const b = await p.evaluate((l: string) => { const el = [...document.querySelectorAll('button')].find(x => (x.textContent || '').toLowerCase().includes(l)); if (!el) return null; const r = el.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 } }, label)
    if (b) { if (phone) await p.touchscreen.tap(b.x, b.y); else await p.mouse.click(b.x, b.y) }
    return !!b
  }
  await p.goto(`${url}/ward`, { waitUntil: 'networkidle2', timeout: 120000 }); await sleep(1500)
  const { r } = await sky()
  console.log(`INFO ${tag}: screen ${Math.round(r.w)}x${Math.round(r.h)} CSS px at (${Math.round(r.x)},${Math.round(r.y)}) = ${(100 * r.w * r.h / (phone ? 390 * 844 : 1280 * 800)).toFixed(1)}% of the viewport`)
  await shot(`${tag}-a-ready-endless`)
  check(await clickText(p, 'daily #'), `${tag}: daily mode picked`); await sleep(1500)

  // #ready
  const bestT = await text(p, '[data-ready-best]')
  check(!!bestT && /^best [\d,]+$/.test(bestT), `${tag} #ready: ready card shows best ("${bestT}")`)
  const lead = await text(p, '[data-ready-leader]')
  if (api.top?.length) {
    const t0 = api.top[0]
    check(!!lead && lead.includes(t0.name) && lead.replace(/,/g, '').includes(String(t0.score)) && lead.includes(`#${api.number}`), `${tag} #ready: leader line ${t0.name} ${t0.score} ("${lead}")`)
  } else check(lead === null, `${tag} #ready: empty board -> no leader line (got "${lead}")`)
  await shot(`${tag}-b-ready-daily`)

  // start, then #mouse: one click / tap on the sky spends a charge
  if (phone) await tap('start'); else await p.keyboard.press('Enter')
  await sleep(600)
  const f0 = await field(p)
  await tapSky(); await sleep(120)
  const f1 = await field(p)
  check(f0.ammo !== '?' && f1.ammo !== f0.ammo, `${tag} #mouse: a ${phone ? 'tap' : 'click'} on the sky blooms (Ather ${f0.ammo} -> ${f1.ammo})`)
  await sleep(200); await shot(`${tag}-c-play`)

  // #pause
  if (!phone) {
    await tapSky(); await sleep(80) // spend a charge so a running field visibly refills it
    await p.keyboard.press('Escape'); await sleep(300)
    check(await has(p, '[data-pause]'), `${tag} #pause: Esc shows the pause card`)
    await sleep(500)
    const a = await field(p); await sleep(3000); const b = await field(p)
    check(JSON.stringify(a) === JSON.stringify(b), `${tag} #pause: the field holds while paused (${JSON.stringify(a)} -> ${JSON.stringify(b)})`)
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

  // let the void land (no more input): an idle run
  const t0 = Date.now()
  while (Date.now() - t0 < 120000 && !(await isOver(p))) await sleep(250)
  console.log(`INFO ${tag}: idle run fell in ${((Date.now() - t0) / 1000).toFixed(1)} s`)
  check(await isOver(p), `${tag}: run ends (the line breaks)`)
  await sleep(2500)
  const shown = await p.evaluate(() => +(([...document.querySelectorAll('.gx-value')].find(e => /text-3xl/.test(e.className))?.textContent || '-1').replace(/,/g, '')))
  await shot(`${tag}-e-over`)

  // #daily
  if (shown > 0 && POST_BLOCKED) {
    // default: the POST was refused in-page; judge the body the game tried to send (n/r when right, no row written)
    const body = blockedPosts().slice(nb0).filter(x => x?.game === 'ward').at(-1)
    postLeg(check, !!body && body.score === shown, `${tag} #daily: the run POSTs its shown score (${shown}) -> ${JSON.stringify(body ?? null)}`)
    await boardLeg(check, `${tag} #daily: board has our run (${shown})`, async () => false)
  } else if (shown > 0) {
    const me = await p.evaluate(() => { try { return JSON.parse(localStorage.getItem('arcade.player') || '{}').id } catch { return null } })
    const b2 = await (await fetch(`${url}/api/arcade/leaderboard?game=ward`, { cache: 'no-store' })).json() as any
    const mine = (b2.top || []).find((e: any) => e.id === me)
    check(!!mine && mine.score === shown && /^jin-check/.test(mine.name), `${tag} #daily: board has our run (${shown}) -> ${JSON.stringify(mine ?? null)}`)
  } else check(false, `${tag} #daily: run scored ${shown}, nothing to submit`)

  // s2 #hudbest
  if (!phone) {
    const hb = await hudBest(p), ob = await overBest(p)
    check(ob > 0 && hb === ob, `${tag} s2 #hudbest: daily HUD best ${hb} = the over card's daily best ${ob}`)
  }

  // #again
  if (!phone) {
    await p.evaluate(() => (document.activeElement as HTMLElement | null)?.blur?.())
    await p.keyboard.press('Enter'); await sleep(800)
    const live = !(await isOver(p)) && !(await isReady(p))
    check(live, `${tag} #again: Enter on the over card -> a fresh live run`)
    await shot(`${tag}-f-again`)
    // die again quickly is too slow (~35 s): blur-pause, then check Esc does not leak into a stale state
    await p.evaluate(() => window.dispatchEvent(new Event('blur'))); await sleep(300)
    check(await has(p, '[data-pause]'), `${tag} #again: the new run pauses too`)

    // s2 #modes: resume, let it fall, then the over card's 'endless' chip -> the ready card in endless
    await p.keyboard.press('Escape'); await sleep(300)
    check(await waitOver(p), `${tag} s2 #modes: the second run falls`)
    await sleep(1500)
    const chips = await p.evaluate(() => [...document.querySelectorAll('button')].filter(b => /^(endless|daily #\d+)$/.test((b.textContent || '').trim())).map(b => (b.textContent || '').trim()))
    check(chips.length === 2, `${tag} s2 #modes: the over card shows the mode chips (${JSON.stringify(chips)})`)
    await shot(`${tag}-g-over-modes`)
    const dailyHud = await hudBest(p)
    await p.evaluate(() => { const b = [...document.querySelectorAll('button')].find(x => (x.textContent || '').trim() === 'endless'); (b as HTMLButtonElement | undefined)?.click() }); await sleep(800)
    const rb = await text(p, '[data-ready-best]')
    const endHi = await p.evaluate(() => +(localStorage.getItem('ward.hiscore') ?? '0') || 0)
    const hb2 = await hudBest(p)
    check(await isReady(p) && !(await isOver(p)), `${tag} s2 #modes: 'endless' on the over card -> the ready card`)
    check(rb === `best ${endHi.toLocaleString()}` && hb2 === endHi && hb2 !== dailyHud, `${tag} s2 #modes: endless picked: ready "${rb}", HUD best ${hb2} (daily was ${dailyHud}, endless hi ${endHi})`)
    await shot(`${tag}-h-back-to-modes`)
    // Esc on the over card: start this endless run, let it fall, Esc -> ready
    await p.keyboard.press('Enter'); await sleep(600)
    check(await waitOver(p), `${tag} s2 #modes: the endless run falls`)
    await sleep(800)
    await p.evaluate(() => (document.activeElement as HTMLElement | null)?.blur?.())
    await p.keyboard.press('Escape'); await sleep(600)
    check(await isReady(p) && !(await isOver(p)), `${tag} s2 #modes: Esc on the over card -> the ready card`)
  }
  await ctx.close()
}

try {
  await leg('desk', false)
  await leg('phone', true)
} finally { await br.close() }
check(errs.length === 0, `no page errors (${errs.join(' | ')})`)
console.log(fails ? `\n${fails} FAIL` : '\nALL PASS')
process.exit(fails ? 1 : 0)
