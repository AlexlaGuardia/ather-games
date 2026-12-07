// ── BETA M446 (12-07 sweep): NO PROSPECT VERB WITHOUT THE SPIKE ──
// A newborn (M68 s3a: the spike socket stays empty until Otto lights it) aimed at the Glade's Small Mana Seep saw
// 'Click or E · prospect the Small Mana Seep' and the click did nothing. Now (node-prompt.ts) the prompt is just the node's
// name without the tool. A FRESH keeper, in the real page, non-owner, nothing written server-side:
//   1. born, in the Glade, aimed at the seep: the prompt names it and offers NO prospect verb
//   2. the spike given (the tutorial save marks Otto's gift, the page re-reads its tools): the same aim offers the verb
//   npx tsx scripts/m446-seep-verb-check.mts [--url https://ather.games] [--out docs/looks/m446-seep-2026-12-07]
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
const seep = crystals.find(n => n.kind.startsWith('seep_'))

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
  ok(await poll(() => p.evaluate(() => !!document.querySelector('[data-panel="birth"]')), 90000), '0. the birth gate shows')
  ok(await tapText(p, /^BE BORN/), '0. tapped BE BORN')
  ok(await poll(() => p.evaluate(() => !!document.querySelector('[data-creator-done]')), 45000), '0. the creator follows the birth')
  const done = await p.$('[data-creator-done]'); if (done) await done.click().then(() => passBirthKit(p))
  ok(await poll(async () => (await A(p, 'zone')) === 'glade', 60000), `0. the newborn is in the Glade (zone ${await A(p, 'zone')})`)
  if (!seep) throw new Error('no seep in the Glade layer')
  const sid = `glade:${(seep as { id?: string }).id}:seep_s`
  const tutGifts = () => p.evaluate(() => { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i)!; if (k.includes('open.tutorial.v1')) { try { return JSON.parse(localStorage.getItem(k)!).gifts ?? [] } catch { return null } } } return null }) as Promise<string[] | null>
  const read = async () => {
    let picked = false, line = ''
    for (let i = 0; i < 8 && !(picked && line); i++) {
      await A(p, 'gladeAt', seep.x, seep.z + 3, 0); await sleep(2500)
      await aimAt(p, seep.x, seep.z, 0.3)
      picked = (await p.evaluate(() => (window as any).__ather?.crystal?.()?.id ?? null)) === sid
      line = await p.evaluate(() => ([...document.querySelectorAll('[data-prompt-line]')].map(e => (e as HTMLElement).innerText).find(t => /Small Mana Seep/.test(t))) ?? '')
    }
    return { picked, line }
  }
  // 1 · no spike
  const g0 = await tutGifts(); console.log(`  tutorial gifts: ${JSON.stringify(g0)}`)
  ok(!!g0 && !g0.includes('spike'), '1. the newborn has no spike yet (Otto has not given it)')
  const a = await read()
  ok(a.picked, `1. the crosshair picks the seep (${sid})`)
  ok(/Small Mana Seep/.test(a.line), `1. the prompt names the seep ["${a.line}"]`)
  ok(!!a.line && !/prospect/i.test(a.line) && !/Click or E/.test(a.line), `1. M446: NO prospect verb without the spike ["${a.line}"]`)
  if (out) { mkdirSync(out, { recursive: true }); await p.screenshot({ path: `${out}/a-no-spike-desk.png` }) }
  // 2 · the spike given
  await p.evaluate(() => { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i)!; if (k.includes('open.tutorial.v1')) { const t = JSON.parse(localStorage.getItem(k)!); t.gifts = [...new Set([...(t.gifts ?? []), 'spike'])]; localStorage.setItem(k, JSON.stringify(t)) } } window.dispatchEvent(new Event('open:tools')) })
  await sleep(1500)
  ok(((await tutGifts()) ?? []).includes('spike'), '2. the spike is given (tutorial save)')
  const b = await read()
  ok(b.picked && /prospect/.test(b.line) && /Small Mana Seep/.test(b.line), `2. M446: with the spike the prompt offers the verb ["${b.line}"]`)
  if (out) await p.screenshot({ path: `${out}/b-spike-desk.png` })
  ok(errs.length === 0, `3. 0 page errors${errs.length ? ': ' + errs.join(' | ') : ''}`)
} finally { await br.close() }
console.log(fails ? `FAIL (${fails})` : 'PASS'); process.exit(fails ? 1 : 0)
