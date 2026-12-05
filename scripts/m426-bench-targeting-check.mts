// BETA M426 (Alex 12-04: "SELECTING what I'm fine-tuning is missing"): the Move Workbench's TOP SECTION. OWNER, desktop 1280x800.
// Proves: the bench opens with a top section [data-move-setup] holding the particle FAMILY (every fx-pool family, 'flame' among them),
// the three TARGETING buttons (Location / Projectile / Self) and a DURATION slider; on Firewall each targeting changes the preview
// (window.__moveBench.plan: location = bursts on the ground at the target spot for the whole duration; self = on the caster;
// projectile = from the casting hand to the target), with a screenshot each; the duration slider lengthens the location clip; the
// Projectile pick hides the duration. Picking the flame family on a VARIANT (keeper:firewall~n, bench only) is shot and removed.
// --save N: Firewall is saved as targeting location + duration N (Alex's own look kept: only targeting + areaSecs change), read back
//   from the route and from disk (--file; this box = prod's cwd).
// --game N: the continent (/shimmer/open/ather) announces a Firewall cast (the same CustomEvent use-casts.ts sends; no key, no mana):
//   the bundled JSON's saved duration N keeps the effect re-firing on the ground for N s (window.__moveFx.held), then it ends.
//   OWNER_KEY=... npx tsx scripts/m426-bench-targeting-check.mts [--url https://ather.games] [--shots dir] [--save 10 --file src/app/shimmer/open/shared/move-fx.json] [--game 10]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync, readFileSync } from 'fs'
import { dismissStartCard } from './lib/start-card.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), shots = flag('--shots', ''), FILE = flag('--file', ''), KEY = process.env.OWNER_KEY
const SAVE = Number(flag('--save', '0')), GAME = Number(flag('--game', '0')), MOVE = 'keeper:firewall'
if (shots) mkdirSync(shots, { recursive: true })
if (!KEY) { console.error('no OWNER_KEY'); process.exit(2) }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms)); let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails++ }
const errs: string[] = []
type Plan = { targeting: string; secs: number; clip: number; emits: number; first: number[]; last: number[]; lastT: number }

