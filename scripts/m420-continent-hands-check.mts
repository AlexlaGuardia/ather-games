// BETA M420 (sprites, 12-04; Alex's spine walk: "the keeper on the continent has NO HANDS"): the continent walker mounts the
// Ather walker's first-person hands (shared/open-hands.tsx, the held item over the right mitt) and the held gun (shared/fp-gun.tsx),
// behind ?spine=1. Owner leg on the BOX (spinejump is owner-only; the continent only, never the Wilds), every POST blocked:
//   (A) a fresh newborn on ?spine=1 is sent to the continent; at the Station, on foot: the hands are drawn (__openHands.visible)
//   (B) ?spine=1&spinejump=3 (act 3; the rifle in the loadout, taken from Kael's box in act 2 = loadout.primary): R draws it ->
//       the held gun is shown and is the Charred Rifle (__fpGun.key), the free mitts hidden under it (the gun draws its own).
// Before M420 both legs FAIL (no __openHands / __fpGun on the continent).
//   (C) 12-04 ungate: the continent OFF the spine (?spine=0) draws the hands too, and R still draws the rifle. FAILs on the spine-gated build.
//   OWNER_KEY=... npx tsx scripts/m420-continent-hands-check.mts [--url https://ather.games] [--out docs/looks/m420-2026-12-04]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
import { dismissStartCard } from './lib/start-card.mts'
import { passBirthKit } from './lib/birth-kit.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), out = flag('--out', 'docs/looks/m420-2026-12-04'); mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms)); let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails++ }
const poll = async (f: () => Promise<boolean>, ms: number) => { const t = Date.now(); while (Date.now() - t < ms) { if (await f().catch(() => false)) return true; await sleep(600) } return false }
const KEY = process.env.OWNER_KEY; if (!KEY) { console.error('no OWNER_KEY'); process.exit(2) }
const errs: string[] = []
const br = await puppeteer.launch({ protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
try {
  const p: Page = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', e => errs.push(String(e).slice(0, 300)))
  await p.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(() => {})
  await sleep(1500)
  await p.evaluateOnNewDocument(() => { const f = window.fetch.bind(window)   // never write the owner's live save
    window.fetch = (u, i) => ((i?.method ?? 'GET').toUpperCase() !== 'GET') ? Promise.resolve(new Response('{}', { status: 200 })) : f(u, i)
    navigator.sendBeacon = () => true })
  const shot = async (n: string) => { try { await p.screenshot({ path: `${out}/${n}` }) } catch { /* slow frame */ } }
  const hands = () => p.evaluate(() => (window as any).__openHands?.visible?.() ?? null) as Promise<boolean | null>
  const gun = () => p.evaluate(() => { const g = (window as any).__fpGun; return g ? { shown: g.shown(), key: String(g.key()) } : null }) as Promise<{ shown: boolean; key: string } | null>
  const foot = () => p.evaluate(() => (window as any).__drive?.foot?.()?.mode ?? null) as Promise<string | null>
  const S = () => p.evaluate(() => (window as any).__spine?.state?.() ?? null) as Promise<any>
  // ── (A) a fresh newborn on the spine, at the Station ──
  await p.goto(`${url}/shimmer/open/ather?spine=1&hour=13`, { waitUntil: 'load', timeout: 240000 })
  await dismissStartCard(p).catch(() => false)
  if (await poll(() => p.evaluate(() => !!document.querySelector('[data-panel="birth"]')), 90000)) {
    await sleep(800)
    await p.evaluate(() => { for (const e of document.querySelectorAll<HTMLElement>('button')) if (/^BE BORN/i.test((e.innerText ?? '').trim())) { e.click(); break } })
    await poll(() => p.evaluate(() => !!document.querySelector('[data-creator-done]')), 45000)
    await p.evaluate(() => (document.querySelector('[data-creator-done]') as HTMLElement | null)?.click()); await passBirthKit(p, 15000)
  }
  ok(await poll(async () => /\/shimmer\/open\/continent/.test(p.url()), 120000), `newborn on the spine is sent to the continent (${p.url()})`)
  await p.waitForFunction(() => !!(window as any).__drive && !!(window as any).__spine, { timeout: 240000 }).catch(() => {})
  await dismissStartCard(p).catch(() => false)
  ok(await poll(async () => (await foot()) === 'foot', 30000), `on foot at the Station (mode ${await foot()}, act ${(await S())?.act})`)
  ok(await poll(async () => (await hands()) === true, 30000), `the hands are drawn on the continent (__openHands.visible ${await hands()})`)
  await sleep(1500); await shot('a-station-hands.png')
  // ── M421 (wired 12-04): the Station's Veyra in Alex's pick B, face to face (door-folk front:station) ──
  const vy = await p.evaluate(() => ((window as any).__doorFolk?.all?.() ?? []).find((t: any) => t.key === 'front:station') ?? null) as { x: number; z: number } | null
  ok(!!vy, `the Station's Veyra stands at her door (${JSON.stringify(vy)})`)
  if (vy) {
    const vout = flag('--vout', 'docs/looks/m421-2026-12-04-wired'); mkdirSync(vout, { recursive: true })
    for (const [n, a] of [['front', 0], ['34', 0.7]] as const) {
      const x = vy.x + Math.sin(a) * 2.6, z = vy.z + Math.cos(a) * 2.6
      await p.evaluate((x, z, yaw) => (window as any).__drive.footTp(x, z, yaw, -0.12), x, z, Math.atan2(-(vy.x - x), -(vy.z - z)))
      await sleep(2500); ok(await p.evaluate(() => ((window as any).__doorFolk?.drawn?.() ?? []).includes('front:station')), `Veyra drawn (${n})`)
      try { await p.screenshot({ path: `${vout}/veyra-${n}.png` }) } catch { /* slow frame */ }
    }
  }
  // ── (B) act 3: the rifle in the loadout, R draws it ──
  await p.goto(`${url}/shimmer/open/ather?spine=1&hour=13&spinejump=3`, { waitUntil: 'load', timeout: 240000 })
  ok(await poll(async () => !p.url().includes('spinejump') && (await S())?.act === 3, 120000), `spinejump=3 (owner): spine act 3 (${JSON.stringify(await S())?.slice(0, 100)})`)
  await p.goto(`${url}/shimmer/open/continent?hour=13`, { waitUntil: 'load', timeout: 240000 })   // act 3 is walked on the continent
  await p.waitForFunction(() => !!(window as any).__drive && !!(window as any).__spine, { timeout: 240000 }).catch(() => {})
  ok((await S())?.act === 3, `act 3 on the continent (${p.url()})`)
  const lo = () => p.evaluate(() => { const k = Object.keys(localStorage).find(x => x.endsWith('open.loadout.v1')); return k ? JSON.parse(localStorage.getItem(k) ?? 'null') : null }) as Promise<any>
  let l = await lo()
  if (l?.primary !== 'charred-rifle') {   // spinejump skips act 2's mailbox: hand the rifle over as the box does (loadout.ts claimKaelsArms)
    console.log(`note: spinejump left the loadout ${JSON.stringify(l)}; giving Kael's rifle as act 2's box does`)
    await p.evaluate(() => { const ks = Object.keys(localStorage), k = ks.find(x => x.endsWith('open.loadout.v1'))
      const pre = ks.map(x => /^(u:[^:]+:)open\./.exec(x)?.[1]).find(Boolean) ?? ''   // the keeper's key prefix (keeper-local keeperKey)
      const v = k ? JSON.parse(localStorage.getItem(k)!) : { v: 1, guns: ['repeater'], primary: null, secondary: 'repeater', vessels: [{ id: 'starter-bracelet', kind: 'bracelet', label: 'Bracelet', word: null }, { id: 'starter-glove', kind: 'glove', label: 'Glove', word: null }], tactical: 'starter-bracelet', signature: 'starter-glove' }   // loadout.ts newLoadout
      localStorage.setItem(k ?? `${pre}open.loadout.v1`, JSON.stringify({ ...v, guns: [...new Set([...(v.guns ?? []), 'charred-rifle', 'repeater'])], primary: 'charred-rifle', kael: true })) })
    await p.reload({ waitUntil: 'load', timeout: 240000 }); l = await lo()
  }
  ok(l?.primary === 'charred-rifle', `the Charred Rifle is the loadout's primary (${l?.primary})`)
  await p.waitForFunction(() => !!(window as any).__drive && !!(window as any).__fpGun, { timeout: 240000 }).catch(() => {})
  await dismissStartCard(p).catch(() => false)
  ok(await poll(async () => (await foot()) === 'foot', 30000), `act 3 on foot (mode ${await foot()})`)
  ok(await poll(async () => (await hands()) === true, 30000), `act 3: hands drawn before the draw (${await hands()})`)
  await p.click('canvas').catch(() => {}); await sleep(400)
  await p.keyboard.down('KeyR'); await sleep(80); await p.keyboard.up('KeyR')
  ok(await poll(async () => { const g = await gun(); return !!g?.shown && /charred/.test(g.key) }, 15000), `R draws the rifle: held in first person (${JSON.stringify(await gun())})`)
  ok((await hands()) === false, `the free mitts hide under the drawn gun (its own mitts hold it) (${await hands()})`)
  await sleep(1200); await shot('b-rifle-held.png')
  // ── (C) Alex 12-04 "hands EVERYWHERE on the continent": OFF the spine (?spine=0 clears the sticky flag), hands + R still draws ──
  await p.goto(`${url}/shimmer/open/continent?spine=0&hour=13`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!(window as any).__drive && !!(window as any).__fpGun, { timeout: 240000 }).catch(() => {})
  await dismissStartCard(p).catch(() => false)
  ok(await p.evaluate(() => localStorage.getItem('open.spine.flag') === null && !/[?&]spine=1/.test(location.search)), `no spine flag on this walk (${p.url()})`)
  // off the spine a load arrives at the wheel (mode drive: no hands there by design); step out beside the courser
  if ((await foot()) !== 'foot') await p.evaluate(() => { const d = (window as any).__drive, c = d.state(); d.footTp(c.x + 2.5, c.z, 0, -0.08) })
  ok(await poll(async () => (await foot()) === 'foot', 30000), `no spine: on foot (mode ${await foot()})`)
  ok(await poll(async () => (await hands()) === true, 30000), `no spine: the hands are drawn on the continent (${await hands()})`)
  await sleep(1000); await shot('c-nospine-hands.png')
  await p.click('canvas').catch(() => {}); await sleep(400)
  await p.keyboard.down('KeyR'); await sleep(80); await p.keyboard.up('KeyR')
  ok(await poll(async () => { const g = await gun(); return !!g?.shown && /charred/.test(g.key) }, 15000), `no spine: R draws the rifle (${JSON.stringify(await gun())})`)
  await sleep(1200); await shot('c-nospine-rifle.png')
  ok(errs.length === 0, `no page errors (${errs.slice(0, 3).join(' | ')})`)
} finally { await br.close() }
console.log(fails ? `${fails} FAIL` : 'ALL PASS'); process.exit(fails ? 1 : 0)
