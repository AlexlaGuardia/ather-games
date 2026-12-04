// ── BETA M410: lark 11-30e + 11-30f SIGNED, wired (play lane, 12-04) ──
// Legs (--leg radio | stall | builder | all; default radio,stall = non-owner):
//   RADIO (fresh keeper, 1280x800, ?radio=1, in the courser): T to Duskfall -> the HUD host is Dez Harlow with a line; every Ember Bowl
//     B5/B6 voice file (radio.ts voiceKey over the signed lines) is served as audio, and the old Fernhollow takes are gone (404).
//   STALL (fresh keeper at the Ember Bowl venue, ?hour=9): E at the act on stage -> the talk offers 'Buy a Sorbz' (11-30f 2a); buy one
//     Sorbz -> the act's C3 first-buy line is said on the HUD word for word (11-30d C3, wired per 11-30f 2b).
//   BUILDER (owner, prod DRAFT ONLY: no POST leaves the page): Nyx Place kit card for the Travelers Station shows the signed 3b line;
//     a station in Rune Hold is taken, one 400 m out is refused (G1: Rune Hold only); undo; store hash unchanged. Plus the GAME read:
//     the published Nyx layer holds no station outside Rune Hold.
//   npx tsx scripts/m410-lines-check.mts [--url https://ather.games] [--out dir] [--leg radio,stall,builder]
import puppeteer from 'puppeteer-core'
import { readFileSync, mkdirSync, existsSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { STUDIOS, voiceKey } from '../src/app/shimmer/open/radio/radio'
import { fill } from '../src/app/shimmer/open/radio/radio-lines'
import { ARTISTS, STAGE_SPOT, setAt } from '../src/app/shimmer/open/continent/concerts'
import { FIRST_BUY, sorbzItem } from '../src/app/shimmer/open/shared/sorbz'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', 'docs/looks/m410-2026-12-04'), legs = flag('--leg', 'radio,stall').split(',')
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const poll = async (f: () => Promise<boolean>, ms = 60000) => { for (let t = 0; t < ms; t += 500) { if (await f().catch(() => false)) return true; await sleep(500) } return false }
type W = any
const errs: string[] = []
const br = await puppeteer.launch({ protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser',
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio', '--autoplay-policy=no-user-gesture-required'] })
const fresh = async (q: string, tag: string, init?: () => void) => {
  const p = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', e => errs.push(`${tag}: ${String(e).slice(0, 200)}`)); await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument(() => localStorage.setItem('ather:shimmer:birthRune', 'star'))
  if (init) await p.evaluateOnNewDocument(init)
  await p.goto(`${url}/shimmer/open/continent?${q}`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!(window as W).__drive?.state, { timeout: 240000, polling: 1000 }); await sleep(3000)
  return p
}
const shot = async (p: W, n: string) => { try { await p.screenshot({ path: `${out}/${n}.png` }) } catch { /* slow frame */ } }

async function radioLeg() {
  const p = await fresh('hour=13&radio=1', 'radio')
  await p.keyboard.press('ControlLeft'); await sleep(1000)
  const meta = JSON.parse(readFileSync('public/open/continent.json', 'utf8')) as { network: { edges: { kind: string; pts: number[][] }[] } }
  const e = meta.network.edges.filter(x => x.kind === 'paved').sort((a, b) => b.pts.length - a.pts.length)[0], i = Math.floor(e.pts.length / 2)
  await p.evaluate(() => (window as W).__drive.input({ throttle: 0, steer: 0, handbrake: true }))
  await p.evaluate((a: number[]) => (window as W).__drive.tp(a[0], a[1], Math.atan2(a[2] - a[0], a[3] - a[1]), 0), [e.pts[i][0], e.pts[i][1], e.pts[i + 1][0], e.pts[i + 1][1]])
  await p.waitForFunction(() => !!document.querySelector('[data-radio-line]'), { timeout: 30000 }).catch(() => {})
  await p.keyboard.press('KeyT')
  await p.waitForFunction(() => document.querySelector('[data-radio-name]')?.textContent === 'Duskfall' && !!document.querySelector('[data-radio-line]'), { timeout: 30000 }).catch(() => {})
  const h = await p.evaluate(() => ({ name: document.querySelector('[data-radio-name]')?.textContent, host: document.querySelector('[data-radio]')?.firstElementChild?.firstElementChild?.textContent, line: document.querySelector('[data-radio-line]')?.textContent }))
  ok(h.name === 'Duskfall' && h.host === 'Dez Harlow' && !!h.line, `HUD on Duskfall: host ${h.host}, line "${h.line}"`)
  const dl = STUDIOS[1].lines
  ok(!h.line || [dl.b1, dl.b8, ...dl.b4.map(b => b.text)].includes(h.line) || /Ember Bowl|, by |That was /.test(h.line), `the line is one of Dez's signed lines`)
  await shot(p, 'a-radio-duskfall-dez')
  // every Ember Bowl line's take is served; the Fernhollow takes are gone
  const keys: { key: string; text: string; old: boolean }[] = []
  const OLD: Record<string, [string, string]> = {
    lastdark: ['${act} plays the stage at Fernhollow, come ${when}. Bring something warm.', '${act} is on at Fernhollow right now. If you are close, go.'],
    duskfall: ['${act} has the stage at Fernhollow, come ${when}. Get there early for a seat.', '${act} just took the stage at Fernhollow. Go on, I will keep your stool.'],
    'deep-night': ['${act}, live at Fernhollow, come ${when}. Stand close. You will feel it.', 'It has started. ${act}, live at Fernhollow. Go.'],
  }
  for (const st of STUDIOS) for (const a of ARTISTS.filter(x => st.acts.includes(x.id))) {
    keys.push({ key: voiceKey(st, fill(st.lines.b6, { act: a.name })), text: fill(st.lines.b6, { act: a.name }), old: false })
    keys.push({ key: voiceKey(st, fill(st.lines.b5, { act: a.name, when: 'Highsun' })), text: fill(st.lines.b5, { act: a.name, when: 'Highsun' }), old: false })
    keys.push({ key: voiceKey(st, fill(OLD[st.id][1], { act: a.name })), text: fill(OLD[st.id][1], { act: a.name }), old: true })
  }
  for (const k of keys) {
    const r = await p.evaluate((u: string) => fetch(u, { cache: 'no-store' }).then(x => `${x.status} ${x.headers.get('content-type')}`), `/open/radio/${k.key}.mp3`)
    ok(k.old ? r.startsWith('404') : r.startsWith('200') && r.includes('audio'), `${k.old ? 'old take gone' : 'take served'}: "${k.text}" (${r})`)
  }
  await p.browserContext().close()
}

async function stallLeg() {
  const HOUR = 9, s = setAt(HOUR), act = s.artist
  ok(s.live, `the ${HOUR}:00 set is live (${act.name})`)
  const p = await fresh(`hour=${HOUR}`, 'stall', () => {
    localStorage.setItem('ather:trade:trial-ledger', JSON.stringify({ marks: 5000, scale: 2, deeds: 0, active: null, owned: { core: 0, trim: 0, rune: 0 } }))
  })
  await p.mouse.click(640, 400).catch(() => {}); await sleep(500)
  const C = (f: string) => p.evaluate((k: string) => { const c = (window as W).__concert; return c ? c[k]() : null }, f) as Promise<W>
  await p.evaluate((x: number, z: number) => (window as W).__drive.tp(x + 30, z + 40, 0, 0), STAGE_SPOT.x, STAGE_SPOT.z); await sleep(5000)
  await p.evaluate((x: number, z: number) => (window as W).__drive.footTp(x, z, 0, -0.02), STAGE_SPOT.x, STAGE_SPOT.z + 10); await sleep(1500)
  await poll(async () => (await C('near')) === true, 30000)
  await p.evaluate((x: number, z: number) => (window as W).__drive.footTp(x, z, 0, 0.12), STAGE_SPOT.x, STAGE_SPOT.z + 3.4); await sleep(2000)
  ok(await poll(async () => (await C('reach')) === act.id, 30000), `in reach of ${act.name}`)
  await p.keyboard.press('KeyE')
  ok(await poll(() => p.evaluate(() => [...document.querySelectorAll('button')].some(e => (e.textContent ?? '').includes('Buy a Sorbz'))), 15000), `the talk offers 'Buy a Sorbz' (11-30f 2a)`)
  await shot(p, 'b-talk-buy-a-sorbz')
  console.log('  talk buttons:', JSON.stringify(await p.evaluate(() => [...document.querySelectorAll('button')].map(e => (e.textContent ?? '').trim()).filter(t => t.length < 40).slice(0, 12))))
  await p.evaluate(() => [...document.querySelectorAll('button')].find(e => (e.textContent ?? '').includes('Buy a Sorbz'))?.click())
  ok(await poll(async () => !!(await p.$('[data-shop="sorbz"]')), 15000), 'the stall opens')
  const click = (sel: string) => p.evaluate((q: string) => { const e = document.querySelector<HTMLElement>(q); e?.click(); return !!e }, sel)
  await click('[data-sorbz-item="wind-me-down"]'); await sleep(600); await click(`[data-cart-add="${sorbzItem('wind-me-down')}"] button`); await sleep(600); await click('[data-checkout] button, button[data-checkout]')   // M381: Add to the cart, then check out
  const want = `${act.name}: ${FIRST_BUY[act.id]}`
  console.log('  after buy:', JSON.stringify(await p.evaluate(() => ({ ledger: JSON.parse(localStorage.getItem('ather:trade:trial-ledger') ?? 'null')?.marks, cart: document.querySelector('[data-cart]')?.getAttribute('data-cart'), buy: [...document.querySelectorAll('[data-buy]')].map(e => e.getAttribute('data-buy')), co: !!document.querySelector('[data-checkout]'), panel: (document.querySelector('[data-shop="sorbz"]') as HTMLElement | null)?.innerText.slice(-200) }))))
  const said = await poll(() => p.evaluate((w: string) => document.body.innerText.includes(w), want), 10000)
  ok(said, `C3 said on the buy: "${want}" (HUD chat: ${JSON.stringify(await p.evaluate(() => [...document.querySelectorAll('[data-say]')].map(e => `${e.getAttribute('data-say')}: ${e.textContent}`)))})`)
  await shot(p, 'c-stall-c3-first-buy')
  await p.browserContext().close()
}

async function builderLeg() {
  const cont = JSON.parse(readFileSync('public/open/continent.json', 'utf8')) as { places: { id: string; x: number; z: number }[] }
  const rh = cont.places.find(q => q.id === 'rune-hold')!
  // the published layer: no station outside Rune Hold (the game reads only one inside it)
  const pub = await (await fetch(`${url}/shimmer/open/nyx-edits`, { cache: 'no-store' })).json() as W
  const st = [...(pub.props ?? []), ...(pub.zones ?? []).flatMap((z: W) => z.props ?? [])].filter((q: W) => q.k === 'filler:station' || q.role === 'station')
  ok(st.every((q: W) => Math.hypot(q.x - rh.x, q.z - rh.z) <= 150), `published Nyx layer: ${st.length} station piece(s), none outside Rune Hold`)
  const KEY = process.env.OWNER_KEY || (existsSync('.env') ? /OWNER_KEY=(.+)/.exec(readFileSync('.env', 'utf8'))?.[1]?.trim() : undefined)
  if (!KEY) { ok(false, 'no OWNER_KEY'); return }
  const ctx = await br.createBrowserContext(), o = await ctx.newPage()
  await o.setViewport({ width: 1280, height: 800 }); await o.evaluateOnNewDocument('window.__name = (f) => f')
  o.on('pageerror', e => errs.push('builder: ' + String(e).slice(0, 200)))
  const posts: string[] = []
  await o.setRequestInterception(true)
  o.on('request', r => { if (r.method() === 'POST' && r.url().includes('save-builder')) { posts.push(r.url()); r.respond({ status: 503, contentType: 'application/json', body: '{"error":"m410 check: blocked"}' }) } else r.continue() })
  await o.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'domcontentloaded', timeout: 120000 })
  const hash = (v: unknown) => createHash('sha1').update(JSON.stringify(v ?? null)).digest('hex').slice(0, 12)
  const store = () => o.evaluate(async () => { for (let i = 0; i < 6; i++) { const r = await fetch('/shimmer/save-builder?map=nyx', { cache: 'no-store' }); if (r.ok) { const j = await r.json(); return { draft: j.draft, live: j.live, v: j.index.live, n: j.index.versions.length } } await new Promise(z => setTimeout(z, 3000)) } return null }) as Promise<W>
  const s0 = await store(); ok(!!s0, 'owner: the Nyx builder store answers'); if (!s0) return
  const h0 = JSON.stringify({ d: hash(s0.draft), l: hash(s0.live), v: s0.v, n: s0.n })
  await o.goto(`${url}/shimmer/dev?mode=builder&map=nyx`, { waitUntil: 'load', timeout: 240000 })
  await o.waitForFunction('window.__terrain?.map === "nyx" && window.__terrain?.ready === true', { timeout: 240000, polling: 500 })
  if (!(await o.$('[data-testid="fly-frame"]'))) await o.click('[data-testid="view-fly"]').catch(() => {})
  await o.waitForFunction('typeof window.__builderFly?.scene === "function" && window.__builderFly.scene().tiles > 0', { timeout: 180000, polling: 500 })
  await sleep(2500)
  await o.evaluate(() => (document.activeElement as HTMLElement | null)?.blur()); await o.keyboard.press('KeyP'); await sleep(1500)
  await o.keyboard.press('KeyE'); await sleep(1500)   // the kit (the catalog cards)
  const desc = await o.evaluate(() => document.querySelector('[data-testid="place-desc-filler:station"]')?.textContent ?? null)
  ok(desc === 'Rune Hold\'s way out. Ships leave from here.', `the Travelers Station card: "${desc}" (11-30f 3b)`)
  const card = await o.$('[data-testid="place-item-filler:station"]')
  if (card) { await card.scrollIntoView().catch(() => {}); await sleep(300) }
  await shot(o, 'd-builder-station-card')
  await o.keyboard.press('KeyE'); await sleep(800)
  const props = () => o.evaluate(() => (window as W).__terrain.props()) as Promise<W[]>
  const before = await props(), had = before.some(q => q.role === 'station')
  const put = async (x: number, z: number) => { await o.evaluate(() => (window as W).__terrain.place.choose('filler:station')); await sleep(800); await o.evaluate((a: number, b: number) => (window as W).__terrain.place.put(a, b), x, z); await sleep(1500) }
  await put(rh.x + 400, rh.z)
  ok((await props()).length === before.length, 'a station 400 m outside Rune Hold: refused (G1)')
  await put(rh.x + 20, rh.z + 20)
  const a1 = await props(), added = a1.filter(q => !before.some(b => b.id === q.id))
  ok(had ? added.length === 0 : added.length === 1 && added[0].role === 'station', `a station in Rune Hold: ${had ? 'one already, refused' : 'taken, role station'}`)
  await shot(o, 'e-builder-station-rune-hold')
  if (added.length) { await o.evaluate(() => (window as W).__terrain.undo()); await sleep(1500) }
  ok((await props()).length === before.length, 'undo: the draft as it was')
  await sleep(1000)
  const s1 = await store()
  ok(!!s1 && JSON.stringify({ d: hash(s1.draft), l: hash(s1.live), v: s1.v, n: s1.n }) === h0, `the Nyx store untouched; ${posts.length} POST(s) blocked`)
  await ctx.close()
}

try {
  if (legs.includes('radio')) await radioLeg()
  if (legs.includes('stall')) await stallLeg()
  if (legs.includes('builder')) await builderLeg()
} catch (e) { ok(false, `threw: ${String(e).slice(0, 300)}`) }
ok(errs.length === 0, `0 page errors (${errs.slice(0, 3).join(' | ')})`)
await br.close()
console.log(fails ? `M410 FAIL ${fails} failed` : 'M410 PASS 0 failed')
process.exit(fails ? 1 : 0)
