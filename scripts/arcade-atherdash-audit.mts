// ARCADE atherdash s1 audit: play /atherdash on prod at 1280x800 (Daily, bot to a target then let it crash = a real
// end-to-end daily submit, then read the GET board) + an Endless bot run for the curve + an idle run, then 390 portrait
// (iPhone UA) for the phone deck. The bot knows the seeded course from the pure sim (lib/atherdash.ts) and steers by
// synthetic keydown on window, keyed off the HUD score. Usage: npx tsx scripts/arcade-atherdash-audit.mts <outdir> [dailyStop]
// Daily POSTs are BLOCKED by default (scripts/lib/arcade-post-guard.mts): the board leg is judged on the refused body
// (n/r when right). --allow-post sends it (a real 'jin-audit' row on that server's atherdash board).
import { postLeg, blockedPosts, POST_BLOCKED } from './lib/arcade-post-guard.mts'
import puppeteer from 'puppeteer-core'
import { mkdirSync } from 'fs'
import { makeWorld, start, tick, speedAt, GATE_HIT_Z, type World } from '../src/app/atherdash/lib/atherdash.ts'
import { dailySeed, dailyKey } from '../src/lib/arcade/daily.ts'
const out = process.argv[2] ?? '/tmp/atherdash-audit'; mkdirSync(out, { recursive: true })
const DAILY_STOP = +(process.argv[3] ?? 30)
const url = 'https://ather.games'
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const check = (ok: boolean, msg: string) => { console.log(`${ok ? 'PASS' : 'FAIL'} ${msg}`); if (!ok) fails++ }

// the course from the sim, perfect play: [{t:'g'|'p', lane, d}] in resolve order (lane = the gate that resolved)
function course2(seed: number, n: number) {
  const w: World = makeWorld(seed); start(w)
  const ev: { t: 'g' | 'p'; lane: number; d: number }[] = []
  while (ev.length < n) {
    const pend = w.gates.filter(g => !g.resolved).sort((a, b) => a.z - b.z)[0]
    if (pend) { w.lane = pend.lane; w.x = pend.lane }
    const p = w.pits.filter(p => !p.resolved).sort((a, b) => a.z - b.z)[0]
    w.air = p && p.z < GATE_HIT_Z + 0.15 ? 1 : 0
    const before = new Set(w.gates.filter(g => g.resolved))
    const e = tick(w, 1 / 240)
    if (e.crash || e.fell) throw new Error('sim bot crashed')
    if (e.pass) { const g = w.gates.find(g => g.resolved && !before.has(g)); ev.push({ t: 'g', lane: g!.lane, d: w.dist }) }
    if (e.jumpClear) ev.push({ t: 'p', lane: -1, d: w.dist })
  }
  return ev
}
const SPEED = [0, 0.6, 0.86, 70] // base, max, ramp dist (mirrors speedAt for the page bot)
console.log('speedAt(0)', speedAt(0), 'speedAt(70)', speedAt(70))

const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio'] })
const errs: string[] = []
const fpsProbe = (p: any) => p.evaluate(() => new Promise<{ fps: number; worst: number }>(res => { let n = 0, last = performance.now(), worst = 0; const s = last; const f = () => { const t = performance.now(); worst = Math.max(worst, t - last); last = t; n++; if (t - s < 2000) requestAnimationFrame(f); else res({ fps: Math.round(n / ((t - s) / 1000)), worst: Math.round(worst) }) }; requestAnimationFrame(f) }))
const clickText = (p: any, t: string) => p.evaluate((t: string) => { const b = [...document.querySelectorAll('button')].find(x => x.textContent?.toLowerCase().includes(t)); (b as HTMLButtonElement | undefined)?.click(); return !!b }, t)
const hud = (p: any) => p.evaluate(() => { const d = document.querySelector('div.pointer-events-none.absolute.top-5'); return d ? +(d.textContent || 0) : -1 })
const overText = (p: any) => p.evaluate(() => /takes you/i.test(document.body.innerText) ? document.body.innerText.match(/(the (?:wall|gap) takes you)[\s\S]{0,400}/i)?.[0].replace(/\s+/g, ' ').slice(0, 300) : null)

