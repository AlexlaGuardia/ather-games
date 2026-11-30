// ── M325 ROAD SURFACE v2, SEEN + COUNTED (2026-11-30, play / play-M325) ──────────────────────────────────────────────
// The same three views with the flag OFF (today's roads) and ON (?roads=v2): a heartland straight from a driver's height, a
// roundabout from above, a frontier trail. Asserts: with v2 the edge-line strip mesh is present (>= 1 triangle) and with it
// off there is NO road-v2 mesh; 0 page errors. Prints the frame's draw calls at each view both ways (the UHD 630 budget).
//   npx tsx scripts/road-look-check.mts [--url https://ather.games] [--out dir]   (EliteDesk: tools/edesk-check.sh scripts/road-look-check.mts)
import puppeteer from 'puppeteer-core'
import { mkdirSync, readFileSync } from 'fs'
import { heartland, densify, bends } from '../src/app/shimmer/open/shared/road-kit'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', '/tmp/road-look')
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }

// the three spots, from the shipped network (the same file the page loads)
type J = { id: string; x: number; z: number; r: number; y: number; island?: number; arms: { ang: number }[] }
type E = { id: string; kind: string; width: number; pts: [number, number][] }
const net = JSON.parse(readFileSync(new URL('../public/open/continent.json', import.meta.url), 'utf8')).network as { edges: E[]; junctions: J[] }
const farFromPads = (x: number, z: number) => net.junctions.every(j => Math.hypot(x - j.x, z - j.z) > j.r + 60)
function straight(want: (e: E) => boolean) {   // the longest run of straight points on a matching edge, away from junctions
  let best: { x: number; z: number; ang: number; n: number } | null = null
  for (const e of net.edges.filter(want)) {
    const l = densify(e.pts), b = bends(l)
    let run = 0
    for (let k = 0; k < l.length; k++) {
      run = b[k].r > 400 && farFromPads(l[k][0], l[k][1]) ? run + 1 : 0
      if (run > 12 && (!best || run > best.n)) {
        const m = k - Math.floor(run / 2), a = l[m - 2], c = l[m + 2]
        best = { x: l[m][0], z: l[m][1], ang: Math.atan2(c[1] - a[1], c[0] - a[0]), n: run }
      }
    }
  }
  return best
}
const home = straight(e => heartland(e.kind)), front = straight(e => !heartland(e.kind)) ?? (() => { const e = net.edges.find(q => !heartland(q.kind))!; const l = densify(e.pts), m = Math.floor(l.length / 2); return { x: l[m][0], z: l[m][1], ang: Math.atan2(l[m + 1][1] - l[m - 1][1], l[m + 1][0] - l[m - 1][0]), n: 0 } })()
const ra = net.junctions.find(j => j.island)!
if (!home || !ra) throw new Error('no heartland straight / roundabout in the network')
console.log(`  spots: heartland (${home.x.toFixed(0)}, ${home.z.toFixed(0)}) · roundabout ${ra.id} · frontier (${front.x.toFixed(0)}, ${front.z.toFixed(0)})`)

const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'] })
const calls: Record<string, Record<string, number>> = {}
try {
  for (const mode of ['off', 'v2'] as const) {
    const p = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 1280, height: 800 })
    const errs: string[] = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
    await p.evaluateOnNewDocument('window.__name = (f) => f')
    await p.evaluateOnNewDocument(() => localStorage.setItem('ather:shimmer:birthRune', 'star'))
    await p.goto(`${url}/shimmer/open/continent?hour=14${mode === 'v2' ? '&roads=v2' : ''}`, { waitUntil: 'load', timeout: 240000 })
    await p.waitForFunction(() => !!(window as any).__drive?.footTp && !!(window as any).__roads, { timeout: 240000 }); await sleep(4000)
    const hideCard = () => p.evaluate(() => { const hits = [...document.querySelectorAll('div')].filter(d => { const t = d.textContent ?? ''; return /the darter/i.test(t) && /press any key/i.test(t) }); for (const d of hits.filter(d => !hits.some(o => o !== d && d.contains(o)))) (d as HTMLElement).style.visibility = 'hidden'; for (const d of document.querySelectorAll('div')) if (/^click to resume$/i.test((d.textContent ?? '').trim())) (d as HTMLElement).style.visibility = 'hidden' }).catch(() => {})
    calls[mode] = {}
    // camera: (back, up) from the target along -ang, looking at a point `ahead` m on
    const view = async (name: string, x: number, z: number, ang: number, back: number, up: number, ahead: number) => {
      await p.evaluate((a: number, b: number) => (window as any).__drive.footTp(a + 3, b + 3, 0, -0.3), x, z); await sleep(3000)
      const gy = await p.evaluate((a: number, b: number) => (window as any).__drive.ground(a, b) as number, x, z)
      const c = Math.cos(ang), s = Math.sin(ang)
      await p.evaluate((q: number[]) => (window as any).__drive.shot(q), [x - c * back, gy + up, z - s * back, x + c * ahead, gy, z + s * ahead]); await sleep(2500)
      await hideCard(); await p.screenshot({ path: `${out}/${name}-${mode}.png` })
      calls[mode][name] = (await p.evaluate(() => (window as any).__roads.frame().calls)) as number
      await p.evaluate(() => (window as any).__drive.shot(null))
    }
    await view('a-heartland-straight', home.x, home.z, home.ang, 8, 2.4, 30)
    await view('b-roundabout', ra.x, ra.z, (ra.arms[0]?.ang ?? 0) + Math.PI + 0.5, 34, 30, 0)
    await view('c-frontier-trail', front.x, front.z, front.ang, 9, 3, 25)
    const meshes = (await p.evaluate(() => (window as any).__roads.meshes())) as Record<string, number>
    console.log(`  ${mode}: road-v2 meshes ${JSON.stringify(meshes)} · draw calls ${JSON.stringify(calls[mode])}`)
    if (mode === 'v2') ok((meshes['road-v2:edge-lines'] ?? 0) >= 1, `v2: edge-line strip mesh present (${meshes['road-v2:edge-lines'] ?? 0} tris)`)
    else ok(Object.keys(meshes).length === 0, `off: no road-v2 mesh (${Object.keys(meshes).length})`)
    ok(errs.length === 0, `${mode}: 0 page errors${errs.length ? ': ' + errs.join(' | ') : ''}`)
    await p.close()
  }
} finally { await br.close() }
console.log(`  shots in ${out}`)
console.log(fails ? `FAIL ${fails}` : 'PASS road-look-check')
process.exit(fails ? 1 : 0)
