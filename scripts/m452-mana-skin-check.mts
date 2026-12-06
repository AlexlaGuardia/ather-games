// ── THE MANA SKIN RULE (BETA M452, Alex 12-05; canon athernyx 72588d8) ──────────────────────────────────────────────────────────────
// "While a keeper's mana skin holds it takes 40% off damage from manalic weapons + mana abilities; Hollows have no skin, take full."
// Two keepers in one chord in the Wilds (m451's setup), 1280x800 desktop, non-owner. PROD ONLY. Run on the EliteDesk:
//   tools/edesk-check.sh scripts/m452-mana-skin-check.mts
// ⚠ The open world has NO keeper-vs-keeper damage path today (a round only meets Hollows), so the blows here go through the ONE landing
// point every keeper blow takes (combat.ts hurtKeeper, via the automation-only __fight.blow) carrying a gun / cast SOURCE: exactly
// what a future PvP relay calls (applyNetHurt(c, raw, src)).
// PASS =
//   1. both live in the Wilds, each sees the other
//   2. B holds F (__skin.hold) until its own skin is full
//   3. a Hollow's blow (no source) on B's skin: the skin pays the whole cost (L)
//   4. a manalic gun round (Lance) on B's skin: the skin pays 60% of the same cost (0.6 L), health untouched
//   5. a cast (Meltbore's burn) on B's skin: 60% too
//   6. A has no skin (0): the same Lance round costs A's health 100% (L)
//   7. a Hollow takes a round in full (__fight.hitTest: the live net hit path, 20 -> 20)
//   8. 0 page errors
//   npx tsx scripts/m452-mana-skin-check.mts [--url https://ather.games]
import puppeteer, { type Page } from 'puppeteer-core'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games')
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const errs: string[] = []
const CODE = 'ms' + Math.random().toString(36).slice(2, 8)
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const poll = async (fn: () => Promise<boolean>, ms = 90000, every = 150) => { const t = Date.now(); while (Date.now() - t < ms) { if (await fn().catch(() => false)) return true; await sleep(every) } return false }
const mp = (p: Page, f: string) => p.evaluate((k: string) => (window as any).__mp?.[k]?.(), f)
type B = { hp0: number; hp: number; bubble: number | null; skin0: number; skin: number } | null
const blow = (p: Page, n: number, src?: string) => p.evaluate((n: number, s: string | null) => (window as any).__fight.blow(n, s ?? undefined), n, src ?? null) as Promise<B>
const skin = (p: Page) => p.evaluate(() => (window as any).__skin?.cur?.() ?? -1) as Promise<number>
async function open(tag: string): Promise<Page> {
  const p = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', e => errs.push(`${tag}: ${String(e).slice(0, 180)}`))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument((c: string) => {
    localStorage.setItem('ather:shimmer:birthRune', 'star'); localStorage.setItem('ather:mp:party', c)
    localStorage.setItem('open.loadout.v1', JSON.stringify({ v: 1, guns: ['repeater'], primary: null, secondary: 'repeater', kael: false,
      vessels: [{ id: 'starter-bracelet', kind: 'bracelet', label: 'Bracelet', word: 'Mend' }], tactical: 'starter-bracelet', signature: null }))
  }, CODE)
  return p
}
async function toWilds(p: Page, tag: string) {
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=13&waymark=greg`, { waitUntil: 'load', timeout: 240000 })
  ok(await poll(async () => (await mp(p, 'status')) === 'live' && (await mp(p, 'zone')) === 'open:wilds', 240000, 300), `${tag}: live in the Wilds`)
  await sleep(2000); await p.mouse.click(640, 400); await sleep(600)
  ok(await poll(async () => !!(await p.evaluate(() => !!(window as any).__fight?.blow && !!(window as any).__skin?.hold)), 60000), `${tag}: hooks mounted`)
}
const near = (a: number, b: number, e = 0.51) => Math.abs(a - b) <= e
try {
  const a = await open('A'); await toWilds(a, 'A')
  const b = await open('B'); await toWilds(b, 'B')
  const idA = await a.evaluate(() => localStorage.getItem('ather:mp:id')), idB = await b.evaluate(() => localStorage.getItem('ather:mp:id'))
  ok(await poll(async () => (((await mp(b, 'peers')) ?? []) as { id: string }[]).some(q => q.id === idA), 60000), '1. B sees A')
  ok(await poll(async () => (((await mp(a, 'peers')) ?? []) as { id: string }[]).some(q => q.id === idB), 60000), '1. A sees B')
  // 2 B charges its own skin (B in front: a background tab's frames nearly stop)
  await b.bringToFront(); await sleep(800)
  await b.evaluate(() => (window as any).__skin.hold(true))
  ok(await poll(async () => (await skin(b)) >= 60, 60000, 250), `2. B's skin charged (${await skin(b)})`)
  await b.evaluate(() => (window as any).__skin.hold(false)); await sleep(400)
  // 3 a Hollow blow: full cost off the skin
  const r3 = await blow(b, 10)
  const L = r3 ? r3.skin0 - r3.skin : NaN
  ok(!!r3 && L > 0 && r3.hp === r3.hp0, `3. Hollow blow 10 on skin: skin ${r3?.skin0} -> ${r3?.skin} (cost L = ${L}), health ${r3?.hp0} -> ${r3?.hp}`)
  // 4 a manalic gun round: 60%
  const r4 = await blow(b, 10, 'gun:lance')
  ok(!!r4 && r4.skin0 > 0 && near(r4.skin0 - r4.skin, 0.6 * L, 0.01) && r4.hp === r4.hp0, `4. Lance round 10 on skin: skin ${r4?.skin0} -> ${r4?.skin} = ${r4 ? (r4.skin0 - r4.skin).toFixed(2) : '?'} (60% of ${L} = ${(0.6 * L).toFixed(2)}), health untouched`)
  // 5 a cast: 60%
  const r5 = await blow(b, 10, 'cast:meltbore')
  ok(!!r5 && r5.skin0 > 0 && near(r5.skin0 - r5.skin, 0.6 * L, 0.01), `5. Meltbore burn 10 on skin: ${r5 ? (r5.skin0 - r5.skin).toFixed(2) : '?'} (60%)`)
  // 6 A at 0 skin: the same round, full
  await a.bringToFront(); await sleep(800)
  const r6 = await blow(a, 10, 'gun:lance')
  ok(!!r6 && r6.skin0 === 0 && near(r6.hp0 - r6.hp, L, 0.01), `6. Lance round 10 on A (skin ${r6?.skin0}): health ${r6?.hp0} -> ${r6?.hp} = ${r6 ? r6.hp0 - r6.hp : '?'} (full ${L})`)
  // 7 a Hollow takes a round in full: run 1 met no Hollow near Greg's waymark in 90 s, so a third keeper C (alone, its own chord) loads
  // under ?hollowtest=2 (BETA M361: Hollows stand up around the keeper, nothing pays) and hits one through the live net hit path
  await a.close(); await b.close()
  const cP = await open('C'); await cP.evaluateOnNewDocument(() => localStorage.setItem('ather:mp:party', 'solo' + Math.random().toString(36).slice(2, 8)))
  await cP.goto(`${url}/shimmer/open/ather?spine=0&hour=13&waymark=greg&hollowtest=2`, { waitUntil: 'load', timeout: 240000 })
  await poll(async () => !!(await cP.evaluate(() => !!(window as any).__fight?.ids)), 240000, 500); await sleep(1500); await cP.mouse.click(640, 400)
  let hid: number | null = null
  await poll(async () => { const ids = (await cP.evaluate(() => (window as any).__fight.ids())) as { id: number; hp: number }[]; const h = ids.find(o => o.hp > 25); hid = h ? h.id : null; return hid !== null }, 90000, 500)
  const took = hid === null ? null : await cP.evaluate((id: number) => (window as any).__fight.hitTest(id, 20), hid)
  ok(took === 20 || took === 26, `7. a Hollow takes a 20 round in full (${took}; 26 = a 'vulnerable' Hollow's x1.3)`)
  ok(errs.length === 0, `8. page errors: ${errs.length} ${errs.join(' | ')}`)
} finally { await br.close() }
console.log(fails ? `FAIL (${fails})` : 'ALL PASS'); process.exit(fails ? 1 : 0)
