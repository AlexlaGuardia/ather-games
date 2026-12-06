// ── BETA M361 no-farm: ?hollowtest=N is a PLAIN public URL flag (a stress harness: keeper held at 1e6 hp, N Hollows kept round her),
// so it must PAY NOTHING. Non-owner, 1280x800, /shimmer/open/ather?hour=13&waymark=greg. Wilds = EliteDesk only:
//   tools/edesk-check.sh scripts/m361-nofarm-check.mts [--url https://ather.games]
// Leg A (?hollowtest=12): kill Hollows two ways, (1) the sim's own sweep (hp -> 0 between steps, the cast/burn path) and (2) real gunfire
//   (R to draw, click, hold the trigger aimed at the nearest). Assert: kills happened (refills), drops on the ground stay 0 the whole
//   time, the garden save (grey matter) and the spirit-stats save are byte-identical before vs after, mana not raised by the kills
//   (leg 1 shoots nothing: mana identical), no save POST in the window. Gunfire: the aimed-at Hollow is set to 1 hp so a round kills it
//   (the round kill path; swiftshader's sim is too slow to grind a 10/3x body down in 25 s).
// Leg B (no flag, the control): kill today's strays by the same sweep: drops > 0, and carried to the keeper they change the garden save
//   (the instruments CAN see a drop and a grant).
import puppeteer from 'puppeteer-core'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, '')
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails++ }
const errs: string[] = []

