// M478 ARCADE FEEDBACK PACK, prod check (1280x800 with the cabinet's REAL desktop media block, as m476 does, + 390 phone).
//  dewdrop   a lost life shows a beat during the 1.6 s hold: canvas hold probe + catch-red pixels at the caught spot,
//            a lives pip that drops (animated) and is gone after the hold; reduced motion = static marker, no animation
//  atherdash phone: swipe L/R on the play area = lane, swipe up = hop; the deck still works; desktop mouse drag does nothing
//  rekindle  the unlit wire (most common non-background canvas colour) is >= 3:1 on the board; lit stays >= 1.75x brighter
// Never POSTs a daily row: endless / network only, and every POST to /api/arcade/* is aborted.
// Usage: npx tsx scripts/m478-feedback-check.mts [baseUrl] [outDir]
import puppeteer from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
const base = process.argv[2] ?? 'https://ather.games'
const out = process.argv[3] ?? 'docs/looks/m478-2026-12-06'
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const br = await puppeteer.launch({ executablePath: '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio'] })
let fails = 0
const check = (ok: boolean, msg: string) => { if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'} ${msg}`) }
const errs: string[] = []
const posts: string[] = []
// copied from m476-crisp-check: the cabinet's desktop media block, applied unconditionally (headless answers hover:none)
const DESKTOP_CSS = `document.addEventListener('DOMContentLoaded', () => { for (const s of document.querySelectorAll('style')) { const t = s.textContent || ''; const i = t.indexOf('@media (hover: hover) and (pointer: fine)'); if (i < 0) continue; const a = t.indexOf('{', i); let d = 0, j = a; for (; j < t.length; j++) { if (t[j] === '{') d++; else if (t[j] === '}') { d--; if (d === 0) break } } const st = document.createElement('style'); st.setAttribute('data-m473-desktop', ''); st.textContent = t.slice(a + 1, j); document.head.appendChild(st); break } })`
const PHONE_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1'

async function open(id: string, phone: boolean, tag: string, rm = false) {
  const ctx = await br.createBrowserContext(); const p = await ctx.newPage()
  if (phone) { await p.setUserAgent(PHONE_UA); await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }) }
  else { await p.setViewport({ width: 1280, height: 800 }); await p.evaluateOnNewDocument(DESKTOP_CSS) }
  if (rm) await p.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }])
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.setRequestInterception(true)
  p.on('request', (r: any) => { if (r.method() === 'POST' && r.url().includes('/api/arcade/')) { posts.push(`${tag} ${r.url()}`); r.abort() } else r.continue() })
  p.on('pageerror', e => errs.push(`${tag} ${String(e).slice(0, 200)}`))
  await p.goto(`${base}/${id}`, { waitUntil: 'networkidle2', timeout: 120000 }); await sleep(1500)
  return { p, ctx, shot: (n: string) => p.screenshot({ path: `${out}/${n}.jpg`, type: 'jpeg', quality: 82 }) }
}
const tapBtn = async (p: any, label: string) => {
  const b = await p.evaluate((l: string) => { const el = [...document.querySelectorAll('button')].find(x => (x.getAttribute('aria-label') || x.textContent || '').toLowerCase().includes(l)); if (!el) return null; const r = el.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 } }, label)
  if (b) await p.touchscreen.tap(b.x, b.y)
  return !!b
}

