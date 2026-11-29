// BETA M277 (assets, 2026-11-29): THE MANA'MAL DIAL + SIZE TOOL in the owner gallery (/shimmer/dev?mode=spirits). OWNER, desktop (the
// gallery is desktop-first, like M249's check). A second dial (the spirit dial's own GalleryDial) sits under the spirit dial; tapping
// a Mana'mal puts it on the SAME stage: the keeper beside it at true scale (data-gallery-spirit-h = the Mana'mal's drawn height,
// -keeper-h), the M249 slider rescales it live (slot 'manamal:<id>'), the value survives a reload (open:gallery-size.v1), Copy
// values = the row's new `h:` for manamal-models.ts, its clips play, Reset clears; a spirit's saved size is untouched; 0 errors.
//   OWNER_KEY=... npx tsx scripts/m277-manamal-size-check.mts [--url https://ather.games] [--id drifthorn] [--shots dir]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync } from 'fs'
import { MANAMAL_MODELS } from '../src/app/shimmer/open/shared/manamal-models'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), shots = flag('--shots', ''), KEY = process.env.OWNER_KEY, ID = flag('--id', 'drifthorn')
if (shots) mkdirSync(shots, { recursive: true })
if (!KEY) { console.error('no OWNER_KEY'); process.exit(2) }
const H = (MANAMAL_MODELS as Record<string, { h: number }>)[ID].h, OTHER = Object.keys(MANAMAL_MODELS).find(k => k !== ID)!
const SPIRIT_SLOT = 'awakened:vulnarkor', SPIRIT_SCALE = 1.3   // a spirit's saved size that must not move
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms)); let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails++ }
const errs: string[] = [], cerrs: string[] = []
const br = await puppeteer.launch({ protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
try {
const p: Page = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 1440, height: 900 })
p.on('pageerror', e => errs.push(String(e).slice(0, 300)))
p.on('console', m => { if (m.type() === 'error') cerrs.push(m.text().slice(0, 300)) })
await p.evaluateOnNewDocument('window.__name = (f) => f')
await p.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(() => {})
await sleep(1500); errs.length = 0; cerrs.length = 0
await p.evaluateOnNewDocument(() => { const f = window.fetch.bind(window); window.fetch = (u, i) => ((i?.method ?? 'GET').toUpperCase() !== 'GET') ? Promise.resolve(new Response('{}', { status: 200 })) : f(u, i); navigator.sendBeacon = () => true })
await p.goto(`${url}/shimmer/dev?mode=spirits&spirit=55`, { waitUntil: 'load', timeout: 240000 })
await p.evaluate((slot: string, v: number) => { try { localStorage.setItem('open:gallery-size.v1', JSON.stringify({ [slot]: v })) } catch { /* */ } }, SPIRIT_SLOT, SPIRIT_SCALE)
await p.reload({ waitUntil: 'load', timeout: 240000 })
await p.waitForSelector(`[data-manamal-row="${ID}"]`, { timeout: 120000 }).catch(() => {})

const read = () => p.evaluate(() => {
  const e = document.querySelector('[data-gallery-size]') as HTMLElement | null, d = e?.dataset ?? {}
  const sl = document.querySelector('[data-gallery-size-slider]') as HTMLInputElement | null
  let saved = ''; try { saved = localStorage.getItem('open:gallery-size.v1') ?? '' } catch { /* */ }
  const st = document.querySelector('[data-gallery-state]') as HTMLElement | null
  return { slot: d.gallerySize ?? '', scale: Number(d.galleryScale ?? 0), design: Number(d.galleryDesignH ?? 0), sh: Number(d.gallerySpiritH ?? 0), kh: Number(d.galleryKeeperH ?? 0),
    kx: Number(d.galleryKeeperX ?? 0), slider: sl ? Number(sl.value) : -1, saved, line: document.querySelector('[data-gallery-size-line]')?.textContent ?? '',
    title: document.querySelector('[data-gallery-title]')?.textContent ?? '', state: st?.dataset.galleryState ?? '', mstage: st?.dataset.manamalStage ?? '',
    mrows: [...document.querySelectorAll('[data-manamal-dial] [data-manamal-row]')].map(r => (r as HTMLElement).dataset.manamalRow),
    dialsBelow: (() => { const a = document.querySelector('[data-gallery-dial]')?.getBoundingClientRect(), b = document.querySelector('[data-manamal-dial]')?.getBoundingClientRect()
      return !!a && !!b && b.top >= a.bottom - 1 && Math.abs(b.left - a.left) < 2 })() }
})
async function settled(slot: string, min = 0) {
  let s = await read(), last = -1; const t0 = Date.now()
  while (Date.now() - t0 < 60000) {
    s = await read()
    if (s.slot === slot && s.sh > min && s.kh > 0 && Math.abs(s.sh - last) < 0.002) break
    last = s.sh; await sleep(1200)
  }
  return s
}
const setSlider = (v: number) => p.evaluate((v: number) => {
  const el = document.querySelector('[data-gallery-size-slider]') as HTMLInputElement | null; if (!el) return
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(el, String(v)); el.dispatchEvent(new Event('input', { bubbles: true }))
}, v)
const tap = (sel: string) => p.click(sel).catch(e => ok(false, `tap ${sel}: ${e}`))
const probe = () => p.evaluate(() => (window as unknown as { __manamalModel?: { mounted: Record<string, number>; clips: Record<string, string> } }).__manamalModel ?? { mounted: {}, clips: {} })

const s0 = await read()
ok(s0.mrows.includes(ID) && s0.mrows.includes(OTHER), `the Mana'mal dial lists ${s0.mrows.join(', ')}`)
ok(s0.dialsBelow, 'the Mana\'mal dial sits right under the spirit dial')
ok(s0.state === 'model' && s0.slot === SPIRIT_SLOT && Math.abs(s0.scale - SPIRIT_SCALE) < 1e-6, `opens on the spirit (#55, slot ${s0.slot} x${s0.scale})`)

const MSLOT = `manamal:${ID}`
await tap(`[data-manamal-row="${ID}"]`)
const a = await settled(MSLOT)
ok(a.state === 'manamal' && a.mstage === ID && a.title.toLowerCase() === ID, `tap ${ID}: it owns the stage (state ${a.state}, title ${a.title})`)
ok(a.kh >= 1.4 && a.kh <= 2.0, `the keeper beside it at true scale: ${a.kh.toFixed(3)} m, at x ${a.kx}`)
ok(Math.abs(a.sh - H) < 0.12, `${ID} measured ${a.sh.toFixed(3)} m (row h ${H}), keeper ${a.kh.toFixed(3)} m`)
if (shots) await p.screenshot({ path: `${shots}/a-${ID}-x1.png` })

await setSlider(1.5); await sleep(800)
const b = await settled(MSLOT, a.sh * 1.2)
ok(Math.abs(b.scale - 1.5) < 1e-6 && Math.abs(b.design - H * 1.5) < 0.005, `slider x1.50: design h ${a.design} -> ${b.design}`)
ok(Math.abs(b.sh / a.sh - 1.5) < 0.04, `it rescales LIVE: ${a.sh.toFixed(3)} -> ${b.sh.toFixed(3)} m (x${(b.sh / a.sh).toFixed(3)})`)
ok(Math.abs(b.kh - a.kh) < 0.03, `the keeper keeps his height: ${b.kh.toFixed(3)} m`)
ok(b.saved.includes(`"${MSLOT}":1.5`) && b.saved.includes(`"${SPIRIT_SLOT}":${SPIRIT_SCALE}`), `saved beside the spirit's slot: ${b.saved}`)

await p.reload({ waitUntil: 'load', timeout: 240000 }); await p.waitForSelector('[data-gallery-size]', { timeout: 120000 }).catch(() => {})
const c = await settled(MSLOT, a.sh * 1.2)
ok(c.state === 'manamal' && Math.abs(c.scale - 1.5) < 1e-6 && Math.abs(c.slider - 1.5) < 1e-6 && Math.abs(c.sh / a.sh - 1.5) < 0.04, `survives reload (?manamal=${ID}): x${c.scale}, slider ${c.slider}, ${c.sh.toFixed(3)} m`)

await p.click('[data-gallery-size-copy]'); await sleep(500)
const want = `h: ${Math.round(H * 1.5 * 100) / 100},`, d = await read()
ok(d.line.includes(`MANAMAL_MODELS.${ID} (was h: ${H})`) && d.line.includes(want), `Copy values: ${JSON.stringify(d.line)} (want ${want})`)

for (const cl of ['walk', 'sit', 'idle']) {
  await p.click(`[data-manamal-clip="${cl}"]`).catch(() => {}); await sleep(1200)
  const got = (await probe()).clips[`gallery-${ID}`]; ok(got === cl, `clip ${cl} plays (got ${got})`)
}

await tap(`[data-manamal-row="${OTHER}"]`)
const o = await settled(`manamal:${OTHER}`)
ok(o.mstage === OTHER && Math.abs(o.scale - 1) < 1e-6, `${OTHER}: its own slot, x${o.scale} (${o.sh.toFixed(3)} m)`)
await tap(`[data-manamal-row="${ID}"]`)
await p.click('[data-gallery-size-reset]'); await sleep(800)
const e = await settled(MSLOT)
ok(Math.abs(e.scale - 1) < 1e-6 && !e.saved.includes(`"${MSLOT}"`) && e.saved.includes(`"${SPIRIT_SLOT}":${SPIRIT_SCALE}`), `Reset clears the Mana'mal only: '${e.saved}'`)

await tap('[data-gallery-dial] [data-gallery-row="55"]')
const f = await settled(SPIRIT_SLOT)
ok(f.state === 'model' && Math.abs(f.scale - SPIRIT_SCALE) < 1e-6, `back on the spirit: slot ${f.slot} still x${f.scale}`)

ok(errs.length === 0, `page errors: ${errs.length} ${errs.slice(0, 4).join(' | ')}`)
ok(cerrs.length === 0, `console errors: ${cerrs.length} ${cerrs.slice(0, 4).join(' | ')}`)
} finally { await br.close() }
console.log(fails ? `${fails} FAIL` : 'ALL PASS'); process.exit(fails ? 1 : 0)
