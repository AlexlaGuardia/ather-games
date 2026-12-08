// BETA M70 s2: the SPREAD MAP on prod, 390x844, a FRESH profile. npx tsx scripts/m70-spread-check.mts [--url ...] [--out ...]
// Canon: CANON/game/shimmer-quest-glade-tutorial.md › the spread, as the player sees it (SIGNED). Lines compared with the canon
// file's own text, read here. The opening (born -> the gate) is the s1 check's.
//   1 the fold map's legend reads the three signed words (M235, athernyx 4b5b5d1: Unseen · Hollow ground · Clear); spread.map.first (Chamomile) on the first open, never again
//   5 reload keeps the map's memory (seen areas + the first-look flag); 0 page errors
// M446 s28 (hub call): legs 0, 2, 3, 4 RETIRED: they tested the M121/M235 spread rules M445 replaced (12-05: Wilds start clear, district champions, city creep); m445-districts-check legs a, b, d cover the new rules.
import puppeteer, { type Page } from 'puppeteer-core'
import { gateToWilds, GATE_PROMPT } from './lib/glade-gate.mts'   // M172 + M251 s2: E at the Glade's gate = the fold map's Wilds stop, or (First Steps) straight in
import { mkdirSync, readFileSync } from 'node:fs'
import { passBirthKit } from './lib/birth-kit.mts'   // M407: the kit after the look
import { GLADE_LINES } from '../src/app/shimmer/open/ather/glade-tutorial-lines'
import { LEGEND } from '../src/app/shimmer/open/ather/spread-map'

const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), out = flag('--out', '/tmp/m70s2')
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
// M446 s27: the EliteDesk has no athernyx checkout (EACCES on /root): there the signed lines come from the repo's generated mirror
// glade-tutorial-lines.ts (tools/gen/glade-tutorial-lines.py from the same canon file; spread-map.test holds it to canon word for word).
const CANON_FILE = '/root/athernyx/CANON/game/shimmer-quest-glade-tutorial.md'
let canon: string[] | null = null
try { canon = readFileSync(CANON_FILE, 'utf8').split('\n') } catch { console.log(`   canon file unreadable here: the signed lines from glade-tutorial-lines.ts (the generated mirror)`) }
const L = (id: string) => canon ? canon.find(l => l.startsWith(`- \`${id}\``))!.replace(/^- `[^`]+`\s*(\[[^\]]*\]\s*)?/, '').replace(/^[A-Z]+:\s*/, '') : GLADE_LINES[id]!.text
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'] })
const errs: string[] = []
const poll = async (f: () => Promise<boolean>, ms = 60000) => { for (let t = 0; t < ms; t += 500) { if (await f().catch(() => false)) return true; await sleep(500) } return false }
try {
  const p: Page = await (await br.createBrowserContext()).newPage()
  await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  const A = (fn: string, ...args: unknown[]) => p.evaluate((f: string, a: unknown[]) => (window as any).__ather?.[f]?.(...a), fn, args)
  const tapText = async (re: RegExp) => {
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

  // ── 1 · born -> the Glade -> the gate -> the settlement ──
  await p.goto(`${url}/shimmer/open/ather?hour=13&spine=0`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!(window as any).__ather?.state, { timeout: 240000 })
  ok(await poll(() => p.evaluate(() => !!document.querySelector('[data-panel="birth"]')), 90000), '1. fresh profile: the birth gate')
  await tapText(/^BE BORN/)
  ok(await poll(() => p.evaluate(() => !!document.querySelector('[data-creator-done]')), 45000), '1. the creator')
  await (await p.$('[data-creator-done]'))?.click().then(() => passBirthKit(p))
  ok(await poll(async () => (await A('zone')) === 'glade', 60000), `1. born in the Glade (zone ${await A('zone')})`)
  const gate = { x: -212, z: 212 }, sx = gate.x + 2.4, sz = gate.z - 0.4
  await A('gladeAt', sx, sz, Math.atan2(-(gate.x - sx), -(gate.z - sz)))
  await poll(() => p.evaluate((re: string) => new RegExp(re).test(document.body.innerText), GATE_PROMPT.source), 15000)
  await p.keyboard.press('KeyE'); await gateToWilds(p)   // M446 s27: a newborn's gate (First Steps, M251 s2) walks straight in, no map
  ok(await poll(async () => (await A('zone')) === 'wilds', 120000), `1. through the gate: the Wilds (zone ${await A('zone')})`)
  await sleep(6000)
  const SM = (fn: string, ...a: unknown[]) => p.evaluate((f: string, args: unknown[]) => { const s = (window as any).__spreadMap?.(); return s ? (typeof s[f] === 'function' ? s[f](...args) : s[f]) : null }, fn, a)
  await poll(async () => ((await SM('seen')) as string[] | null)?.length! > 0, 30000)   // the map is up (leg 0's M121 arrival assert retired, M446 s28)
  // ── 1 · the legend + the first look ──
  await A('open', 'gate'); await sleep(1500)
  const legend = await p.evaluate(() => (document.querySelector('[data-spread-legend]') as HTMLElement | null)?.innerText.replace(/\s+/g, ' ').trim() ?? null)
  // M446 s27: the signed legend is M235's three words (spread.map.legend, athernyx 4b5b5d1; the 11-24d four-word one is RETIRED), from the
  // canon file where readable, else spread-map's LEGEND() (lines-batch-24b.test holds it to that canon line word for word)
  const signedLegend = canon ? /`spread\.map\.legend` \[map legend, three states\] ([^*\n]+?) \*\(/.exec(canon.join('\n'))?.[1] : LEGEND().join(' · ')
  ok(!!signedLegend && legend === signedLegend, `1. legend word for word: "${legend}" (signed "${signedLegend}")`)
  const firstSay = `Chamomile: ${L('spread.map.first')}`
  ok(await poll(async () => (await p.evaluate(() => document.body.innerText)).includes(L('spread.map.first')), 6000), `1. spread.map.first on the first open ("${firstSay}")`)
  await p.screenshot({ path: `${out}/s2-1-map-390.png` })
  await p.keyboard.press('Escape'); await sleep(9000)
  await A('open', 'gate'); await sleep(2500)
  ok(!(await p.evaluate(() => document.body.innerText)).includes(L('spread.map.first')) && (await SM('first')) === true, '1. ...and never again')
  await p.keyboard.press('Escape'); await sleep(800)
  // legs 2, 3, 4 RETIRED (M446 s28): M445 replaced the M121/M235 spread rules; m445-districts-check legs a, b, d own them
  const before = { first: await SM('first'), seen: ((await SM('seen')) as string[]).sort().join() }
  // ── 5 · reload ──
  await p.reload({ waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!(window as any).__ather?.state, { timeout: 240000 })
  ok(await poll(async () => (await A('zone')) === 'wilds', 120000), '5. reload: the Wilds')
  await poll(async () => (await SM('seen')) !== null, 60000); await sleep(5000)
  const after = { first: await SM('first'), seen: ((await SM('seen')) as string[]).sort().join() }
  ok(before.first === true && !!before.seen && JSON.stringify(after) === JSON.stringify(before), `5. reload keeps the map's memory (${JSON.stringify(before)} -> ${JSON.stringify(after)})`)
  ok(errs.length === 0, `Z. page errors: ${errs.length} ${errs.slice(0, 3).join(' | ')}`)
} finally { await br.close() }
console.log(fails ? `FAIL (${fails})` : 'PASS'); process.exit(fails ? 1 : 0)
