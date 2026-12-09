// BETA M514 s3 (12-09): wilds-release-check --glade reads 4b +26.7% (heap after the give-back vs the boot reading). WHAT is the
// extra? Same keeper as that check's --glade leg (fresh, unfolded: home = the Glade). Snapshots (forced GC, self size by type):
//   boot (where the page lands) · glade0 (home = the Glade, 75 s, NO trip yet) · after (far trip, home, hop back, home 75 s = 4b's reading)
// diffs boot->glade0 (the Glade's own cost) and glade0->after (what the trip left behind).
//   npx tsx scripts/m514-glade-heap-diag.mts [--url https://ather.games] [--top 20]
import puppeteer from 'puppeteer-core'
import { createWriteStream, readFileSync, mkdirSync } from 'fs'
import { WILDS_DIR } from './lib/wilds-data.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), TOP = Number(flag('--top', '20'))
const dir = flag('--out', '/tmp/m514-heap-diag'); mkdirSync(dir, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const tiles = (JSON.parse(readFileSync(WILDS_DIR + 'tiles.json', 'utf8')) as { tiles: { name: string; tx: number; ty: number; nodes: { x: number; z: number; biome: number }[] }[] }).tiles
const greg = tiles.find(t => t.name === 'first-wilds')!
const far = tiles.filter(t => t.nodes.length && Math.max(Math.abs(t.tx - greg.tx), Math.abs(t.ty - greg.ty)) >= 3)
  .sort((a, b) => Math.max(Math.abs(a.tx - greg.tx), Math.abs(a.ty - greg.ty)) - Math.max(Math.abs(b.tx - greg.tx), Math.abs(b.ty - greg.ty)))[0]
const farMark = { kind: 'waymark', w: { id: 'm9-far', tile: far.name, x: far.nodes[0].x, y: 0, z: far.nodes[0].z, biome: far.nodes[0].biome, made: 0 } }
const br = await puppeteer.launch({ protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const p = await br.newPage(); await p.setViewport({ width: 1280, height: 800 })
await p.evaluateOnNewDocument('window.__name = (f) => f')
await p.evaluateOnNewDocument(() => localStorage.setItem('ather:shimmer:birthRune', 'star'))
const errs: string[] = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
const cdp = await p.createCDPSession(); await cdp.send('HeapProfiler.enable')
const A = (fn: string, ...a: unknown[]) => p.evaluate((f: string, args: unknown[]) => (window as any).__ather[f](...args), fn, a)
const hop = async (d: unknown, to: string) => {
  for (let k = 0; k < 10 && (await A('zone')) !== to; k++) {
    await A('travel', d)
    if (await p.waitForFunction((z: string) => (window as any).__ather.zone() === z, { timeout: 60000, polling: 100 }, to).then(() => true).catch(() => false)) break
    await sleep(3000)
  }
  await sleep(4000); return (await A('zone')) === to
}
type Agg = { total: number; byKey: Map<string, { size: number; count: number }>; shaderStr: { size: number; count: number }; programs: number }
const snap = async (label: string): Promise<Agg> => {
  for (let i = 0; i < 3; i++) { await cdp.send('HeapProfiler.collectGarbage'); await sleep(300) }
  const used = (await cdp.send('Runtime.getHeapUsage') as { usedSize: number }).usedSize
  const file = `${dir}/${label}.heapsnapshot`, out = createWriteStream(file)
  const onChunk = (e: { chunk: string }) => out.write(e.chunk)
  cdp.on('HeapProfiler.addHeapSnapshotChunk', onChunk)
  await cdp.send('HeapProfiler.takeHeapSnapshot', { reportProgress: false, captureNumericValue: false } as any)
  cdp.off('HeapProfiler.addHeapSnapshotChunk', onChunk)
  await new Promise<void>(r => out.end(() => r()))
  const s = JSON.parse(readFileSync(file, 'utf8'))
  const f: string[] = s.snapshot.meta.node_fields, types: string[] = s.snapshot.meta.node_types[0], N = f.length
  const iT = f.indexOf('type'), iN = f.indexOf('name'), iS = f.indexOf('self_size'), nodes: number[] = s.nodes, strs: string[] = s.strings
  const agg: Agg = { total: 0, byKey: new Map(), shaderStr: { size: 0, count: 0 }, programs: 0 }
  const SHADER = /gl_Position|gl_FragColor|SHADER_NAME|precision (highp|mediump) float|#include <|pc_fragColor/
  for (let o = 0; o < nodes.length; o += N) {
    const t = types[nodes[o + iT]], name = strs[nodes[o + iN]] ?? '', size = nodes[o + iS]
    agg.total += size
    const isStr = t === 'string' || t === 'concatenated string' || t === 'sliced string'
    const key = isStr ? '(strings)' : t === 'object' || t === 'native' || t === 'closure' ? `${t}:${name.slice(0, 60)}` : `(${t})${t === 'array' || t === 'hidden' || t === 'code' ? '' : ':' + name.slice(0, 40)}`
    const e = agg.byKey.get(key) ?? { size: 0, count: 0 }; e.size += size; e.count++; agg.byKey.set(key, e)
    if (isStr && size > 200 && SHADER.test(name)) { agg.shaderStr.size += size; agg.shaderStr.count++ }
    if ((t === 'object' || t === 'native') && name === 'WebGLProgram') agg.programs++
  }
  const nTiles = await p.evaluate(() => ((window as any).__ather?.wildsLoaded?.() ?? []).length).catch(() => -1)
  console.log(`snapshot ${label}: Wilds tiles held ${nTiles} · usedSize ${(used / 1048576).toFixed(1)} MB · snapshot self total ${(agg.total / 1048576).toFixed(1)} MB · shader-source strings ${agg.shaderStr.count} = ${(agg.shaderStr.size / 1048576).toFixed(2)} MB · WebGLProgram ${agg.programs}`)
  return agg
}
const diff = (a: Agg, b: Agg, title: string) => {
  const keys = new Set([...a.byKey.keys(), ...b.byKey.keys()])
  const rows = [...keys].map(k => { const x = a.byKey.get(k) ?? { size: 0, count: 0 }, y = b.byKey.get(k) ?? { size: 0, count: 0 }; return { k, d: y.size - x.size, dc: y.count - x.count, y: y.size } })
  rows.sort((r, s) => s.d - r.d)
  console.log(`\n== ${title}: self total ${((b.total - a.total) / 1048576).toFixed(2)} MB · shader-source strings ${((b.shaderStr.size - a.shaderStr.size) / 1048576).toFixed(2)} MB (${b.shaderStr.count - a.shaderStr.count}) · WebGLProgram ${b.programs - a.programs >= 0 ? '+' : ''}${b.programs - a.programs}`)
  for (const r of rows.slice(0, TOP)) console.log(`  ${(r.d / 1048576).toFixed(2).padStart(7)} MB  ${String(r.dc >= 0 ? '+' + r.dc : r.dc).padStart(8)}  ${r.k}`)
}


await p.goto(`${url}/shimmer/open/ather?spine=0&hour=13`, { waitUntil: 'load', timeout: 240000 })
await p.waitForFunction(() => (window as any).__ather?.wildsLoaded?.().length > 0, { timeout: 240000, polling: 1000 })
await sleep(4000)
console.log(`boot zone: ${await A('zone')} · far waymark ${far.name}`)
const boot = await snap('boot')
console.log(`home -> glade: ${await hop({ kind: 'home' }, 'glade')} (zone ${await A('zone')})`); await sleep(75000)
const glade0 = await snap('glade0')
console.log(`far: ${await hop(farMark, 'wilds')}`); await sleep(4000)
console.log(`home: ${await hop({ kind: 'home' }, 'glade')}`); await sleep(20000)
console.log(`far again: ${await hop(farMark, 'wilds')}`)
console.log(`home: ${await hop({ kind: 'home' }, 'glade')}`); await sleep(75000)
const after = await snap('after')
await br.close()
diff(boot, glade0, 'GLADE0 minus BOOT (the Glade itself, no trip)')
diff(glade0, after, 'AFTER minus GLADE0 (what the trips left in the Glade)')
diff(boot, after, 'AFTER minus BOOT (= the 4b reading)')
console.log(`\npage errors: ${errs.length}${errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''}`)
