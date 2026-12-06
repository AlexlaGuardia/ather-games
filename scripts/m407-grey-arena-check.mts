// ── M407 s3 GREY ARENA, on the live page at 1280 (play lane 12-03) ───────────────────────────────────────────────────────
// A fresh profile: the wheel to BARRIER (ArrowUp from Star), BE BORN, Looks good, then the KIT: the glove row offers Grey Arena;
// pick it, Ready. Then the Wilds (?waymark=greg&hollowtest=4: the existing M361 harness, keeper cannot go down): wait for a Hollow
// inside cast reach, aim at its feet, press X. A grey dome stands (~10 s); the Hollow inside is slowed + vulnerable; a 10 hit on it
// costs 13 through the live hit path (one outside costs 10); after the dome ends it is back to normal. 0 page errors.
// Runs on the EliteDesk (the Wilds never render in the box browser): tools/edesk-check.sh scripts/m407-grey-arena-check.mts
// M407 s4 adds 5b / 8b: the dome also draws from the move-shape layer (keeper:grey-arena's saved dome) at the hold radius.
//   npx tsx scripts/m407-grey-arena-check.mts [--url https://ather.games] [--out docs/looks/m407-s3-2026-12-03]
import { mkdirSync } from 'node:fs'
import puppeteer, { type Page } from 'puppeteer-core'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', 'docs/looks/m407-s3-2026-12-03')
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser',
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const errs: string[] = []
const poll = async (f: () => Promise<boolean>, ms = 60000) => { for (let t = 0; t < ms; t += 500) { if (await f().catch(() => false)) return true; await sleep(500) } return false }
const tapText = async (p: Page, re: RegExp) => {
  const box = await p.evaluate((src: string) => {
    const rx = new RegExp(src, 'i'); let best: DOMRect | null = null, area = Infinity
    for (const e of document.querySelectorAll<HTMLElement>('button, a, [role="button"], div, span')) {
      const t = (e.innerText ?? '').trim(); if (!t || !rx.test(t) || t.length > 40) continue
      const r = e.getBoundingClientRect(); if (r.width < 4 || r.height < 4) continue
      if (r.width * r.height < area) { area = r.width * r.height; best = r }
    }
    return best && { x: best.x + best.width / 2, y: best.y + best.height / 2 }
  }, re.source)
  if (!box) return false
  await p.mouse.click(box.x, box.y); return true
}
const ls = (p: Page) => p.evaluate(() => Object.fromEntries(Object.keys(localStorage).map(k => [k, localStorage.getItem(k)])) as Record<string, string>)
const plates = (p: Page) => p.evaluate(() => document.querySelector('[data-hud="casts"]')?.textContent ?? '')
const nudge = (p: Page) => p.evaluate(() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'F13', code: 'F13' }))).catch(() => {})
try {
  mkdirSync(out, { recursive: true })
  const p = await (await br.createBrowserContext()).newPage()
  await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=13`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!(window as any).__ather?.state, { timeout: 240000 })
  ok(await poll(() => p.evaluate(() => !!document.querySelector('[data-panel="birth"]')), 90000), '1. the birth gate shows')
  await sleep(800); await p.keyboard.press('ArrowUp'); await sleep(600)   // the Mana wheel starts on Star; one up is Barrier
  ok(await tapText(p, /^BE BORN/), '1. tapped BE BORN')
  ok(await poll(() => p.evaluate(() => !!document.querySelector('[data-creator-done]')), 45000), '1. the look follows the birth')
  const birth = Object.entries(await ls(p)).find(([k]) => k.endsWith('ather:shimmer:birthRune'))?.[1] ?? ''
  ok(birth === 'barrier', `1. born of Barrier (${birth})`)
  await (await p.$('[data-creator-done]'))?.click()
  ok(await poll(() => p.evaluate(() => !!document.querySelector('[data-panel="birth-kit"]')), 20000), '2. the KIT follows the look')
  const ults = await p.evaluate(() => [...document.querySelectorAll<HTMLElement>('[data-kit-row="ultimate"] [data-kit-move]')].map(e => e.dataset.kitMove!))
  ok(ults.includes('grey-arena'), `2. the glove row offers Grey Arena (${ults})`)
  await p.click('[data-kit-move="grey-arena"]'); await sleep(400)
  ok(await p.evaluate(() => document.querySelector('[data-kit-move="grey-arena"]')?.getAttribute('aria-pressed') === 'true'), '2. picked Grey Arena')
  await p.screenshot({ path: `${out}/a-kit-grey-arena.png` })
  await (await p.$('[data-kit-done]'))?.click()
  ok(await poll(() => p.evaluate(() => !document.querySelector('[data-panel="birth-kit"]')), 15000), '2. Ready closes the kit')
  await sleep(3000)
  // the Wilds, with the M361 harness keeping Hollows round the keeper
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=13&waymark=greg&hollowtest=4`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => (window as any).__ather?.zone?.() === 'wilds', { timeout: 240000 })
  await sleep(4000); await p.mouse.click(640, 400); await sleep(800)
  ok(await poll(async () => (await plates(p)).includes('Grey Arena'), 30000), `3. the X plate names Grey Arena ("${await plates(p)}")`)
  // wait for a Hollow to close inside reach (the cast lands up to 8 m out)
  let tgt: { id: number; d: number; n: number } | null = null
  for (const t0 = Date.now(); Date.now() - t0 < 90000; await sleep(1500)) {
    await nudge(p)
    tgt = await p.evaluate(() => { const A = (window as any).__ather, st = A.state(), hs = A.combat().hollows as { id: number; x: number; z: number; hp: number }[]
      let b: { id: number; d: number; x: number; z: number } | null = null
      for (const h of hs) { const d = Math.hypot(h.x - st.px, h.z - st.pz); if (h.hp > 0 && (!b || d < b.d)) b = { id: h.id, d, x: h.x, z: h.z } }
      if (b && b.d > 7) {   // the harness ring is 14-38 m out: step the keeper (walker tp) to 5 m from the nearest, facing it
        const ux = (st.px - b.x) / b.d, uz = (st.pz - b.z) / b.d
        A.tp(b.x + ux * 5, b.z + uz * 5); return { id: -1, d: b.d, n: hs.length }
      }
      return b && b.d > 2 ? { id: b.id, d: b.d, n: hs.length } : { id: -1, d: b?.d ?? -1, n: hs.length } })
    if (tgt && tgt.id >= 0) break
    console.log(`   waiting: ${tgt?.n} Hollows, nearest ${tgt?.d.toFixed(1)} m`)
  }
  if (tgt && tgt.id < 0) tgt = null
  ok(!!tgt, `4. a Hollow came within reach (${tgt?.d.toFixed(1)} m)`)
  if (tgt) {
    const mana0 = await p.evaluate(() => (window as any).__ather.mana())
    // aim at its feet and cast on X
    // aim from the CAMERA (where the cast's ray starts: __fight.eye) at the Hollow's feet; re-aim until the look has landed
    for (let k = 0; k < 4; k++) {
      await p.evaluate((id: number) => { const A = (window as any).__ather, e = (window as any).__fight.eye(), h = (A.combat().hollows as any[]).find(o => o.id === id)
        const dx = h.x - e.x, dz = h.z - e.z, dy = h.y - e.y; A.look(Math.atan2(-dx, -dz), Math.atan2(dy, Math.hypot(dx, dz))) }, tgt.id)
      await sleep(400)
    }
    await p.keyboard.press('KeyX')
    const dome = await poll(() => p.evaluate(() => ((window as any).__ather.combat().fields ?? []).some((f: any) => f.dome)), 4000)
    const mana1 = await p.evaluate(() => (window as any).__ather.mana())
    ok(dome, `5. X cast Grey Arena: a grey dome stands (mana ${Number(mana0).toFixed(0)} -> ${Number(mana1).toFixed(0)})`)
    const read = () => p.evaluate(() => { const C = (window as any).__ather.combat(), f = (C.fields ?? []).find((x: any) => x.dome)
      return { f: f ? { x: f.x, z: f.z, r: f.r, left: f.until - C.clock, side: f.side, drain: f.drainsRegen } : null,
        hs: (C.hollows as any[]).filter(h => h.hp > 0).map(h => ({ id: h.id, d: f ? Math.hypot(h.x - f.x, h.z - f.z) : 99, slowed: (h.fx?.slowed ?? 0) > 0, vuln: (h.fx?.vulnerable ?? 0) > 0 })) } })
    const r = await read()
    console.log(`   dome ${JSON.stringify(r.f)}`)
    await p.screenshot({ path: `${out}/b-dome.png` })
    ok(!!r.f && r.f.left > 8 && r.f.left <= 10 && r.f.side === 'me' && r.f.drain === true, `5. the dome lasts ~10 s (left ${r.f?.left.toFixed(1)} s), is mine, drains a foe keeper's regen`)
    // M407 s4: the dome ALSO draws from the move-shape layer (move-fx.json keeper:grey-arena, the Move Workbench's saved dome), at the
    // field and at the field's own hold radius (3.5 m = 7 m across)
    const gd = await p.evaluate(() => (window as any).__greyDome?.() ?? null) as { x: number; z: number; r: number; puffs: number; visible: boolean; color: string } | null
    console.log(`   shape dome ${JSON.stringify(gd)}`)
    ok(!!gd && !!r.f && gd.visible && gd.puffs >= 8 && Math.abs(gd.r - r.f.r) < 1e-6 && r.f.r === 3.5 && Math.hypot(gd.x - r.f.x, gd.z - r.f.z) < 0.01,
      `5b. the shape layer draws the saved dome at the field, radius ${gd?.r} = hold ${r.f?.r} (7 m across), ${gd?.puffs} puffs`)
    const inside = r.hs.filter(h => h.d <= (r.f?.r ?? 0) + 0.5), outside = r.hs.filter(h => h.d > (r.f?.r ?? 0) + 1.5)
    ok(inside.length > 0 && inside.every(h => h.slowed && h.vuln), `6. Hollows inside slowed + vulnerable (${JSON.stringify(inside)})`)
    ok(outside.every(h => !h.slowed && !h.vuln), `6. Hollows outside untouched (${outside.length} outside)`)
    if (inside[0]) {
      const cost = await p.evaluate((id: number) => (window as any).__fight.hitTest(id, 10), inside[0].id)
      ok(Math.abs(cost - 13) < 0.01, `7. a 10 hit on the Hollow inside costs ${cost} (x1.3)`)
    }
    if (outside[0]) {
      const cost = await p.evaluate((id: number) => (window as any).__fight.hitTest(id, 10), outside[0].id)
      ok(Math.abs(cost - 10) < 0.01, `7. a 10 hit on a Hollow outside costs ${cost}`)
    }
    // after the dome: back to normal
    // the dome runs on the COMBAT clock (c.clock), which lags the wall clock on a slow software-GL frame: wait on it, up to 240 s (the EliteDesk ran it ~10x slow)
    const c0 = await p.evaluate(() => (window as any).__ather.combat().clock), w0 = Date.now()
    const gone = await poll(async () => { await nudge(p); return p.evaluate(() => !((window as any).__ather.combat().fields ?? []).some((f: any) => f.dome)) }, 240000)
    const c1 = await p.evaluate(() => (window as any).__ather.combat().clock)
    await sleep(1500)
    const after = await read()
    console.log(`   after: combat clock +${(c1 - c0).toFixed(1)} s over ${((Date.now() - w0) / 1000).toFixed(1)} s wall; ${JSON.stringify(after)}`)
    ok(gone && !after.f && after.hs.every(h => !h.slowed && !h.vuln), `8. the dome is gone and no Hollow is still slowed / vulnerable`)
    const gd2 = await p.evaluate(() => (window as any).__greyDome?.() ?? null)
    ok(gd2 === null, `8b. the shape layer's dome ended with the field (${JSON.stringify(gd2)})`)
    await p.screenshot({ path: `${out}/c-after.png` })
  }
  ok(errs.length === 0, `9. page errors: ${errs.length} ${errs.join(' | ')}`)
} finally { await br.close() }
console.log(fails ? `FAIL (${fails})` : 'PASS'); process.exit(fails ? 1 : 0)
