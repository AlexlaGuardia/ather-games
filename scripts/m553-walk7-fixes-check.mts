// BETA M553 (M510 walk 7): three frictions, one check. Non-owner, 1280 desktop (EliteDesk). Two throwaway newborns:
//   A  F3   act 3, the Courser home: Veyra's T9 + T10 at her desk -> "Map updated. Gale Haven." and the map does NOT open by itself;
//           M opens it (Gale Haven marked).
//   B  N1   act 4 in the Glade on the tour (split 'tour', the spine not done): 5 m off Greg the E prompt is the talk form
//           'E · talk to Greg' (canon 11-25a 'E · talk to {NAME}' + his signed nameplate), never 'E · Gregory (buy ground)'.
//      N2   the same keeper, owed only the two chip tips (greyMatter, grimoire): with no talk up, both show (the old tutorial
//           director's tour beat held them for good after Greg's talks).
//   npx tsx scripts/m553-walk7-fixes-check.mts [--url https://ather.games] [--out docs/looks/m553-s1-2026-12-11] [--leg A|B]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync, readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { dismissStartCard } from './lib/start-card.mts'
import { passBirthKit } from './lib/birth-kit.mts'
import { installGameClock, waitFor, waitGameSeconds } from './lib/game-time.mts'
import { makeRegion, type RegionMeta } from '../src/app/shimmer/open/region'
import { doorsCached } from '../src/app/shimmer/open/business/doors'
import { gladeGateHopSpot } from '../src/app/shimmer/open/ather/glade-cluster'
import { HUD_TIP_ORDER } from '../src/app/shimmer/open/shared/hud-tips'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), out = flag('--out', 'docs/looks/m553-s1-2026-12-11'), leg = flag('--leg', 'AB'); mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms)); let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails++ }
const poll = async (f: () => Promise<boolean>, ms: number) => { const t = Date.now(); while (Date.now() - t < ms) { if (await f().catch(() => false)) return true; await sleep(600) } return false }
const errs: string[] = []
const br = await puppeteer.launch({ protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--window-size=1280,800'] })
const SPINE = { v: 1, done: false, intro: true, runs: 1, best: 30, last: 30, verdict: null, arrived: true, noteRead: true, inspected: true, drove: true, gifted: false, told: false, piece: 0, split: null }

/** a fresh keeper, born, sent to the continent; then its saves are seeded (`spine`, + the HUD tips record if given) */
async function newborn(tag: string, spine: object, tips?: object) {
  const p: Page = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', e => errs.push(`${tag}: ${String(e).slice(0, 300)}`))
  const clk = await installGameClock(p)
  await p.goto(`${url}/shimmer/open/ather?spine=1&hour=13`, { waitUntil: 'load', timeout: 240000 })
  await dismissStartCard(p).catch(() => false)
  if (await poll(() => p.evaluate(() => !!document.querySelector('[data-panel="birth"]')), 90000)) {
    await sleep(800)
    await p.evaluate(() => { for (const e of document.querySelectorAll<HTMLElement>('button')) if (/^BE BORN/i.test((e.innerText ?? '').trim())) { e.click(); break } })
    await poll(() => p.evaluate(() => !!document.querySelector('[data-creator-done]')), 45000)
    await p.evaluate(() => (document.querySelector('[data-creator-done]') as HTMLElement | null)?.click()).catch(() => {}); await passBirthKit(p, 15000).catch(() => {})
  }
  ok(await poll(async () => /\/shimmer\/open\/continent/.test(p.url()), 120000), `${tag}: newborn sent to the continent`)
  await p.waitForFunction(() => !!(window as any).__spine?.state(), { timeout: 240000 }).catch(() => {})
  const seeded = await p.evaluate((sp: string, tp: string | null) => { let pre: string | null = null; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i)!; if (k.endsWith('open.spine.v1')) pre = k.slice(0, -'open.spine.v1'.length) }
    if (pre === null) return false
    localStorage.setItem(pre + 'open.spine.v1', sp); localStorage.setItem(pre + 'open.keeper.name.v1', 'Ash')
    if (tp) localStorage.setItem(pre + 'open.hudTips.v1', tp)
    return true }, JSON.stringify(spine), tips ? JSON.stringify(tips) : null)
  ok(seeded, `${tag}: seeded ${JSON.stringify(spine).slice(0, 80)}...`)
  return { p, clk }
}
const shotOf = (p: Page) => async (n: string) => { try { await p.screenshot({ path: `${out}/${n}` }) } catch { /* slow frame */ } }
const optsUp = (p: Page) => p.evaluate(() => /Resume[\s\S]{0,40}Tooltips/.test(document.body.innerText)) as Promise<boolean>

