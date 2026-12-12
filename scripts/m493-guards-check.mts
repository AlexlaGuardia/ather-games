// BETA M493: the Puppet Guard models on the guard bench (/shimmer/dev/guards, owner-gated). Asserts all four glbs load in the browser,
// each has its 'hand-r' socket with a gun on it (the player's own, sigil-free), human height, the suit has its 'wake' clip, the
// figures actually draw (pixels off the backdrop), and 0 page errors. Shoots the look sheet to docs/looks/m493-guards-2026-12-12/:
// the lineup beside a keeper, each figure front / 3/4 / side, each of the Three flaked 50% (the hit tell), a face close-up per figure,
// the suit woken off its stand. s2 shoots to docs/looks/m493-guards-s2-2026-12-12/; s3 (hit-clustered flake) to m493-guards-s3-2026-12-12/:
// each of the Three with 1 / 4 / 10 rounds on its front (addHit), wounds local: --out <dir> to override.
//   npx tsx scripts/m493-guards-check.mts [--url https://ather.games]
import puppeteer from 'puppeteer-core'
import { readFileSync, mkdirSync } from 'node:fs'
const i = process.argv.indexOf('--url'), url = i > 0 ? process.argv[i + 1] : 'https://ather.games'
const o = process.argv.indexOf('--out'), OUT = o > 0 ? process.argv[o + 1] : 'docs/looks/m493-guards-s3-2026-12-12'   // s1: m493-guards-2026-12-12, s2: -s2-
mkdirSync(OUT, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const ownerKey = process.env.OWNER_KEY ?? (() => { try { return /OWNER_KEY=(.+)/.exec(readFileSync('.env', 'utf8'))?.[1]?.trim() } catch { return undefined } })()
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
let fails = 0
const ok = (c: boolean, l: string) => { console.log(`  ${c ? 'ok  ' : 'FAIL'} ${l}`); if (!c) fails++ }
const VIEWS: [string, number][] = [['front', 0], ['34', 0.75], ['side', Math.PI / 2]]
const SHOTS: [string, string][] = [['lineup', ''],
  ...['seren', 'cade', 'wren', 'suit'].flatMap(f => VIEWS.map(([v, y]) => [`${f}-${v}`, `only=${f}&yaw=${y.toFixed(4)}`] as [string, string])),
  // s2 (review 12-12): a 50% flake on EACH of the Three (small ragged chips = damage, not camouflage) + a face close-up per figure
  ...['seren', 'cade', 'wren'].map(f => [`${f}-flake-50`, `only=${f}&yaw=0.75&flake=0.5`] as [string, string]), ['cade-flake-85', 'only=cade&yaw=0.75&flake=0.85'],
  ...['seren', 'cade', 'wren', 'suit'].map(f => [`${f}-face`, `only=${f}&yaw=0&face=1`] as [string, string]), ['suit-woken', 'only=suit&yaw=0.75&wake=1'],
  // s3 (review 12-12: s2's even 50% read as DIGITAL CAMOUFLAGE): the flake clusters round hits. 1 / 4 / 10 rounds on each front
  ...['seren', 'cade', 'wren'].flatMap(f => [1, 4, 10].map(n => [`${f}-hits-${n}`, `only=${f}&yaw=0&hits=${n}`] as [string, string]))]
type Bench = { loaded: number; figs: { id: string; tris: number; socket: boolean; gun: string | null; flake: number; hits: number; coverage: number; clip: string | null; height: number }[] }
try {
  const p = await br.newPage(); await p.setViewport({ width: 1280, height: 800 })
  const errs: string[] = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  if (ownerKey) await p.goto(`${url}/owner?key=${encodeURIComponent(ownerKey)}`, { waitUntil: 'load', timeout: 60000 })
  for (const [name, q] of SHOTS) {
    await p.goto(`${url}/shimmer/dev/guards${q ? '?' + q : ''}`, { waitUntil: 'load', timeout: 180000 })
    const t = Date.now(); let b: Bench | null = null
    while (Date.now() - t < 120000) { b = await p.evaluate(() => (window as any).__guardsBench ?? null).catch(() => null); if (b && b.loaded === 4) break; await sleep(500) }
    await sleep(2500)
    // pixels off the backdrop in the middle of the canvas = something drew
    const drawn = await p.evaluate(() => {
      const c = document.querySelector('[data-bench="guards"] canvas') as HTMLCanvasElement | null; if (!c) return -1
      const k = document.createElement('canvas'); k.width = 200; k.height = 200; const x = k.getContext('2d')!
      x.drawImage(c, c.width * 0.3, c.height * 0.15, c.width * 0.4, c.height * 0.7, 0, 0, 200, 200)
      // the floor's lit colour, sampled at the canvas's bottom-left corner (nothing stands there); a pixel counts when it is
      // neither the sky backdrop nor the floor, so the floor plane alone reads ~0
      const f = document.createElement('canvas'); f.width = f.height = 1; const fx = f.getContext('2d')!
      fx.drawImage(c, c.width * 0.02, c.height * 0.96, 2, 2, 0, 0, 1, 1); const fl = fx.getImageData(0, 0, 1, 1).data
      const d = x.getImageData(0, 0, 200, 200).data; let n = 0
      for (let j = 0; j < d.length; j += 4) if (Math.abs(d[j] - 0xcf) + Math.abs(d[j + 1] - 0xd6) + Math.abs(d[j + 2] - 0xdf) > 40
        && Math.abs(d[j] - fl[0]) + Math.abs(d[j + 1] - fl[1]) + Math.abs(d[j + 2] - fl[2]) > 40) n++
      return n / 40000
    })
    await p.screenshot({ path: `${OUT}/${name}.jpg`, type: 'jpeg', quality: 85 })
    ok(!!b && b.loaded === 4 && drawn > 0.03, `${name}: 4 glbs loaded, figure drawn (${(drawn * 100).toFixed(1)}% of the middle off the backdrop)`)
    if (name === 'lineup' && b) {
      for (const f of b.figs) {
        ok(f.socket && !!f.gun, `${f.id}: hand-r socket holds ${f.gun}`)
        ok(f.height > 1.5 && f.height < 2.2, `${f.id}: height ${f.height} m (keeper 1.80; the suit's includes its stand + gun)`)
        console.log(`       ${f.id}: ${f.tris} tris dressed (ink incl.)`)
      }
      ok(b.figs.find(f => f.id === 'suit')?.clip === 'wake', 'suit: wake clip present')
      const calls = await p.evaluate(() => (window as any).__guardsBench.calls())
      console.log(`       draw calls, whole bench incl. keeper + floor: ${calls}`)
    }
    const hm = /-hits-(\d+)$/.exec(name)
    if (hm && b) {   // the wounds landed through addHit(worldPoint) on the three, local: coverage grows with the rounds, far under the cap
      const n = +hm[1], three = b.figs.filter(f => f.id !== 'suit')
      ok(three.every(f => f.hits === n && f.coverage > 0.005 * n && f.coverage < 0.06 * n + 0.02), `${name}: ${n} wounds on each of the Three (coverage ${three.map(f => (f.coverage * 100).toFixed(1) + '%').join(' ')})`)
    }
    if (name.includes('flake') && b) ok(b.figs.filter(f => f.id !== 'suit').every(f => f.flake > 0.4), `${name}: flake set on the Three (${b.figs.map(f => f.flake).join(',')})`)
  }
  ok(errs.length === 0, `page errors: ${errs.length} ${errs.join(' | ')}`)
} finally { await br.close() }
console.log(fails ? `FAIL (${fails})` : 'ALL PASS'); process.exit(fails ? 1 : 0)