const br = await puppeteer.launch({ protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
try {
  const P: Page = await (await br.createBrowserContext()).newPage(); await P.setViewport({ width: 1280, height: 800, deviceScaleFactor: 1 })
  P.on('pageerror', e => errs.push(String(e).slice(0, 300)))
  await P.evaluateOnNewDocument('window.__name = (f) => f')
  await P.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(() => {})
  await sleep(1500)
  await P.evaluateOnNewDocument(() => { const f = window.fetch.bind(window)
    window.fetch = (u, i) => ((i?.method ?? 'GET').toUpperCase() !== 'GET' && !String(u).includes('/shimmer/save-moves')) ? Promise.resolve(new Response('{}', { status: 200 })) : f(u, i)
    navigator.sendBeacon = () => true })
  const waitFor = async (f: () => Promise<boolean>, ms = 60000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await f().catch(() => false)) return true; await sleep(400) } return false }
  const shot = (n: string) => shots ? P.screenshot({ path: `${shots}/${n}.jpg`, type: 'jpeg', quality: 82 }) : Promise.resolve()

  if (GAME) {
    await P.goto(`${url}/shimmer/open/ather?hour=13`, { waitUntil: 'load', timeout: 240000 }).catch(() => {})
    await dismissStartCard(P).catch(() => {})
    ok(await waitFor(() => P.evaluate(() => !!(window as unknown as { __moveFx?: unknown }).__moveFx), 180000), 'the continent mounted the move-fx listener (open-hands)')
    const held = () => P.evaluate(() => (window as unknown as { __moveFx: { held?: { secs: number; targeting: string; emits: number; live: boolean; t0: number } | null } }).__moveFx.held ?? null)
    await P.evaluate(() => window.dispatchEvent(new CustomEvent('ather-cast', { detail: { moveId: 'firewall' } })))
    await sleep(600); const h0 = await held()
    console.log('   held', JSON.stringify(h0))
    ok(!!h0 && h0.targeting === 'location' && h0.secs === GAME && h0.live, `Firewall cast: a location effect held ${h0?.secs} s (want ${GAME}), live`)
    // read the age in the page (a swiftshader screenshot can take seconds: wall time here is not the effect's clock)
    const age = () => P.evaluate(() => { const h = (window as unknown as { __moveFx: { held?: { t0: number } | null } }).__moveFx.held; return h ? (performance.now() - h.t0) / 1000 : -1 })
    await waitFor(async () => (await age()) >= GAME - 1.5, (GAME + 20) * 1000)
    const a1 = await age(), h1 = await held()
    ok(!!h1 && a1 < GAME && h1.live && h1.emits > (h0?.emits ?? 0), `still on the ground at ${a1.toFixed(1)} s: ${h1?.emits} bursts fired (was ${h0?.emits})`)
    await shot('game-b-late')
    await sleep(2200); const h2 = await held()
    ok(!!h2 && !h2.live, `gone after ${GAME} s (live ${h2?.live}, ${h2?.emits} bursts)`)
  } else {
    const plan = () => P.evaluate(() => ((window as unknown as { __moveBench?: { plan?: unknown } }).__moveBench?.plan ?? null)) as Promise<Plan | null>
    const setInput = (sel: string, v: string) => P.evaluate((sel: string, v: string) => {
      const el = document.querySelector(sel) as HTMLInputElement | HTMLSelectElement | null; if (!el) return false
      const proto = el instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype
      Object.getOwnPropertyDescriptor(proto, 'value')!.set!.call(el, v); el.dispatchEvent(new Event(el instanceof HTMLSelectElement ? 'change' : 'input', { bubbles: true })); return true
    }, sel, v)
    const tap = (sel: string) => P.evaluate((sel: string) => { const e = document.querySelector(sel) as HTMLElement | null; e?.click(); return !!e }, sel)
    await P.goto(`${url}/shimmer/dev/move-bench`, { waitUntil: 'domcontentloaded', timeout: 90000 }).catch(() => {})
    await dismissStartCard(P).catch(() => {})
    ok(await waitFor(async () => !!(await plan()) && await P.evaluate(() => document.querySelectorAll('[data-move]').length > 0), 120000), 'the workbench opened and plays')
    // M426 split (Alex 12-05): two groups, In game first, counts add to the whole list, and the In game set is the source's
    // (move-list liveMoveKeys: the live casters' wiring; move-list-shelf.test walks the cast paths behind it)
    const split = await P.evaluate(() => {
      const sh = [...document.querySelectorAll('[data-shelf]')]
      return { order: sh.map(s => s.getAttribute('data-shelf')), heads: sh.map(s => s.firstElementChild?.textContent ?? ''), counts: sh.map(s => Number(s.getAttribute('data-shelf-count'))),
        rows: sh.map(s => s.querySelectorAll('[data-move]:not([data-variant-of])').length), all: document.querySelectorAll('[data-move]:not([data-variant-of])').length,
        inGame: [...(sh[0]?.querySelectorAll('[data-move]:not([data-variant-of])') ?? [])].map(e => e.getAttribute('data-move')!),
        keys: [...document.querySelectorAll('[data-move]:not([data-variant-of])')].map(e => e.getAttribute('data-move')!) }
    })
    const { liveMoveKeys } = await import('../src/app/shimmer/dev/editors/moves-bench/move-list.ts')
    const want = liveMoveKeys()
    const wantHere = split.keys.filter(k => want.has(k)).sort().join()
    console.log('   split', JSON.stringify({ ...split, inGame: split.inGame.length, keys: split.keys.length }))
    ok(split.order.join(',') === 'in-game,shelf' && /^In game \(\d+\)$/.test(split.heads[0]) && /^On the shelf \(\d+\)$/.test(split.heads[1]), `two groups, in game first: ${split.heads.join(' | ')}`)
    ok(split.counts[0] + split.counts[1] === split.all && split.rows.join() === split.counts.join(), `counts ${split.counts.join(' + ')} = ${split.all} moves`)
    ok(split.inGame.length > 0 && [...split.inGame].sort().join() === wantHere, `In game = exactly the source's live moves (${split.inGame.length} shown; source ${wantHere.split(',').length})`)
    ok(await tap(`[data-move="${MOVE}"]`), `picked ${MOVE}`); await sleep(1500)
    const top = await P.evaluate(() => {
      const s = document.querySelector('[data-move-setup]'), sl = document.querySelector('[data-sliders]')
      return { on: !!s, above: !!s && !!sl && s.getBoundingClientRect().bottom <= sl.getBoundingClientRect().top + 1,
        fams: [...(s?.querySelectorAll('[data-knob="base"] option') ?? [])].map(o => o.textContent), targets: [...(s?.querySelectorAll('[data-targeting]') ?? [])].map(b => b.textContent),
        dur: !!s?.querySelector('[data-knob="areaSecs"]'), familyInSidebar: !!sl?.querySelector('[data-knob="base"]'), atKnob: !!document.querySelector('[data-knob="at"]') }
    })
    console.log('   top', JSON.stringify(top))
    ok(top.on && top.above, 'a top section sits above the sliders')
    ok(top.fams.length >= 7 && top.fams.includes('flame') && !top.familyInSidebar, `Family: ${top.fams.join(', ')} (moved out of the sliders)`)
    ok(top.targets.length === 3 && ['Location', 'Projectile', 'Self'].every((t, i) => top.targets[i]?.startsWith(t)), `Targeting: ${top.targets.join(' | ')}`)
    ok(top.dur && !top.atKnob, 'Duration slider shown (Firewall = location), the old "plays at" knob gone')
    // each targeting changes the preview
    const seen: Record<string, Plan | null> = {}
    for (const t of ['location', 'projectile', 'self']) {
      await tap(`[data-targeting="${t}"]`); await sleep(1600)
      seen[t] = await plan(); console.log(`   ${t}`, JSON.stringify(seen[t]))
      await shot(`bench-${t}`)
    }
    const L = seen.location, J = seen.projectile, S = seen.self
    // the last burst + its particles' longest life must reach the end of the duration (Alex's Firewall particles live 5 s: a burst every 3 s)
    const lifeMax = await P.evaluate(async (m: string) => ((await (await fetch('/shimmer/save-moves', { cache: 'no-store' })).json()).moves?.[m]?.fx?.life?.[1] ?? 0.6) as number, MOVE)
    ok(!!L && L.targeting === 'location' && Math.abs(L.first[2] - 6) < 0.01 && L.first[1] < 0.2 && L.clip === L.secs && L.lastT + lifeMax >= L.secs, `Location: on the ground at the target spot (z ${L?.first[2]}, y ${L?.first[1]}), ${L?.emits} bursts cover ${L?.secs} s (last at ${L?.lastT} s + life ${lifeMax} s)`)
    ok(!!J && J.targeting === 'projectile' && J.first[2] < 1 && Math.abs(J.last[2] - 6) < 0.01 && J.emits > 3, `Projectile: travels from the hand (z ${J?.first[2]}) to the target (z ${J?.last[2]}) in ${J?.lastT} s`)
    ok(!!S && S.targeting === 'self' && Math.abs(S.first[2]) < 0.01 && Math.abs(S.first[0]) < 0.01, `Self: on the caster (z ${S?.first[2]})`)
    ok(await P.evaluate(() => document.querySelector('[data-duration]')?.getAttribute('data-duration') !== 'none'), 'Self keeps a duration')
    await tap('[data-targeting="projectile"]'); await sleep(400)
    ok(await P.evaluate(() => document.querySelector('[data-duration]')?.getAttribute('data-duration') === 'none' && !document.querySelector('[data-knob="areaSecs"]')), 'Projectile: no duration')
    await tap('[data-targeting="location"]'); await sleep(600)
    const e0 = (await plan())?.emits ?? 0
    // a burst every 0.6 x particle life (Alex's Firewall: 3 s), so step well past it; up when there is room under the 30 s cap,
    // else DOWN (12-05: Alex saved Firewall at 30 s, so a step up had nowhere to go)
    const s0 = (await plan())?.secs ?? 6, up = s0 + 8 <= 30, D = up ? s0 + 8 : s0 - 12
    await setInput('[data-knob="areaSecs"]', String(D)); await sleep(1200)
    const L12 = await plan()
    ok(!!L12 && L12.secs === D && L12.clip === D && (up ? L12.emits > e0 : L12.emits < e0), `Duration ${s0} -> ${D} s: the clip is ${D} s, ${e0} -> ${L12?.emits} bursts`)
    ok(await P.evaluate(() => document.querySelector('[data-setup-note]')?.getAttribute('data-game-reads') === '1'), 'Firewall location: the note says the game uses this duration')
    await tap('[data-act="revert"]'); await sleep(600)
    // the flame family on a variant (bench only; Alex's Firewall look untouched)
    const orig = await P.evaluate(async (m: string) => (await (await fetch('/shimmer/save-moves', { cache: 'no-store' })).json()).moves?.[m] ?? null, MOVE)
    await tap('[data-act="variant"]')
    ok(await waitFor(() => P.evaluate(() => (document.querySelector('[data-msg]')?.textContent ?? '').startsWith('saved variant')), 20000), 'a Firewall variant to try the flame family on')
    const vk = await P.evaluate(() => document.querySelector('[data-selected]')?.getAttribute('data-selected') ?? '')
    await setInput('[data-knob="base"]', 'flame'); await tap('[data-targeting="location"]'); await sleep(1800)
    ok((await plan())?.targeting === 'location' && await P.evaluate(() => (document.querySelector('[data-knob="base"]') as HTMLSelectElement).value === 'flame'), `${vk}: flame family, location`)
    await shot('bench-flame-location')
    await tap('[data-act="remove-variant"]')
    ok(await waitFor(() => P.evaluate(() => (document.querySelector('[data-msg]')?.textContent ?? '').startsWith('removed')), 20000), `variant ${vk} removed`)
    if (SAVE) {
      await tap(`[data-move="${MOVE}"]`); await sleep(800)
      await tap('[data-targeting="location"]'); await setInput('[data-knob="areaSecs"]', String(SAVE)); await sleep(500)
      await tap('[data-act="save"]')
      ok(await waitFor(() => P.evaluate(() => (document.querySelector('[data-msg]')?.textContent ?? '').startsWith('saved keeper:firewall')), 20000), `saved ${MOVE}`)
      const now = await P.evaluate(async (m: string) => (await (await fetch('/shimmer/save-moves', { cache: 'no-store' })).json()).moves?.[m] ?? null, MOVE) as Record<string, unknown> | null
      const o = orig as Record<string, unknown> | null
      ok(now?.targeting === 'location' && now?.areaSecs === SAVE && now?.at === 'target', `route: Firewall targeting ${now?.targeting}, duration ${now?.areaSecs} s`)
      ok(!!o && JSON.stringify(now?.fx) === JSON.stringify(o.fx) && now?.base === o.base, `Alex's Firewall look kept (family ${now?.base})`)
      if (FILE) { const d = JSON.parse(readFileSync(FILE, 'utf8'))[MOVE]; ok(d?.targeting === 'location' && d?.areaSecs === SAVE, `${FILE}: targeting ${d?.targeting}, areaSecs ${d?.areaSecs}`) }
      await sleep(1500); await shot('bench-firewall-saved')
    }
  }
} finally { await br.close() }
ok(errs.length === 0, `0 page errors${errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''}`)
console.log(fails ? `${fails} FAILED` : 'ALL PASS')
process.exit(fails ? 1 : 0)
