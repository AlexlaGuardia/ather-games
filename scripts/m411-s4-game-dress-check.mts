// M411 s4: A KEEPER IN THE GAME DRESSES THE CHORD'S LANDING STAGE. Until s4 only the landing lobby sent a lobby_dress, so a mate
// playing in the Ather stood on your landing stage by name only (no body, no trio). Now the game's chord socket (OpenSocial) sends
// the keeper's dress too: packed look + the trio this page already tells its peers. Non-owner: runs on the EliteDesk.
// One guest page G in the Ather with a chord code, a custom look and one bloomed owl following; a raw socket R in the same chord
// (zone landing: the landing lobby's seat, the server-side roster the stage draws from).
//   A R hears G's member with dress.k = G's packed look and dress.t = [owl] (and G's `look` stays its browser id)
//   B G stops the owl following -> R hears dress.t = [] (the stage drops her spirit live)
//   C G closes -> R's roster no longer holds G (the stage's place goes back to open)
//   D 0 page errors on G
// Before s4 (prod 7e...): A fails (dress null). Usage: npx tsx scripts/m411-s4-game-dress-check.mts [--url https://ather.games]
import puppeteer from 'puppeteer-core'
import { dismissStartCard } from './lib/start-card.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games')
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: unknown, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails++ }
const errs: string[] = []
const CODE = 'MD' + Math.random().toString(36).slice(2, 7).toUpperCase().replace(/[^A-Z2-9]/g, 'X')
const IDG = 'p_m411g' + Math.random().toString(36).slice(2, 7)
const PACK_KEYS = ['frame', 'torso', 'skin', 'hairStyle', 'hair', 'eyes', 'brows', 'mouth', 'ears', 'topColor', 'accent', 'scarf', 'face', 'head', 'scarfStyle', 'belt']
const PG = '1126120417600043'
const LOOK = { v: 1, ...Object.fromEntries(PACK_KEYS.map((k, i) => [k, parseInt(PG[i], 36)])) }
const at = Date.now() - 20 * 86400000
const POTS = { v0: { seed: 'mana_seed_owl', at, v: 2, tends: [], bloomed: true } }

// R: a raw member of the chord, standing where the landing lobby would
type Member = { id: string; look: string; dress: { k: string; t: { sp: string }[] } | null }
let roster: Member[] = []
const ws = new WebSocket(`${url.replace(/^http/, 'ws')}/shimmer-ws/lobby?code=${CODE}&user_id=u_m411s4_raw&name=raw&zone=landing&look=b_m411s4raw`)
ws.onmessage = ev => { try { const m = JSON.parse(String(ev.data)); if (m.type === 'lobby_state') roster = m.members } catch { /* */ } }
await new Promise<void>((res, rej) => { ws.onopen = () => res(); ws.onerror = () => rej(new Error('raw socket failed')); setTimeout(() => rej(new Error('raw socket timeout')), 20000) })
const g = () => roster.find(m => m.look === IDG)
const poll = async (f: () => boolean, ms: number) => { const t = Date.now(); while (Date.now() - t < ms) { if (f()) return true; await sleep(500) } return false }

const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--use-gl=angle', '--use-angle=swiftshader'] })
try {
  const p = await (await br.createBrowserContext()).newPage()
  await p.setViewport({ width: 1280, height: 800, deviceScaleFactor: 0.4 })
  p.on('pageerror', e => errs.push(String(e).slice(0, 180)))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument((c: string, id: string, s: { pots: Record<string, { seed: string }>; look: unknown }) => {
    if (location.protocol !== 'https:') return
    { const f = window.fetch.bind(window); window.fetch = (u, i) => ((i?.method ?? 'GET').toUpperCase() !== 'GET' && /save|garden|owner|grimoire|spirit/.test(String(u))) ? Promise.resolve(new Response('{}', { status: 200 })) : f(u, i) }
    if (sessionStorage.getItem('m411s4')) return; sessionStorage.setItem('m411s4', '1')
    localStorage.setItem('ather:shimmer:birthRune', 'star'); localStorage.setItem('ather:mp:id', id); localStorage.setItem('ather:mp:party', c)
    localStorage.setItem('open.look.v1', JSON.stringify(s.look))
    const ids = Object.keys(s.pots)
    localStorage.setItem('open.works.v1', JSON.stringify({ v: 1, rooms: [], chests: [], pieces: ids.map((k, i) => ({ id: k, item: 'spirit_planter', x: -134 + i * 3, z: 100, q: 0, placedAt: 1 })) }))
    localStorage.setItem('ather.grimoire.v1', JSON.stringify({ v: 1, pages: Object.values(s.pots).map(p => ({ species: p.seed.slice(10), stage: 'seen', at: 1 })), pots: s.pots, met: [] }))
    localStorage.setItem('ather.spiritFollow.v1', JSON.stringify(ids)); localStorage.setItem('ather.spiritParty.v1', JSON.stringify(ids))
  }, CODE, IDG, { pots: POTS, look: LOOK })
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=13`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!(window as any).__ather?.zone && !!(window as any).__mpSpirits, { timeout: 240000, polling: 1000 })
  await sleep(2500); await dismissStartCard(p).catch(() => {})
  // A
  const a = await poll(() => !!g() && g()!.dress?.k === PG && JSON.stringify(g()!.dress?.t) === '[{"sp":"owl"}]', 120000)
  ok(a, `A R hears G in the game dressed: look ${PG} + [owl] (${JSON.stringify(g())})`)
  ok(!!g() && g()!.look === IDG, `A G's lobby look stays its browser id (${g()?.look})`)
  // B
  await p.evaluate(() => (window as any).__mpSpirits.follow('v0', false))
  const b = await poll(() => JSON.stringify(g()?.dress?.t) === '[]' && g()?.dress?.k === PG, 60000)
  ok(b, `B G stops the owl following -> her dress trio is empty, look kept (${JSON.stringify(g()?.dress)})`)
  // D (before closing)
  ok(errs.length === 0, `D 0 page errors (${errs.length} ${errs.join(' | ')})`)
  // C
  await p.close()
  const c = await poll(() => !g(), 60000)
  ok(c, `C G closes -> she leaves the chord's roster (${roster.map(m => m.id).join(',')})`)
} catch (e) { ok(false, `crashed: ${String(e).slice(0, 300)}`) }
ws.close()
await br.close()
console.log(fails ? `FAIL ${fails}` : 'ALL PASS')
process.exit(fails ? 1 : 0)
