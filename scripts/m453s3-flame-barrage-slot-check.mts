// BETA M453 s3 FLAME BARRAGE ON A PLAYER'S BAR, on prod (desktop 1280x800). npx tsx scripts/m453s3-flame-barrage-slot-check.mts [--url U] [--shots DIR]
// A = a fresh anonymous TEST keeper (never Alex's save): Star-born, carrying Breeze (Veyra's road), owning a glove written
// Flame Barrage beside the blank starter glove that is worn. In the Wilds (?hollowtest=4, spine=0: M457 sends newborns to the spine):
//   1. the Character tab (P) -> Signature slot -> the Flame Barrage glove is offered and EQUIPPED by a click; the X chip reads it
//   2. RELOAD: the signature slot still holds Flame Barrage (the X chip and the Character tab's vessel card both say so)
//   3. press X (the real bound key, no castNow): a FLOCK fires, >= 5 flame-barrage bolts live at once
//   4. 0 page errors. Shots: a-equipped.jpg, b-after-reload.jpg, c-flock.jpg
// The play3d loadout that DROPPED it on load (cast.ts eligibleMoves lane fence + gems.ts bindLetters) is covered by
// src/app/shimmer/play3d/flame-barrage-slot.test.ts (fails before s3, passes after).
import puppeteer from 'puppeteer-core'
import { mkdirSync } from 'fs'
import { dismissStartCard } from './lib/start-card.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), shots = flag('--shots', 'docs/looks/m453-s3-2026-12-06')
mkdirSync(shots, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms)); let fails = 0
const ok = (c: unknown, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails++ }
const errs: string[] = []
const poll = async (f: () => Promise<boolean>, ms = 60000, every = 300) => { for (const t0 = Date.now(); Date.now() - t0 < ms; await sleep(every)) { if (await f().catch(() => false)) return true } return false }
const br = await puppeteer.launch({ protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser',
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
try {
  const a = await (await br.createBrowserContext()).newPage(); await a.setViewport({ width: 1280, height: 800, deviceScaleFactor: 1 })
  a.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await a.evaluateOnNewDocument('window.__name = (f) => f')
  // seeded ONCE (a reload must read what the game saved, not a re-seed)
  await a.evaluateOnNewDocument(() => {
    if (localStorage.getItem('m453s3:seeded')) return
    localStorage.setItem('m453s3:seeded', '1')
    localStorage.setItem('ather:shimmer:birthRune', 'star')
    localStorage.setItem('ather:shimmer:runes', JSON.stringify(['star', 'breeze']))
    localStorage.setItem('open.loadout.v1', JSON.stringify({ v: 1, guns: ['repeater'], primary: null, secondary: 'repeater', kael: false,
      vessels: [{ id: 'starter-bracelet', kind: 'bracelet', label: 'Bracelet', word: null }, { id: 'starter-glove', kind: 'glove', label: 'Glove', word: null },
        { id: 'glove-fb', kind: 'glove', label: 'Flame Barrage glove', word: 'flame-barrage', tier: 1 }],
      tactical: 'starter-bracelet', signature: 'starter-glove' }))
  })
  const W = `${url}/shimmer/open/ather?hour=13&waymark=greg&hollowtest=4&spine=0`
  const xName = () => a.evaluate(() => ((window as any).__casts?.hud?.() ?? []).find((c: any) => c.key === 'X')?.name ?? null) as Promise<string | null>
  const live = async () => { await dismissStartCard(a).catch(() => {}); return poll(async () => !!(await a.evaluate(() => (window as any).__fight?.bolts && (window as any).__casts?.hud)), 240000) }
  await a.goto(W, { waitUntil: 'load', timeout: 240000 })
  ok(await live(), '0. live in the Wilds')
  await sleep(2500); await a.mouse.click(640, 400); await sleep(600)
  ok((await xName()) === null, `0. before: the worn glove is blank, X holds nothing (${await xName()})`)
  await a.keyboard.press('KeyP')
  ok(await poll(async () => !!(await a.$('[data-slot-id="signature"] button')), 20000), '1. the Character tab is open (P) with a Signature slot')
  await a.click('[data-slot-id="signature"] button'); await sleep(500)
  const offered = await poll(async () => !!(await a.$('[data-slot-id="signature"] [data-option="glove-fb"]')), 10000)
  ok(offered, '1. the Flame Barrage glove is offered in the Signature slot')
  if (offered) await a.click('[data-slot-id="signature"] [data-option="glove-fb"]')
  ok(await poll(async () => (await xName()) === 'Flame Barrage', 10000), `1. EQUIPPED: X reads ${await xName()}`)
  await a.screenshot({ path: `${shots}/a-equipped.jpg`, type: 'jpeg', quality: 85 })
  const saved = await a.evaluate(() => JSON.parse(localStorage.getItem('open.loadout.v1') ?? 'null')?.signature)
  ok(saved === 'glove-fb', `1. the save wears glove-fb (${saved})`)

  await a.reload({ waitUntil: 'load', timeout: 240000 })
  ok(await live(), '2. live again after the reload')
  await sleep(2500); await a.mouse.click(640, 400); await sleep(600)
  ok(await poll(async () => (await xName()) === 'Flame Barrage', 20000), `2. after RELOAD X still reads ${await xName()}`)
  await a.keyboard.press('KeyP')
  const card = await poll(async () => (await a.evaluate(() => document.querySelector('[data-vessel-move="signature"]')?.getAttribute('data-move') ?? '')) === 'flame-barrage', 20000)
  ok(card, '2. the Character tab\'s Signature card is Flame Barrage after the reload')
  await a.screenshot({ path: `${shots}/b-after-reload.jpg`, type: 'jpeg', quality: 85 })
  await a.keyboard.press('Escape'); await sleep(600); await a.mouse.click(640, 400); await sleep(400)

  await a.evaluate(() => (window as any).__casts && ((window as any).__ather?.setMana?.(999)))
  await a.evaluate(() => (window as any).__fight?.boltSpeed?.(8))
  const n0 = await a.evaluate(() => { const b = (window as any).__fight.bolts(); return b.log.length ? b.log[b.log.length - 1].id : -1 }) as number
  let maxLive = 0, shot = false
  for (let tries = 0; tries < 3 && maxLive < 5; tries++) {
    await a.keyboard.down('KeyX'); await sleep(80); await a.keyboard.up('KeyX')
    await poll(async () => {
      const b = await a.evaluate(() => (window as any).__fight.bolts()) as { live: { id: number; move: string }[] }
      const mine = b.live.filter(l => l.move === 'flame-barrage' && l.id > n0); maxLive = Math.max(maxLive, mine.length)
      if (!shot && mine.length >= 4) { shot = true; await a.screenshot({ path: `${shots}/c-flock.jpg`, type: 'jpeg', quality: 85 }) }
      return maxLive >= 5
    }, 6000, 60)
  }
  await a.evaluate(() => (window as any).__fight?.boltSpeed?.(0))
  ok(maxLive >= 5, `3. X fired a FLOCK: ${maxLive} flame-barrage bolts in the air at once (want >= 5)`)
  ok(errs.length === 0, `4. page errors: ${errs.length} ${errs.join(' | ')}`)
} finally { await br.close().catch(() => {}) }
console.log(fails ? `FAIL (${fails})` : 'PASS'); process.exit(fails ? 1 : 0)