async function open(q: string) {
  const br = await puppeteer.launch({ protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser',
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
  const p = await br.newPage(); await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', e => errs.push(`${q} ${String(e).slice(0, 200)}`))
  const posts: string[] = []
  p.on('request', r => { if (r.method() !== 'GET') posts.push(`${r.method()} ${r.url().replace(url, '')}`) })
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument(() => { localStorage.setItem('ather:shimmer:birthRune', 'star') })
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=13&waymark=greg${q}`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => (window as any).__ather?.zone?.() === 'wilds', { timeout: 240000 })
  return { br, p, posts }
}
type P = Awaited<ReturnType<typeof open>>['p']
const nudge = (p: P) => p.evaluate(() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'F13', code: 'F13' }))).catch(() => {})
// the saves a kill could touch: the garden (grey matter) and the spirit growth book, as raw strings
const saves = (p: P) => p.evaluate(() => { const o: Record<string, string> = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i)!; if (/garden\.v1|spiritStats/.test(k)) o[k] = localStorage.getItem(k)! } return o })
const read = (p: P) => p.evaluate(() => { const A = (window as any).__ather, C = A.combat(); return { live: C.hollows.length, drops: C.drops.length, mana: C.mana?.cur ?? null, spawned: A.hollowTest?.()?.spawned ?? 0, hp: C.keeper.hp } })
// the sweep kill: up to k live Hollows taken to 0 between steps (the sim's own "dies outside a step" path: event + drop when it pays)
const sweep = (p: P, k: number) => p.evaluate((k: number) => { const C = (window as any).__ather.combat(); let n = 0; for (const h of C.hollows) if (n < k && h.hp > 0) { h.hp = 0; n++ } return n }, k)

{ // ── Leg A: under the flag
  const { br, p, posts } = await open('&hollowtest=12')
  try {
    const t0 = Date.now(); let r = await read(p)
    while (Date.now() - t0 < 90000 && r.live < 12) { await nudge(p); await sleep(1500); r = await read(p) }
    ok(r.live >= 12, `A: the flag holds N (${r.live} live)`)
    await sleep(3000)
    const s0 = await saves(p), r0 = await read(p), post0 = posts.length
    console.log(`A before: ${JSON.stringify(r0)} saves ${Object.keys(s0).join(',') || '(none)'}`)
    let maxDrops = 0, killed = 0
    for (let i = 0; i < 6; i++) { killed += await sweep(p, 2); for (let f = 0; f < 4; f++) { await nudge(p); await sleep(500); maxDrops = Math.max(maxDrops, (await read(p)).drops) } }
    await sleep(4000)
    const r1 = await read(p), s1 = await saves(p)
    console.log(`A after sweep: ${JSON.stringify(r1)} killed ${killed}`)
    ok(killed >= 6 && r1.spawned - r0.spawned >= 6, `A1 sweep: ${killed} Hollows killed, ${r1.spawned - r0.spawned} refilled`)
    ok(maxDrops === 0 && r1.drops === 0, `A1 sweep: no grey matter on the ground (max ${maxDrops})`)
    ok(JSON.stringify(s0) === JSON.stringify(s1), 'A1 sweep: garden + spirit-stats saves byte-identical')
    ok(r1.mana === r0.mana, `A1 sweep: mana unchanged (${r0.mana} -> ${r1.mana})`)
    // A2: real gunfire
    const cv = await p.$('canvas'), bx = await cv?.boundingBox(); if (bx) await p.mouse.click(bx.x + bx.width / 2, bx.y + bx.height / 2)
    await sleep(500); for (let t = 0; t < 3; t++) { await p.keyboard.down('KeyR'); await sleep(120); await p.keyboard.up('KeyR'); await sleep(900); const k = await p.evaluate(() => (window as any).__ather.stance?.()?.kind); if (k && k !== 'stowed') break }
    const g0 = await read(p); let gMax = 0
    await p.mouse.down()
    const tEnd = Date.now() + 25000
    while (Date.now() < tEnd) {
      await nudge(p)
      await p.evaluate(() => { const A = (window as any).__ather, st = A.state(), hs = A.combat().hollows as { x: number; y: number; z: number }[]
        let b: { x: number; y: number; z: number } | null = null, bd = 1e9
        for (const h of hs) { const d = Math.hypot(h.x - st.px, h.z - st.pz); if (d < bd) { bd = d; b = h } }
        if (b) { (b as { hp: number }).hp = Math.min((b as { hp: number }).hp, 1)   // one round kills it: the ROUND kill path, inside the step
          const dx = b.x - st.px, dz = b.z - st.pz, dy = b.y + 0.9 - (st.py + 1.6); A.look(Math.atan2(-dx, -dz), Math.atan2(dy, Math.hypot(dx, dz))) } })
      const k = await p.evaluate(() => (window as any).__ather.combat().keeper as { ammo: number; reloading: number })
      if (k.ammo <= 0 && k.reloading <= 0) await p.keyboard.press('KeyE')
      gMax = Math.max(gMax, (await read(p)).drops)
      await sleep(300)
    }
    await p.mouse.up(); await sleep(3000)
    const g1 = await read(p), s2 = await saves(p)
    console.log(`A after gunfire: ${JSON.stringify(g1)}`)
    ok(g1.spawned - g0.spawned >= 1, `A2 gunfire: ${g1.spawned - g0.spawned} Hollow(s) shot dead by a round (refills; swiftshader fires slowly, 1 proves the path)`)
    ok(gMax === 0 && g1.drops === 0, `A2 gunfire: no grey matter on the ground (max ${gMax})`)
    ok(JSON.stringify(s0) === JSON.stringify(s2), 'A2 gunfire: garden + spirit-stats saves byte-identical')
    ok(g1.mana === null || g0.mana === null || g1.mana <= g0.mana, `A2 gunfire: mana not raised (${g0.mana} -> ${g1.mana}; reloads spend)`)
    const w = posts.slice(post0).filter(s => /save|keeper|garden|cloud/i.test(s))
    ok(w.length === 0, `A: no save POST in the fight window (${posts.length - post0} non-GET requests: ${JSON.stringify(posts.slice(post0).slice(0, 6))})`)
  } catch (e) { fails++; console.log(`FAIL A threw ${String(e).slice(0, 300)}`) } finally { await br.close() }
}
{ // ── Leg B: no flag, the control (the sweep kill DOES drop grey matter)
  const { br, p } = await open('')
  try {
    const t0 = Date.now(); let r = await read(p)
    while (Date.now() - t0 < 90000 && r.live < 1) { await nudge(p); await sleep(1500); r = await read(p) }
    const killed = await sweep(p, 3); let maxDrops = 0
    for (let f = 0; f < 6; f++) { await sleep(300); maxDrops = Math.max(maxDrops, (await read(p)).drops) }
    ok(killed >= 1 && maxDrops >= 1, `B (no flag): ${killed} strays killed -> ${maxDrops} grey matter dropped (the check can see a drop)`)
    // and the save instrument sees a pickup: the drops carried to the keeper's feet -> the garden save (grey matter) changes
    const s0 = await saves(p)
    for (let f = 0; f < 12; f++) { await p.evaluate(() => { const A = (window as any).__ather, st = A.state(); for (const d of A.combat().drops) { d.x = st.px; d.z = st.pz; d.age = 1 } }); await nudge(p); await sleep(500) }
    const s1 = await saves(p)
    ok(JSON.stringify(s0) !== JSON.stringify(s1), `B (no flag): a pickup changes the garden save (the save diff can see a grant): ${Object.keys(s1).join(',')}`)
  } catch (e) { fails++; console.log(`FAIL B threw ${String(e).slice(0, 300)}`) } finally { await br.close() }
}
if (errs.length) console.log('page errors:', JSON.stringify(errs.slice(0, 6), null, 1))
console.log(fails ? `M361 no-farm: ${fails} FAIL` : 'M361 no-farm: ALL PASS')
process.exit(fails ? 1 : 0)
