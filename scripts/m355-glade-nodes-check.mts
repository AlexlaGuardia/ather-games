// ── BETA M355: THE GLADE'S MINING NODES ARE THE CURRENT SET (Alex 12-01: "a pure mana core node that i thought we shelved") ──
// M281 ruled Pure Mana Core + Ather Crystal have NO node of their own (rare drops from a large seep); the Glade's published v17 still
// stood one of each. A FRESH keeper, in the real page:
//   1. the published Glade layer (GET /shimmer/open/glade-edits) places no node of a NODELESS kind, and every node kind is placeable
//   2. born (BE BORN + Looks good), in the Glade: the nodes the scene draws (window.__gatherNodes.kinds) are all current, none nodeless
//   3. set down by the node row (check-only warp __ather.gladeAt), a shot to LOOK at; 0 page errors
// M355 s2 (Alex 12-01: "swap the Glade's Raw Mana node to a mana seep, match the Wilds"): the layer and the scene stand NO raw node
// and one small mana seep; aimed at, the crosshair picks the seep and the E prompt names it (Small Mana Seep).
//   npx tsx scripts/m355-glade-nodes-check.mts [--url https://ather.games] [--out docs/looks/m355-2026-12-01]
import { mkdirSync } from 'node:fs'
import { aimAt } from './lib/aim.mts'
import puppeteer, { type Page } from 'puppeteer-core'
import { NODELESS, CRYSTAL_KINDS, CRYSTAL_NAME, type CrystalKind } from '../src/app/shimmer/open/ather/prospecting'
import { passBirthKit } from './lib/birth-kit.mts'   // M407: the kit after the look
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', '')
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const CURRENT = CRYSTAL_KINDS.filter(k => !NODELESS.includes(k))
const TREES = ['goldwood', 'shimmeroak', 'starwillow', 'dawnwood', 'tensacia']
// 1 · the published layer
const layer = await (await fetch(`${url}/shimmer/open/glade-edits`, { cache: 'no-store' })).json() as { props?: { k: string; x: number; z: number }[] }
const nodes = (layer.props ?? []).filter(p => p.k.startsWith('node:')).map(p => ({ ...p, kind: p.k.slice(5) }))
const crystals = nodes.filter(n => !TREES.includes(n.kind))
console.log(`  Glade layer nodes: ${nodes.map(n => n.kind).join(', ')}`)
ok(crystals.length > 0, `1. the Glade layer has crystal nodes (${crystals.length})`)
ok(crystals.every(n => !NODELESS.includes(n.kind as CrystalKind)), `1. no nodeless kind (${NODELESS.map(k => CRYSTAL_NAME[k]).join(' / ')}) in the layer: ${crystals.filter(n => NODELESS.includes(n.kind as CrystalKind)).map(n => n.kind).join(',') || 'none'}`)
ok(crystals.every(n => (CURRENT as string[]).includes(n.kind)), `1. every crystal node is a current kind: ${[...new Set(crystals.map(n => n.kind))].join(',')}`)
const seep = crystals.find(n => n.kind.startsWith('seep_'))
ok(!crystals.some(n => n.kind === 'raw') && !!seep && seep.kind === 'seep_s', `1. M355 s2: no Raw Mana node, a small mana seep in its place (${seep?.kind ?? 'none'})`)

const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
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
const A = (p: Page, fn: string, ...args: unknown[]) => p.evaluate((f: string, a: unknown[]) => (window as any).__ather?.[f]?.(...a), fn, args)
try {
  const p = await (await br.createBrowserContext()).newPage()
  await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.goto(`${url}/shimmer/open/ather?hour=13&spine=0`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!(window as any).__ather?.state, { timeout: 240000 })
  // 2 · a fresh keeper in the Glade
  ok(await poll(() => p.evaluate(() => !!document.querySelector('[data-panel="birth"]')), 90000), '2. the birth gate shows')
  ok(await tapText(p, /^BE BORN/), '2. tapped BE BORN')
  ok(await poll(() => p.evaluate(() => !!document.querySelector('[data-creator-done]')), 45000), '2. the creator follows the birth')
  const done = await p.$('[data-creator-done]'); if (done) await done.click().then(() => passBirthKit(p))
  ok(await poll(async () => (await A(p, 'zone')) === 'glade', 60000), `2. the newborn is in the Glade (zone ${await A(p, 'zone')})`)
  ok(await poll(() => p.evaluate(() => Array.isArray((window as any).__gatherNodes?.kinds)), 60000), '2. the Glade draws its nodes (__gatherNodes.kinds)')
  const drawn = await p.evaluate(() => (window as any).__gatherNodes?.kinds ?? []) as string[]
  console.log(`  drawn crystal nodes: ${drawn.join(', ')}`)
  ok(drawn.length > 0 && drawn.every(k => !NODELESS.includes(k as CrystalKind)), `2. no ${NODELESS.map(k => CRYSTAL_NAME[k]).join(' / ')} node is drawn`)
  ok(drawn.every(k => (CURRENT as string[]).includes(k)), `2. every drawn crystal node is a current kind`)
  ok(!drawn.includes('raw') && drawn.includes('seep_s'), `2. M355 s2: the scene draws the small seep, no raw node`)
  if (seep) {   // M355 s2: the seep is a working node: the crosshair picks it, the E prompt names it
    const sid = `glade:${(seep as { id?: string }).id}:seep_s`
    let picked = false, line = ''
    for (let i = 0; i < 8 && !(picked && line); i++) {
      await A(p, 'gladeAt', seep.x, seep.z + 3, 0); await sleep(2500)
      await aimAt(p, seep.x, seep.z, 0.3)
      picked = (await p.evaluate(() => (window as any).__ather?.crystal?.()?.id ?? null)) === sid
      line = await p.evaluate(() => ([...document.querySelectorAll('[data-prompt-line]')].map(e => (e as HTMLElement).innerText).find(t => /Small Mana Seep/.test(t))) ?? '')
    }
    ok(picked, `2. M355 s2: the crosshair picks the seep (${sid})`)
    ok(/Small Mana Seep/.test(line), `2. M355 s2: the E prompt names it ["${line}"]`)
    if (out) { mkdirSync(out, { recursive: true }); await p.screenshot({ path: `${out}/glade-seep-desk.png` }) }
  }
  // 3 · look at the row (south of it, facing north up the row)
  if (crystals.length) {
    const cx = crystals.reduce((s, n) => s + n.x, 0) / crystals.length, cz = crystals.reduce((s, n) => s + n.z, 0) / crystals.length
    await A(p, 'gladeAt', cx, cz + 11, 0); await sleep(4000)
    if (out) { mkdirSync(out, { recursive: true }); await p.screenshot({ path: `${out}/glade-node-row-desk.png` }) }
  }
  ok(errs.length === 0, `3. 0 page errors${errs.length ? ': ' + errs.join(' | ') : ''}`)
} finally { await br.close() }
console.log(fails ? `FAIL (${fails})` : 'PASS'); process.exit(fails ? 1 : 0)