// ── 1. DEWDROP ───────────────────────────────────────────────────────────────
async function dewdrop(tag: string, phone: boolean, rm: boolean) {
  const { p, ctx, shot } = await open('dewdrop', phone, `dew-${tag}`, rm)
  if (phone) await tapBtn(p, 'start'); else await p.keyboard.press('Enter')
  // stand still at spawn: the Moglins come; poll for the first lost life
  const lives = () => p.evaluate(() => document.querySelector('[data-lives]')?.querySelectorAll('span:not([data-life-lost])').length ?? -1)
  const l0 = await lives()
  let got: any = null
  const t0 = Date.now()
  while (Date.now() - t0 < 60000) {
    if ((await lives()) < l0) {
      got = await p.evaluate(() => {
        const c = document.querySelector('canvas') as HTMLCanvasElement
        const pip = document.querySelector('[data-life-lost]') as HTMLElement | null
        // catch-red (#ff5d6e) pixels anywhere on the screen: no Moglin, dew or wall is that colour
        const g = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data
        let red = 0
        for (let i = 0; i < g.length; i += 4) if (g[i] > 200 && g[i + 1] > 60 && g[i + 1] < 130 && g[i + 2] > 80 && g[i + 2] < 150) red++
        return { hold: c.dataset.hold ?? null, pip: !!pip, anim: pip ? getComputedStyle(pip).animationName : null, red }
      })
      break
    }
    await sleep(40)
  }
  await sleep(250); await shot(`dewdrop-${tag}-a-life-lost`)
  check(!!got, `dewdrop ${tag}: a life was lost standing still (lives ${l0} -> ${await lives()})`)
  if (got) {
    check(got.hold === (rm ? 'static' : 'motion'), `dewdrop ${tag}: the canvas is in the life-lost beat during the hold (hold=${got.hold})`)
    check(got.red > 20, `dewdrop ${tag}: the caught spot is marked on the canvas (${got.red} catch-red px)`)
    check(got.pip, `dewdrop ${tag}: a lost lives pip shows during the hold`)
    check(rm ? got.anim === 'none' : !!got.anim && got.anim !== 'none', `dewdrop ${tag}: the pip ${rm ? 'is static (reduced motion)' : 'drops (animated)'} (animation ${got.anim})`)
  }
  await sleep(2000)
  const after = await p.evaluate(() => ({ pip: !!document.querySelector('[data-life-lost]'), hold: (document.querySelector('canvas') as HTMLCanvasElement).dataset.hold ?? null }))
  check(!after.pip && after.hold === '0', `dewdrop ${tag}: after the hold the beat is gone (pip ${after.pip}, hold=${after.hold})`)
  await ctx.close()
}

// ── 2. ATHERDASH ─────────────────────────────────────────────────────────────
async function atherdash(tag: string, phone: boolean) {
  const { p, ctx, shot } = await open('atherdash', phone, `dash-${tag}`)
  const st = () => p.evaluate(() => { const c = document.querySelector('canvas') as HTMLCanvasElement; return { lane: c.dataset.lane ?? null, air: c.dataset.air ?? null } })
  const box = await p.evaluate(() => { const r = document.querySelector('canvas')!.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height * 0.7 } })
  if (phone) {
    await tapBtn(p, 'start'); await sleep(250)
    // the deck first (the first gate can end the run inside ~1.5 s if we sit in a wall lane)
    const e = await st()
    await tapBtn(p, 'left'); await sleep(120)
    const f = await st()
    check(e.lane !== null && f.lane !== null && +f.lane === Math.max(0, +e.lane - 1), `atherdash ${tag}: the deck still steers (LEFT ${e.lane} -> ${f.lane})`)
    await tapBtn(p, 'right'); await sleep(120)
    const swipe = async (dx: number, dy: number) => {
      await p.touchscreen.touchStart(box.x, box.y)
      for (let i = 1; i <= 5; i++) { await p.touchscreen.touchMove(box.x + (dx * i) / 5, box.y + (dy * i) / 5); await sleep(16) }
      await p.touchscreen.touchEnd()
    }
    const a = await st()
    await swipe(-70, 4); await sleep(120)
    const b = await st()
    check(a.lane !== null && b.lane !== null && +b.lane === Math.max(0, +a.lane - 1), `atherdash ${tag}: swipe left = one lane left (${a.lane} -> ${b.lane})`)
    await swipe(70, -4); await sleep(120)
    const c = await st()
    check(c.lane !== null && b.lane !== null && +c.lane === +b.lane + 1, `atherdash ${tag}: swipe right = one lane right (${b.lane} -> ${c.lane})`)
    await swipe(0, -70); await sleep(60)
    const d = await st()
    check(d.air === '1', `atherdash ${tag}: swipe up = hop (air=${d.air})`)
    await shot(`atherdash-${tag}-a-swiped`)
  } else {
    await p.keyboard.press('Enter'); await sleep(300)
    const a = await st()
    await p.mouse.move(box.x, box.y); await p.mouse.down()
    for (let i = 1; i <= 5; i++) { await p.mouse.move(box.x - 14 * i, box.y); await sleep(16) }
    await p.mouse.up(); await sleep(120)
    const b = await st()
    check(a.lane !== null && a.lane === b.lane, `atherdash ${tag}: a desktop mouse drag does not steer (${a.lane} -> ${b.lane})`)
    await p.keyboard.press('ArrowLeft'); await sleep(120)
    const c = await st()
    check(b.lane !== null && c.lane !== null && +c.lane === Math.max(0, +b.lane - 1), `atherdash ${tag}: keys still steer (← ${b.lane} -> ${c.lane})`)
    await shot(`atherdash-${tag}-a-keys`)
  }
  await ctx.close()
}