// in-page bot: steer to the next gate lane after every score tick, hop pits on a time estimate; stop at `stop`
async function arm(p: any, ev: any[], stop: number) {
  await p.evaluate((ev: any[], stop: number, S: number[]) => {
    const key = (k: string) => window.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }))
    const speedAt = (d: number) => S[1] + (S[2] - S[1]) * Math.min(1, Math.max(0, d / S[3]))
    const st = { lane: 1, seen: -1, tRes: performance.now(), dRes: 0, jumped: -1, log: [] as string[] }
    ;(window as any).__bot = st
    const loop = () => {
      const d = document.querySelector('div.pointer-events-none.absolute.top-5')
      if (!d) { if (st.seen >= 0) return; requestAnimationFrame(loop); return }
      const s = +(d.textContent || 0)
      const now = performance.now()
      if (s !== st.seen) {
        if (st.seen >= 0 || s > 0) { st.tRes = now; st.dRes = s > 0 ? ev[s - 1].d : 0 }
        st.seen = s
        if (s < stop) {
          const nx = ev.slice(s).find((e: any) => e.t === 'g')
          while (nx && st.lane < nx.lane) { key('ArrowRight'); st.lane++ }
          while (nx && st.lane > nx.lane) { key('ArrowLeft'); st.lane-- }
        }
      }
      const e = ev[s]
      if (s < stop && e && e.t === 'p' && st.jumped !== s) {
        const tHit = st.tRes + ((e.d - st.dRes) / speedAt(st.dRes)) * 1000
        if (now >= tHit - 330) { key('ArrowUp'); st.jumped = s; st.log.push(`jump@${s} early=${Math.round(tHit - now)}ms`) }
      }
      requestAnimationFrame(loop)
    }
    requestAnimationFrame(loop)
  }, ev, stop, SPEED)
}

// ── desktop 1280x800 ────────────────────────────────────────────────────────────
{
  const ctx = await br.createBrowserContext(); const p = await ctx.newPage(); await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', e => errs.push('desk ' + String(e).slice(0, 200)))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument(() => { try { localStorage.setItem('arcade.player', JSON.stringify({ id: 'jinaudit1206', name: 'jin-audit' })) } catch {} })
  const shot = (n: string) => p.screenshot({ path: `${out}/${n}.jpg`, type: 'jpeg', quality: 82 })
  await p.goto(`${url}/arcade/all`, { waitUntil: 'networkidle2', timeout: 120000 }); await sleep(1200)
  console.log('arcade links', JSON.stringify(await p.evaluate(() => [...document.querySelectorAll('a')].filter(x => x.getAttribute('href')?.includes('atherdash')).map(x => ({ href: x.getAttribute('href'), text: x.textContent?.replace(/\s+/g, ' ').slice(0, 80) })))))
  await shot('a-arcade-catalog')
  const t0 = Date.now(); await p.goto(`${url}/atherdash`, { waitUntil: 'networkidle2', timeout: 120000 }); console.log('load ms', Date.now() - t0)
  await sleep(1200); await shot('b-ready-desktop')
  console.log('layout', JSON.stringify(await p.evaluate(() => { const c = document.querySelector('canvas')!.getBoundingClientRect(); return { canvas: [Math.round(c.x), Math.round(c.y), Math.round(c.width), Math.round(c.height)], scrollH: document.documentElement.scrollHeight, nodes: document.querySelectorAll('*').length } })))
  // Daily: pick it, Enter to start, bot to DAILY_STOP, then it lets the course kill it
  check(await clickText(p, 'daily #'), 'daily mode button found'); await sleep(500); await shot('c-ready-daily')
  const ev = course2(dailySeed(), 400)
  console.log('daily course', dailyKey(), 'first 12', ev.slice(0, 12).map(e => e.t === 'g' ? e.lane : 'P').join(' '))
  await p.keyboard.press('Enter'); await sleep(150)
  check((await hud(p)) === 0, 'Enter launched the daily run (HUD at 0)')
  await arm(p, ev, DAILY_STOP)
  let fps: unknown[] = []
  for (let i = 0; i < 200 && !(await overText(p)); i++) { await sleep(500); if (i === 8) { await shot('d-playing-desktop'); fps.push(await fpsProbe(p)) } if (i === 30) fps.push(await fpsProbe(p)) }
  await sleep(1500)
  const dOver = await overText(p); console.log('daily over:', dOver); await shot('e-over-daily')
  console.log('bot log', JSON.stringify(await p.evaluate(() => (window as any).__bot?.log?.slice(0, 10))))
  const dScore = +((dOver || '').match(/takes you (\d+)/i)?.[1] ?? -1)
  check(dScore >= DAILY_STOP, `daily run reached the stop (score ${dScore})`)
  await sleep(1500)
  const lbPanel = await p.evaluate(() => [...document.querySelectorAll('div')].find(d => d.textContent?.startsWith('daily board'))?.textContent?.replace(/\s+/g, ' ').slice(0, 240))
  console.log('panel', lbPanel)
  const api = await (await fetch(`${url}/api/arcade/leaderboard?game=atherdash`)).json() as any
  console.log('GET board', JSON.stringify(api).slice(0, 300))
  if (POST_BLOCKED) {
    const body = blockedPosts().filter(x => x?.game === 'atherdash').at(-1)
    postLeg(check, !!body && body.score === dScore, `the daily run POSTs ${dScore} (refused body ${JSON.stringify(body ?? null)})`)
  } else {
    const row = api.top?.find((r: any) => r.name === 'jin-audit')
    check(!!row && row.score === dScore, `GET board has the jin-audit row at ${dScore} (got ${row?.score})`)
  }
  console.log('fps', JSON.stringify(fps))
  // restart path: click "dash again", is it the ready screen? Keyboard restart?
  await p.keyboard.press('Enter'); await sleep(400)
  console.log('Enter on over screen restarts?', !(await overText(p)))
  check(await clickText(p, 'dash again'), 'dash again'); await sleep(600)
  console.log('after dash again: mode still daily?', await p.evaluate(() => /same course for everyone/.test(document.body.innerText)))
  // Endless bot run for the curve (random seed: can't know it -> idle run instead to time the first death)
  check(await clickText(p, 'endless'), 'endless'); await sleep(300)
  const ti = Date.now(); await p.keyboard.press('Enter')
  for (let i = 0; i < 60 && !(await overText(p)); i++) await sleep(250)
  console.log('idle endless: dies after ms', Date.now() - ti, await overText(p)); await shot('f-over-idle-endless')
  // visibility/pause probe: is there any pause? press Escape / P mid-run
  await clickText(p, 'dash again'); await sleep(400); await p.keyboard.press('Enter'); await sleep(300)
  await p.keyboard.press('Escape'); await p.keyboard.press('p'); await sleep(1200)
  const a = await hud(p); await sleep(2500); const b = await overText(p)
  console.log('Esc/P during run: still running?', a, b ? 'died (no pause)' : 'hud ' + (await hud(p)))
  console.log('perf', JSON.stringify(await p.evaluate(() => ({ heap: (performance as any).memory?.usedJSHeapSize, res: performance.getEntriesByType('resource').length, transferKB: Math.round(performance.getEntriesByType('resource').reduce((a, r: any) => a + (r.transferSize || 0), 0) / 1024) }))))
  await ctx.close()
}

