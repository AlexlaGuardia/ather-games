// BETA M538 (m510-walk4 #7 / N12): the HUD clock chip read "▯ 18:20 · dusk": its phase mark was a text glyph (🌇) the
// font stack did not carry. Every phase mark must now be font-independent: an <svg data-phase-icon=phase>, and the chip's
// text must hold no symbol/emoji codepoint (>= U+2000) a font could miss. For each phase (pinned through window.__music.hour)
// it also runs a canvas tofu probe on any symbol text left: the glyph drawn in the chip's own font vs a codepoint no font has.
// Desktop 1280x800, the Ather garden (never the Wilds), no owner key. Shoots the dusk chip.
//   npx tsx scripts/m538-clock-glyph-check.mts [--url https://ather.games] [--out docs/looks/m538-s1-2026-12-11]
import puppeteer from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), out = flag('--out', 'docs/looks/m538-s1-2026-12-11')
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms)); let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails++ }
const HOURS: [string, number][] = [['dusk', 18.33], ['dawn', 6.5], ['day', 13], ['night', 1]]

const br = await puppeteer.launch({ executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', protocolTimeout: 300000,
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--window-size=1280,800'] })
try {
  const p = await br.newPage()
  await p.setViewport({ width: 1280, height: 800 })
  await p.evaluateOnNewDocument('window.__name = (f) => f')   // tsx names inner arrows with __name
  await p.evaluateOnNewDocument(() => localStorage.setItem('ather:shimmer:birthRune', 'star'))   // skip the birth ritual (hud-check.mts)
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=18.33`, { waitUntil: 'load', timeout: 180000 })
  await p.waitForSelector('[data-hud="clock"]', { timeout: 180000 })
  await sleep(2500)
  for (const [want, h] of HOURS) {
    await p.evaluate((hr: number) => (window as any).__music?.hour(hr), h)
    await sleep(1600)   // the chip re-reads the clock every 1 s
    const r = await p.evaluate(() => {
      const el = document.querySelector('[data-hud="clock"]') as HTMLElement | null
      if (!el) return null
      const text = el.textContent ?? ''
      const svg = el.querySelector('svg[data-phase-icon]')
      const syms = [...text].filter(ch => ch.codePointAt(0)! >= 0x2000)
      // canvas probe: a symbol drawn in the chip's font that paints the same pixels as U+10FFFD (covered by nothing) is a tofu box
      const font = getComputedStyle(el).font
      const draw = (s: string) => { const c = document.createElement('canvas'); c.width = 40; c.height = 40; const x = c.getContext('2d')!
        x.font = font.replace(/\d+(\.\d+)?px/, '24px'); x.textBaseline = 'top'; x.fillText(s, 4, 4); return c.toDataURL() }
      const nd = draw('\u{10FFFD}')
      const tofu = syms.filter(s => draw(s) === nd)
      return { text, icon: svg?.getAttribute('data-phase-icon') ?? null, syms, tofu }
    })
    ok(!!r, `${want}: the clock chip is on screen`)
    if (!r) continue
    ok(r.text.includes(want), `${want}: the chip reads the phase (${JSON.stringify(r.text)})`)
    ok(r.icon === want, `${want}: the phase mark is an <svg data-phase-icon="${want}"> (got ${r.icon})`)
    ok(r.syms.length === 0, `${want}: no symbol codepoint left as text (${r.syms.map(s => 'U+' + s.codePointAt(0)!.toString(16).toUpperCase()).join(' ') || 'none'})`)
    ok(r.tofu.length === 0, `${want}: canvas probe finds no missing-glyph box (${r.tofu.length})`)
    if (want === 'dusk') {
      const el = await p.$('[data-hud="clock"]')
      const bb = await el!.boundingBox()
      if (bb) await p.screenshot({ path: `${out}/dusk-chip.png`, clip: { x: bb.x - 24, y: bb.y - 14, width: bb.width + 48, height: bb.height + 28 } })
      await p.screenshot({ path: `${out}/dusk-1280.jpg`, type: 'jpeg', quality: 80 })
    }
  }
} finally { await br.close() }
console.log(fails ? `${fails} FAIL` : 'ALL PASS')
process.exit(fails ? 1 : 0)