// ── 3. REKINDLE ──────────────────────────────────────────────────────────────
async function rekindle(tag: string, phone: boolean) {
  const { p, ctx, shot } = await open('rekindle', phone, `rek-${tag}`)
  const picked = await p.evaluate(() => { const b = [...document.querySelectorAll('button')].find(x => /^endless$/i.test((x.textContent || '').trim())); (b as HTMLButtonElement | undefined)?.click(); return !!b })
  await sleep(300)
  if (phone) await tapBtn(p, 'start'); else await p.keyboard.press('Enter')
  await sleep(1500)
  const m = await p.evaluate(() => {
    const c = [...document.querySelectorAll('canvas')].sort((a, b) => b.width * b.height - a.width * a.height)[0] as HTMLCanvasElement | undefined
    if (!c) return null
    const g = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data
    const lum = (r: number, gg: number, b: number) => { const f = (x: number) => { x /= 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4 }; return 0.2126 * f(r) + 0.7152 * f(gg) + 0.0722 * f(b) }
    const bg = [g[0], g[1], g[2]]
    const Lbg = lum(bg[0], bg[1], bg[2])
    const hist = new Map<string, number>()
    let Lmax = 0
    for (let i = 0; i < g.length; i += 4) {
      const L = lum(g[i], g[i + 1], g[i + 2])
      if (L > Lmax) Lmax = L
      if ((Math.max(L, Lbg) + 0.05) / (Math.min(L, Lbg) + 0.05) < 1.25 || L > 0.25) continue // background / lit glow
      const k = `${g[i]},${g[i + 1]},${g[i + 2]}`
      hist.set(k, (hist.get(k) ?? 0) + 1)
    }
    const top = [...hist.entries()].sort((a, b) => b[1] - a[1])[0]
    if (!top) return null
    const [r, gg, b] = top[0].split(',').map(Number)
    const Ld = lum(r, gg, b)
    return { bg: bg.join(','), dim: top[0], n: top[1], cr: (Ld + 0.05) / (Lbg + 0.05), lit: (Lmax + 0.05) / (Ld + 0.05) }
  })
  await shot(`rekindle-${tag}-a-board`)
  check(picked && !!m, `rekindle ${tag}: an endless board is on the canvas`)
  if (m) {
    check(m.cr >= 3, `rekindle ${tag}: unlit wire rgb(${m.dim}) on bg rgb(${m.bg}) = ${m.cr.toFixed(2)}:1 (>= 3)`)
    check(m.lit >= 1.75, `rekindle ${tag}: lit stays clearly brighter than unlit (${m.lit.toFixed(2)}x >= 1.75)`)
  }
  await ctx.close()
}

try {
  await dewdrop('1280', false, false)
  await dewdrop('1280-rm', false, true)
  await dewdrop('390', true, false)
  await atherdash('1280', false)
  await atherdash('390', true)
  await rekindle('1280', false)
  await rekindle('390', true)
} finally { await br.close() }
check(posts.length === 0, `no arcade POSTs attempted (${posts.join(' | ')})`)
check(errs.length === 0, `no page errors (${errs.join(' | ')})`)
console.log(fails ? `\nRESULT FAIL ${fails}` : '\nRESULT ALL PASS')
process.exit(fails ? 1 : 0)