try {
  // ── A · F3: T10 uncovers Gale Haven, the map stays shut until M ──
  if (leg.includes('A')) {
    const { p, clk } = await newborn('A', { ...SPINE, act: 3, galeHaven: false, hollis: false, glade: false })
    const shot = shotOf(p), text = () => p.evaluate(() => document.body.innerText)
    await p.reload({ waitUntil: 'load', timeout: 240000 })
    await p.waitForFunction(() => !!(window as any).__drive && !!(window as any).__spine, { timeout: 240000 }).catch(() => {})
    await dismissStartCard(p).catch(() => false)
    for (let i = 0; i < 4 && await optsUp(p); i++) { await p.keyboard.press('Escape'); await sleep(800) }
    ok(await poll(async () => (await p.evaluate(() => (window as any).__spine?.target())) === 'veyra', 20000), `A: act 3, drove: the marker on Veyra (${await p.evaluate(() => (window as any).__spine?.target())})`)
    const meta = JSON.parse(readFileSync('public/open/continent.json', 'utf8')) as RegionMeta
    const raw = gunzipSync(readFileSync('public/open/continent.bin.gz'))
    const R = makeRegion(meta, new Int16Array(raw.buffer, raw.byteOffset, raw.byteLength / 2))
    const station = doorsCached(R, 'rune-hold').find(d => d.key === 'front:station')!
    const sfx = Math.cos(station.b.yaw), sfz = Math.sin(station.b.yaw)
    const click = (label: string) => p.evaluate((l: string) => { const b = [...document.querySelectorAll('[data-talk-option]')].find(e => (e as HTMLElement).innerText.replace(/^\s*›?\s*/, '').trim() === l) as HTMLElement | undefined; b?.click(); return !!b }, label)
    // like m402-s3's talkTo: on foot (a seeded drove keeper may load at the wheel), stood at the Station's door, E once it is in reach
    // s2 (12-12, M553 leftovers): edesk 1211 x3 read market reach null at the raw-region door. Now: the LIVE door (__market.doors(),
    // the step a pad may have moved), either E path counts (the street door's aim-pick OR the hall counter, __hall.reach(), which
    // keeps the door's own reach null while you stand at her counter), and a third try stands at Veyra's own spot (__station.veyra)
    let t9 = false
    const live = await p.evaluate(() => ((window as any).__market?.doors() ?? []).find((d: any) => d.key === 'front:station') ?? null) as { at: { x: number; z: number }; yaw: number } | null
    const at = live?.at ?? station.at, lfx = live ? Math.cos(live.yaw) : sfx, lfz = live ? Math.sin(live.yaw) : sfz
    const vy = await p.evaluate(() => (window as any).__station?.veyra?.() ?? null) as { x: number; z: number } | null
    console.log(`  (door raw ${station.at.x.toFixed(1)},${station.at.z.toFixed(1)} live ${live ? `${at.x.toFixed(1)},${at.z.toFixed(1)}` : 'none'} · veyra ${vy ? `${vy.x.toFixed(1)},${vy.z.toFixed(1)}` : 'none'})`)
    const inReach = () => p.evaluate(() => (window as any).__market?.reach() === 'front:station' || (window as any).__hall?.reach() === true) as Promise<boolean>
    for (let i = 0; i < 3 && !t9; i++) {
      if ((await p.evaluate(() => (window as any).__drive.foot()?.mode)) === 'drive') { await p.evaluate(() => (window as any).__drive.seat()); await waitFor(clk, async () => (await p.evaluate(() => (window as any).__drive.foot()?.mode)) === 'foot', { gameS: 4, capRealS: 60 }) }
      if (i < 2 || !vy) await p.evaluate((a: number, b: number, c: number) => (window as any).__drive.footTp(a, b, c), at.x + lfx * 0.8, at.z + lfz * 0.8, Math.atan2(lfx, lfz))
      else { const dx = vy.x - at.x, dz = vy.z - at.z, L = Math.hypot(dx, dz) || 1; const sx = vy.x - dx / L * 1.4, sz = vy.z - dz / L * 1.4
        await p.evaluate((a: number, b: number, c: number) => (window as any).__drive.footTp(a, b, c), sx, sz, Math.atan2(-(vy.x - sx), -(vy.z - sz))) }
      const r = await waitFor(clk, inReach, { gameS: 6, capRealS: 90 })
      console.log(`  (try ${i + 1}: reach ${await p.evaluate(() => (window as any).__market?.reach())} hall ${await p.evaluate(() => JSON.stringify((window as any).__hall?.dbg?.() ?? null))} ${r.ok}, mode ${await p.evaluate(() => (window as any).__drive.foot()?.mode)}, talk ${await p.evaluate(() => !!document.querySelector('[data-talk-option]'))})`)
      await p.keyboard.press('KeyE')
      t9 = (await waitFor(clk, async () => /Did he say where\?/.test(await text()), { gameS: 5, capRealS: 60 })).ok
      if (!t9) await shot(`a0-try${i + 1}.jpg`)
    }
    ok(t9, 'A: T9 at the desk')
    const mapUp = () => p.evaluate(() => !!document.querySelector('[data-map="base"]')) as Promise<boolean>
    let said = false
    for (let i = 0; i < 14 && !said; i++) { if (!(await click('No.'))) await click('…'); await sleep(700); said = /Map updated\. Gale Haven\./.test(await text()) }
    ok(said, 'A: T10 heard: "Map updated. Gale Haven."')
    await shot('a1-t10-done.jpg')
    const w = await waitFor(clk, mapUp, { gameS: 4, minRealS: 4 })
    ok(!w.ok, `A: F3 the map did NOT open by itself after T10 (watched ${w.gameS.toFixed(1)} game s)`)
    const s = await p.evaluate(() => (window as any).__spine?.state())
    ok(s?.act === 4 && s?.galeHaven === true, `A: act 4, Gale Haven uncovered (${JSON.stringify({ act: s?.act, galeHaven: s?.galeHaven })})`)
    await p.keyboard.press('KeyM')
    ok(await poll(mapUp, 8000), 'A: M opens the map')
    const marks = await p.evaluate(() => document.querySelector('[data-map="base"]')?.getAttribute('data-shop-marks') ?? '')
    ok(/gale-haven/.test(marks), 'A: Gale Haven is marked on it')
    await sleep(800); await shot('a2-m-opens-map.jpg')
  }
  // ── B · N1 + N2: on the tour, by Greg ──
  if (leg.includes('B')) {
    const owed = ['greyMatter', 'grimoire']
    const { p, clk } = await newborn('B', { ...SPINE, act: 4, galeHaven: true, hollis: true, glade: true, split: 'tour' }, { done: HUD_TIP_ORDER.filter(id => !owed.includes(id)), newborn: true })
    const shot = shotOf(p), A = (fn: string, ...args: unknown[]) => p.evaluate((f: string, a: unknown[]) => (window as any).__ather?.[f]?.(...a), fn, args)
    await p.goto(`${url}/shimmer/open/ather?hour=13`, { waitUntil: 'load', timeout: 240000 })
    await p.waitForFunction(() => !!(window as any).__ather?.zone, { timeout: 240000 }).catch(() => {})
    await dismissStartCard(p).catch(() => false)
    for (let i = 0; i < 4 && await optsUp(p); i++) { await p.keyboard.press('Escape'); await sleep(800) }
    ok(await poll(async () => (await A('zone')) === 'glade', 90000), `B: in the Glade (${await A('zone')})`)
    const hop = gladeGateHopSpot(); await A('gladeAt', hop.x, hop.z, hop.yaw)
    const promptTxt = () => p.evaluate(() => document.querySelector('[data-hud="prompt"],[data-prompt]')?.textContent ?? '') as Promise<string>
    await waitFor(clk, async () => /Greg/.test(await promptTxt()), { gameS: 10, capRealS: 60 })
    const pr = await promptTxt()
    ok(pr.includes('E · talk to Greg') && !/Gregory|buy ground/.test(pr), `B: N1 5 m off Greg on the tour, the prompt = the talk form: "${pr}"`)
    await shot('b1-greg-prompt.jpg')
    // N2: no talk is up; the two chip tips are owed. Each shows (gap 1.5 s + 7 s up), the director's tour beat no longer holds them
    const seen: string[] = []
    // a tip retires into the record only once it was SEEN its full time (hud-tips step), so the record is the proof; the EliteDesk
    // runs a tip's 7 s (wall clock) faster than its game clock, and greyMatter can come and go during the N1 wait above
    const retired = () => p.evaluate(() => { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i)!; if (k.endsWith('open.hudTips.v1')) return (JSON.parse(localStorage.getItem(k) ?? '{}').done ?? []) as string[] } return [] as string[] })
    const tipNow = async () => { const t = await p.evaluate(() => (window as any).__hudTip ?? null) as { id: string | null; shown: boolean; held: boolean } | null; if (t?.id && t.shown && !seen.includes(t.id)) { seen.push(t.id); await shot(`b2-tip-${t.id}.jpg`) } const d = await retired(); for (const id of owed) if (d.includes(id) && !seen.includes(id)) seen.push(id); return owed.every(id => d.includes(id)) }
    const r = await waitFor(clk, tipNow, { gameS: 30, capRealS: 240, pollMs: 400 })
    const tb = await p.evaluate(() => (window as any).__tutBeat?.()).catch(() => null), ht = await p.evaluate(() => (window as any).__hudTip ?? null)
    console.log(`  (tips seen ${JSON.stringify(seen)}; guide ${JSON.stringify({ on: tb?.on, beat: tb?.beat })}; __hudTip ${JSON.stringify(ht)}; ${r.gameS.toFixed(1)} game s)`)
    ok(r.ok, `B: N2 greyMatter + grimoire both shown their full time (retired in the record) with no talk up (seen ${JSON.stringify(seen)}, record ${JSON.stringify((await retired()).filter(id => owed.includes(id)))})`)
    await waitGameSeconds(clk, 1)
  }
  ok(errs.length === 0, `0 page errors${errs.length ? ': ' + errs.join(' | ') : ''}`)
} catch (e) { ok(false, `threw: ${String(e).slice(0, 300)}`) }
await br.close()
console.log(fails ? `FAILED ${fails}` : 'ALL PASS'); process.exit(fails ? 1 : 0)
