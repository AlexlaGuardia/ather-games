// BETA M338 (Alex 11-30): on the owner sound review page every TAKE of a row is listed and Pick on a take makes the game play THAT take.
// Owner, prod 1280: Pick take 2 on a pending row with 2+ takes, reload, it stays picked, and the page's resolver (window.__sounds.resolve,
// the same resolveTake the game's sfx.run uses) returns take 2's file. A former `<id>-el` sibling shows inside its parent. The check
// WRITES one vote to Alex's sounds.json and ALWAYS restores the row's status / picks / nays in `finally`, then asserts the restore.
// M338b (Alex 11-30: "if i click play multiple times ... i can hear our old code sounds mixed in there"): an UNPICKED row plays its own
// source only. Read-only leg: press step-sand's row Play 12x, every /sfx/ file the page loads + the resolver = Kenney (its own source).
//   OWNER_KEY=... npx tsx scripts/m338-takes-check.mts [--url https://ather.games] [--mix-only  (the read-only M338b leg, no write)]
import puppeteer from 'puppeteer-core'

const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const URL0 = flag('--url', 'https://ather.games'), SHOTS = flag('--shots', '')
const MIX_ONLY = process.argv.includes('--mix-only')
const KEY = process.env.OWNER_KEY
if (!KEY) { console.error('OWNER_KEY not set'); process.exit(2) }
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`  ${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
type Row = { id: string; status: string; area: string; source?: string; files?: string[]; picks?: string[]; nays?: string[] }
const ROUTE = '/shimmer/save-sound-vote'

const browser = await puppeteer.launch({ executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required'] })
let restore: (() => Promise<void>) | null = null
try {
  const p = await browser.newPage(); await p.setViewport({ width: 1280, height: 800 })
  const errors: string[] = [], sfxReq: string[] = []
  p.on('pageerror', e => errors.push(String(e)))
  p.on('request', q => { const u = new globalThis.URL(q.url()); if (u.pathname.startsWith('/sfx/')) sfxReq.push(u.pathname) })
  await p.goto(`${URL0}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'networkidle2', timeout: 30_000 })
  await p.goto(`${URL0}/shimmer/dev/sounds`, { waitUntil: 'networkidle2', timeout: 60_000 }); await sleep(1500)
  const rowsNow = () => p.evaluate(r => fetch(r).then(x => x.json()).then((d: { sounds?: unknown[] }) => d.sounds ?? []), ROUTE) as Promise<Row[]>
  const rows = await rowsNow()
  ok(rows.length > 0, `the route lists ${rows.length} rows`)
  // ── M338b: an unpicked mixed-source row (step-sand: cc0 = Kenney takes + a folded ElevenLabs take) plays ONLY its own source ──
  { const sand = rows.find(x => x.id === 'step-sand')
    ok(!!sand && sand.status === 'yay' && !sand.picks?.length && new Set((sand.files ?? []).map(f => f.split('/')[2])).size > 1, `step-sand is yay, unpicked, mixed-source: ${JSON.stringify(sand?.files)}`)
    await p.evaluate(() => { document.querySelectorAll('details').forEach(d => { (d as HTMLDetailsElement).open = true }) })
    const btn = await p.$('[data-sound="step-sand"] [data-play]')
    ok(!!btn && (await btn!.evaluate(e => e.textContent)) === 'Play in game', `the row button reads "Play in game": ${await btn?.evaluate(e => e.textContent)}`)
    const n0 = sfxReq.length
    for (let i = 0; i < 12; i++) { await btn!.click(); await sleep(450) }
    const loaded = sfxReq.slice(n0)
    const res = await p.evaluate(() => (window as unknown as { __sounds?: { resolve(id: string): string[] | null } }).__sounds?.resolve('step-sand') ?? null)
    ok(!!res?.length && res.every(f => f.startsWith('/sfx/kenney/')), `the resolver (= what the game + row Play play): ${JSON.stringify(res)}`)
    ok(loaded.length > 0 && loaded.every(f => f.startsWith('/sfx/kenney/')), `12 row Plays loaded only own-source (Kenney) files: ${JSON.stringify([...new Set(loaded)])}`)
    const marks = await p.$$eval('[data-sound="step-sand"] [data-take]', es => es.map(e => [e.getAttribute('data-take'), e.getAttribute('data-plays')]))
    ok(marks.length > 1 && marks.every(([k, m]) => (m === '1') === k!.startsWith('/sfx/kenney/')), `the 'plays' marks = the Kenney takes only: ${JSON.stringify(marks)}`)
    if (SHOTS) await (await p.$('[data-sound="step-sand"]'))?.screenshot({ path: SHOTS.replace(/\.(png|jpg)$/, '-sand.$1') })
  }
  if (MIX_ONLY) { ok(errors.length === 0, `no page errors (${errors.slice(0, 2).join(' | ') || 'none'})`); throw Object.assign(new Error('mix-only'), { mixOnly: true }) }
  // the fold: one place per sound
  const ids = new Set(rows.map(r => r.id))
  ok(!rows.some(r => r.id.endsWith('-el') && ids.has(r.id.slice(0, -3))), 'no <id>-el sibling row beside its parent')
  const el = '/sfx/el/step-grass-el-1.mp3'
  ok(!!(await p.$(`[data-sound="step-grass"] [data-take="${el}"]`)) || await p.evaluate(() => { const d = document.querySelector('[data-section="approved"]') as HTMLDetailsElement | null; if (d) d.open = true; return false }) || !!(await p.$(`[data-sound="step-grass"] [data-take="${el}"]`)),
    'the former step-grass-el take shows inside step-grass')
  ok(!(await p.$('[data-sound="step-grass-el"]')), 'no step-grass-el card')
  ok(await p.$eval(`[data-sound="step-grass"] [data-take="synth"]`, e => e.getAttribute('data-plays')).catch(() => null) === '1', 'step-grass: the code voice is a take and still the one that plays')

  // a pending row with 2+ takes and no picks yet
  const r = rows.find(x => x.status === 'proposed' && x.area !== 'music' && (x.files?.length ?? 0) >= 2 && !x.picks?.length && !x.nays?.length)
  if (!r) { ok(false, 'a pending row with 2+ takes exists'); throw new Error('no row') }
  const orig = { status: r.status, picks: r.picks ?? [], nays: r.nays ?? [] }
  restore = async () => {
    await p.evaluate((route, id, o) => fetch(route, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, ...o }) }), ROUTE, r.id, orig)
    const back = (await rowsNow()).find(x => x.id === r.id)
    ok(back?.status === orig.status && !back?.picks && !back?.nays, `RESTORED ${r.id}: status ${back?.status}, no picks / nays (Alex's data as it was)`)
  }
  const takes = await p.$$eval(`[data-sound="${r.id}"] [data-take]`, es => es.map(e => e.getAttribute('data-take')!))
  ok(takes.length >= 2, `${r.id}: ${takes.length} takes listed, each with Play / Pick / Nay`)
  const t2 = takes[1]
  ok(await p.$$eval(`[data-sound="${r.id}"] [data-take]`, es => es.every(e => !!e.querySelector('[data-take-play]') && !!e.querySelector('[data-pick]') && !!e.querySelector('[data-take-nay]'))), 'every take row has Play, Pick and Nay')
  await (await p.$(`[data-sound="${r.id}"] [data-take="${t2}"] [data-pick]`))!.click()
  await p.waitForFunction(id => (document.querySelector('[data-said]')?.textContent ?? '').includes(id), { timeout: 10_000 }, r.id).catch(() => {})
  console.log(`    said: ${await p.$eval('[data-said]', e => e.textContent)}`)
  await p.reload({ waitUntil: 'networkidle2' }); await sleep(1500)
  await p.evaluate(() => { const d = document.querySelector('[data-section="approved"]') as HTMLDetailsElement | null; if (d) d.open = true })   // a pick approves the row
  const picked = await p.$eval(`[data-sound="${r.id}"] [data-take="${t2}"]`, e => e.getAttribute('data-picked')).catch(() => null)
  ok(picked === '1', `after reload take 2 (${t2.split('/').pop()}) of ${r.id} is still Picked`)
  const res = await p.evaluate(id => (window as unknown as { __sounds?: { resolve(id: string): string[] | null } }).__sounds?.resolve(id) ?? null, r.id)
  ok(JSON.stringify(res) === JSON.stringify([t2]), `the sfx resolver returns take 2 for ${r.id}: ${JSON.stringify(res)}`)
  const saved = (await rowsNow()).find(x => x.id === r.id)
  ok(saved?.status === 'yay' && JSON.stringify(saved.picks) === JSON.stringify([t2]), `saved: ${r.id} = ${saved?.status}, picks ${JSON.stringify(saved?.picks)}`)
  if (SHOTS) { const el2 = await p.$(`[data-sound="${r.id}"]`); await el2?.screenshot({ path: SHOTS }) }
  ok(errors.length === 0, `no page errors (${errors.slice(0, 2).join(' | ') || 'none'})`)
} catch (e) { if (!(e as { mixOnly?: boolean }).mixOnly) throw e
} finally {
  if (restore) {
    await restore().catch(e => ok(false, `restore failed: ${e}`))
  }
  await browser.close()
}
console.log(fails ? `FAIL: ${fails} assert(s) red` : 'PASS: per-take Pick saves, survives reload and is what the game resolves')
process.exit(fails ? 1 : 0)