// ── phone 390x844 portrait (iPhone UA) ──────────────────────────────────────────
{
  const ctx = await br.createBrowserContext(); const p = await ctx.newPage()
  await p.setUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1')
  await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 })
  p.on('pageerror', e => errs.push('phone ' + String(e).slice(0, 200)))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  const shot = (n: string) => p.screenshot({ path: `${out}/${n}.jpg`, type: 'jpeg', quality: 78 })
  const r = await p.goto(`${url}/atherdash`, { waitUntil: 'networkidle2', timeout: 120000 }); await sleep(1200)
  console.log('phone url', p.url(), 'status', r?.status(), 'desktop-only card?', await p.evaluate(() => /not compatible|desktop/i.test(document.body.innerText.slice(0, 400))))
  await shot('g-ready-phone')
  console.log('phone layout', JSON.stringify(await p.evaluate(() => { const c = document.querySelector('canvas')!.getBoundingClientRect(); const btns = [...document.querySelectorAll('button')].map(b => ({ t: (b.getAttribute('aria-label') || b.textContent || '').trim().slice(0, 14), y: Math.round(b.getBoundingClientRect().y), h: Math.round(b.getBoundingClientRect().height) })); return { canvas: [Math.round(c.x), Math.round(c.y), Math.round(c.width), Math.round(c.height)], scrollH: document.documentElement.scrollHeight, btns } })))
  // tap START, then tap the deck's Right + Hop
  const tapBtn = async (label: string) => { const b = await p.evaluate((l: string) => { const el = [...document.querySelectorAll('button')].find(x => (x.getAttribute('aria-label') || x.textContent || '').toLowerCase().includes(l)); if (!el) return null; const r = el.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 } }, label); if (b) await p.touchscreen.tap(b.x, b.y); return !!b }
  console.log('tap start', await tapBtn('start')); await sleep(300)
  console.log('phone playing hud', await hud(p))
  console.log('tap right', await tapBtn('right')); await sleep(200); console.log('tap hop', await tapBtn('hop'))
  await sleep(1200); await shot('h-playing-phone')
  for (let i = 0; i < 40 && !(await overText(p)); i++) await sleep(250)
  await shot('i-over-phone'); console.log('phone over', await overText(p))
  // swipe on the canvas: does it move the lane? (no swipe handler in page.tsx)
  await ctx.close()
}
console.log('errors', errs.length, JSON.stringify(errs.slice(0, 5)))
console.log(fails ? `RESULT FAIL ${fails}` : 'RESULT PASS')
await br.close()
process.exit(fails ? 1 : 0)
