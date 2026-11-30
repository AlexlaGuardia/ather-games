// BETA M274 s1 (assets, 2026-11-29): DRIFTHORN, THE FIRST MANA'MAL MODEL, OWNER PREVIEW. 390x844, three cases, 0 page errors each:
//   gallery  OWNER /shimmer/dev?mode=spirits: the Mana'mals row "drifthorn" is there, and every clip (idle walk run sit lie) plays on
//            its stage (the model's probe reports the clip; the stage draws)
//   owner    OWNER profile (every non-GET stubbed: nothing saved), Drifthorn as the companion on the companions preview (the keeper
//            page's own Follower; the live page hydrates the owner account's real companion): the MODEL is mounted (window.__manamalModel.mounted.drifthorn), its glb fetched, and it walks when she does
//   player   NON-owner keeper, same seed: no model mounted, the glb never asked for (she keeps the glow)
//   OWNER_KEY=... npx tsx scripts/m274-drifthorn-check.mts [--id drifthorn] [--desk] [--url https://ather.games] [--shots dir]
// M274 s2: --id runs the same three cases for any built Mana'mal (rootback, ...); the default stays drifthorn.
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync } from 'fs'
import { dismissStartCard } from './lib/start-card.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), shots = flag('--shots', ''), KEY = process.env.OWNER_KEY, ID = flag('--id', 'drifthorn')
if (!/^[a-z]+$/.test(ID)) { console.error('bad --id'); process.exit(2) }
const NAME = ID[0].toUpperCase() + ID.slice(1), GID = `gallery-${ID}`
if (!KEY) { console.error('no OWNER_KEY'); process.exit(2) }
if (shots) mkdirSync(shots, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms)); let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails++ }
const TUT = { v: 1, live: false, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait', 'rinquest'], b2: 'accepted', baitDay: null, m70: 'none', m70node: null, m70side: 'none', folded: true }
const br = await puppeteer.launch({ protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const DESK = true /* M305 desktop only (was process.argv.includes('--desk')) */   // the gallery is desktop-first: --desk runs its case at 1440x900 (the preview cases stay 390)
async function page(owner: boolean, desk = false) {
  const ctx = await br.createBrowserContext(), p = await ctx.newPage(); await p.setViewport(desk ? { width: 1440, height: 900 } : { width: 1280, height: 800 })
  const errs: string[] = [], glb: string[] = []
  p.on('pageerror', e => errs.push(String(e).slice(0, 200))); p.on('request', r => { if (/manamals\/.*\.glb/.test(r.url())) glb.push(r.url()) })
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  if (owner) { await p.goto(`${url}/owner?key=${encodeURIComponent(KEY!)}`, { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(() => {}); await sleep(1500) }
  await p.goto(`${url}/api/owner`, { waitUntil: 'load', timeout: 60000 })
  const isOwner = await p.evaluate(() => fetch('/api/owner', { cache: 'no-store' }).then(r => r.json()).then(d => !!d.owner))
  ok(isOwner === owner, `profile is ${owner ? 'the owner' : 'not the owner'}`)
  if (isOwner !== owner) process.exit(2)
  errs.length = 0
  return { ctx, p, errs, glb }
}
const probe = (p: Page) => p.evaluate(() => (window as any).__manamalModel ?? { mounted: {}, clips: {} })
try {
  // ── gallery (owner) ──
  {
    const { ctx, p, errs } = await page(true, DESK)
    await p.evaluateOnNewDocument(() => { const f = window.fetch.bind(window); window.fetch = (u, i) => ((i?.method ?? 'GET').toUpperCase() !== 'GET') ? Promise.resolve(new Response('{}', { status: 200 })) : f(u, i); navigator.sendBeacon = () => true })
    await p.goto(`${url}/shimmer/dev?mode=spirits&spirit=1&manamal=${ID}`, { waitUntil: 'load', timeout: 240000 })   // ?manamal= puts it on the stage (M277); the tap below is the fallback
    const row = await p.waitForSelector(`[data-manamal-row="${ID}"]`, { timeout: 120000 }).catch(() => null)
    ok(!!row, `gallery: the Mana'mals row "${ID}" is there`)
    // M277: the Mana'mals are a DIAL under the spirit dial now (one on the stage at a time): tap its row to put it on the stage
    await p.evaluate((id: string) => document.querySelector(`[data-manamal-row="${id}"]`)?.scrollIntoView({ block: 'center' }), ID)
    await p.waitForFunction((g: string) => ((window as any).__manamalModel?.mounted?.[g] ?? 0) > 0, { timeout: 30000, polling: 1000 }, GID).catch(() => {})
    if (!(((await probe(p)).mounted[GID] ?? 0) > 0)) await p.click(`[data-manamal-row="${ID}"]`).catch(() => {})
    await p.waitForFunction((g: string) => ((window as any).__manamalModel?.mounted?.[g] ?? 0) > 0, { timeout: 120000 }, GID).catch(() => {})
    ok(((await probe(p)).mounted[GID] ?? 0) > 0, 'gallery: the model is up on its stage')
    for (const c of ['idle', 'walk', 'run', 'sit', 'lie']) {
      await p.evaluate((c: string, id: string) => ((document.querySelector(`[data-manamal-row="${id}"] [data-manamal-clip="${c}"]`) ?? document.querySelector(`[data-manamal-clip="${c}"]`)) as HTMLButtonElement | null)?.click(), c, ID)
      await sleep(1200)
      const got = (await probe(p)).clips[GID]
      ok(got === c, `gallery: clip ${c} plays (got ${got})`)
      if (shots) { const el = await p.$(`[data-manamal-stage="${ID}"]`); await el?.screenshot({ path: `${shots}/${ID}-gallery-${c}.png` }) }
    }
    ok(errs.length === 0, `gallery: 0 page errors${errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''}`)
    await ctx.close()
  }
  // ── a keeper with Drifthorn: owner sees the model, a player the glow ──
  for (const owner of [true, false]) {
    const tag = owner ? 'owner' : 'player'
    const { ctx, p, errs, glb } = await page(owner)
    await p.evaluateOnNewDocument((tut: object, id: string) => {
      const f = window.fetch.bind(window); window.fetch = (u, i) => ((i?.method ?? 'GET').toUpperCase() !== 'GET') ? Promise.resolve(new Response('{}', { status: 200 })) : f(u, i); navigator.sendBeacon = () => true
      if (sessionStorage.getItem('m274')) return; sessionStorage.setItem('m274', '1')
      localStorage.setItem('ather:shimmer:birthRune', 'star'); localStorage.setItem('open.tutorial.v1', JSON.stringify(tut))
      localStorage.setItem('open.companion.v1', JSON.stringify({ active: id, met: [id], sentHome: false }))
    }, TUT, ID)
    // the live keeper page hydrates the owner ACCOUNT's companion from the cloud save (Alex's real one), so the owner case runs on the
    // companions preview (/shimmer/open/preview/companions?id=drifthorn: the very Follower -> CompanionBody -> owner gate the keeper page mounts)
    await p.goto(`${url}/shimmer/open/preview/companions?id=${ID}`, { waitUntil: 'load', timeout: 240000 }); await sleep(6000)
    await dismissStartCard(p).catch(() => {}); await sleep(500)
    if (owner) await p.waitForFunction((id: string) => ((window as any).__manamalModel?.mounted?.[id] ?? 0) > 0, { timeout: 60000 }, ID).catch(() => {})
    const m0 = await probe(p)
    if (shots) await p.screenshot({ path: `${shots}/${ID}-${tag}-still.png` })
    let walked = false
    for (let t = 0; t < 24; t++) { await sleep(500); const c = (await probe(p)).clips[ID]; if (c === 'walk' || c === 'run') walked = true }   // the preview's keeper walks a loop
    if (shots) await p.screenshot({ path: `${shots}/${ID}-${tag}-walk.png` })
    if (owner) {
      ok((m0.mounted[ID] ?? 0) > 0, `owner: her ${NAME} draws as the MODEL (mounted ${m0.mounted[ID] ?? 0}, clip ${m0.clips[ID]})`)
      ok(glb.some(u => u.includes(`/${ID}-rigged.glb`)), `owner: the rigged glb (${ID}) was fetched`)
      ok(walked, 'owner: she walks / runs when the keeper moves')
    } else {
      ok(!(m0.mounted[ID] > 0) && !((await probe(p)).mounted[ID] > 0), 'player: no model mounted (the glow, unchanged)')
      ok(glb.length === 0, `player: the Mana'mal glb never asked for (${glb.length})`)
    }
    ok(errs.length === 0, `${tag}: 0 page errors${errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''}`)
    await ctx.close()
  }
} finally { await br.close() }
console.log(fails ? `${fails} FAIL` : 'ALL PASS'); process.exit(fails ? 1 : 0)
