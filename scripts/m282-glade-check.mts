// BETA M282 s1+s2 on prod, 390x844, a FRESH keeper (keyless). npx tsx scripts/m282-glade-check.mts [--url ...] [--out ...]
//   s1 PLOT GROWTH: the Glade's four gardens open at four distinct sizes, Greg > Otto > Tess > Bonn (window.__gladeGrowth, the
//     drawn owned sets: 225 / 121 / 49 / 9 squares). A shot of the Glade from above.
//   s2 THE GRIMOIRE BEAT: Beat 1's Spirits? is .1, .2, .6 (no grimoire, no retired line). The save is walked to the fold beat
//     (m71-fold-check's way), grey granted, Greg folds the garden; "And then?" on his done line runs greg.grimoire.1-4 in order
//     (signed, word for word); on .2 the first-time arrow is SHOWN over the talk, pinned, pointing at the hotbar slot that holds
//     the Grimoire Pedestal; after .4 "And then?" runs on into the seed bag (M282 s3; it was "To my garden" before s3). The
//     retired b1 lines never appear.
//   0 page errors.
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
import { dismissStartCard } from './lib/start-card.mts'
import { FOLD_TEXT } from '../src/app/shimmer/open/ather/garden-fold'
import { ANSWERS } from '../src/app/shimmer/open/ather/greg-talk'
import { GLADE_LINES } from '../src/app/shimmer/open/ather/glade-tutorial-lines'
import { passBirthKit } from './lib/birth-kit.mts'   // M407: the kit after the look

const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), out = flag('--out', 'docs/looks/m282-2026-11-29')
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const L = (id: string) => { const l = GLADE_LINES[id]; if (!l) throw new Error(`no line ${id}`); return l.text }
const RETIRED = ['This is a grimoire. I keep trying to grow what we know of them with it.', 'But there is always something getting in the way of my research.', 'Meet a spirit and it goes in there. Mind yourself in the Wilds, though.']
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'] })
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

try {
  const p: Page = await (await br.createBrowserContext()).newPage()
  await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', e => { errs.push(String(e).slice(0, 200)); console.log('PAGEERROR', String((e as Error).stack ?? e).slice(0, 900)) })
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  const A = (fn: string, ...args: unknown[]) => p.evaluate((f: string, a: unknown[]) => (window as any).__ather?.[f]?.(...a), fn, args)
  const bubble = () => p.evaluate(() => { const b = document.querySelector('[data-talk-bubble]'); if (!b) return null; const sc = b.querySelector('[data-talk-scene]')?.textContent ?? ''; return (b.firstElementChild?.textContent ?? '').slice(sc.length) }) as Promise<string | null>
  const scene = () => p.evaluate(() => document.querySelector('[data-talk-bubble] [data-talk-scene]')?.textContent ?? '') as Promise<string>
  const opts = () => p.evaluate(() => [...document.querySelectorAll<HTMLElement>('[data-talk-option]')].map(e => (e.textContent ?? '').replace(/^›/, '').replace(/short$/i, '').trim())) as Promise<string[]>
  const pick = async (label: string) => { const r = await p.evaluate((l: string) => { const b = [...document.querySelectorAll<HTMLButtonElement>('[data-talk-option]')].find(e => (e.textContent ?? '').includes(l)); b?.click(); return !!b }, label); await sleep(800); return r }
  const store = (suffix: string) => p.evaluate((s: string) => { const k = Object.keys(localStorage).find(x => x.endsWith(s)); return k ? JSON.parse(localStorage.getItem(k) ?? 'null') : null }, suffix) as Promise<any>
  const greg = async () => { await A('open', 'greg'); await poll(async () => !!(await bubble()), 10000); await sleep(400); return { line: (await bubble()) ?? '', opts: await opts() } }
  const closeTalk = async () => { await p.keyboard.press('Escape'); await sleep(500); if (await p.$('[data-talk-choices]')) { await pick(ANSWERS.bye); await sleep(500) } }
  const said: string[] = []
  const hear = async () => { await poll(async () => !!(await bubble()), 6000); const l = (await bubble()) ?? ''; said.push(l); return l }

  await p.goto(`${url}/shimmer/open/ather?hour=13&spine=0`   /* M457: newborns start on the spine; ?spine=0 = the explicit off (this check tests the old Glade opening) */, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!(window as any).__ather?.state, { timeout: 240000 })
  ok(await poll(() => p.evaluate(() => !!document.querySelector('[data-panel="birth"]')), 90000), 'fresh profile: the birth gate')
  await tapText(p, /^BE BORN/)
  ok(await poll(() => p.evaluate(() => !!document.querySelector('[data-creator-done]')), 45000), 'the creator')
  await (await p.$('[data-creator-done]'))?.click().then(() => passBirthKit(p))
  await sleep(1500); try { await dismissStartCard(p) } catch (e) { console.log('start card:', String(e).slice(0, 120)) }
  ok(await poll(async () => (await A('zone')) === 'glade', 60000), `born in the Glade (zone ${await A('zone')})`)
  await sleep(3000)

  // ── s1 · plot growth ──
  await poll(() => p.evaluate(() => !!(window as any).__gladeGrowth), 20000)
  const gr = await p.evaluate(() => (window as any).__gladeGrowth ?? null) as Record<string, number> | null
  const sz = gr ? [gr.greg, gr.otto, gr.tess, gr.bonn] : []
  ok(!!gr && sz[0] > sz[1] && sz[1] > sz[2] && sz[2] > sz[3] && new Set(sz).size === 4, `s1: four distinct open sizes, Greg > Otto > Tess > Bonn (${JSON.stringify(gr)})`)
  ok(sz.join() === '225,121,49,9', `s1: Greg fully open (225), Otto ring 2 (121), Tess ring 1 (49), Bonn the starter (9): ${sz.join()}`)
  await p.screenshot({ path: `${out}/s1-glade-390.png` })

  // ── s2a · Beat 1's Spirits? hands no grimoire and says no retired line ──
  let g = await greg(); said.push(g.line)
  for (let k = 0; k < 8 && !(await opts()).includes(L('greg.b1.choice.b')); k++) { await pick(ANSWERS.more); await hear() }
  ok(await pick(L('greg.b1.choice.b')), 'Spirits? offered and picked')
  const sp = [await hear()]
  for (let k = 0; k < 6 && (await opts()).includes(ANSWERS.more) && !(await opts()).includes(L('greg.b1.choice.a')); k++) { await pick(ANSWERS.more); const l = await hear(); if (l === L('greg.b1.hub.back')) break; sp.push(l) }
  ok(sp.join('|') === [L('greg.b1.spirits.1'), L('greg.b1.spirits.2'), L('greg.b1.spirits.6')].join('|'), `s2: Spirits? = .1, .2, .6 (${sp.map(s => s.slice(0, 24)).join(' | ')})`)
  ok(!((await store('open.tutorial.v1'))?.gifts ?? []).includes('grimoire'), 's2: Spirits? hands no grimoire now')
  await closeTalk()

  // ── s2b · the fold, then the grimoire beat ──
  await p.evaluate(() => { const k = Object.keys(localStorage).find(x => x.endsWith('open.tutorial.v1'))!; const o = JSON.parse(localStorage.getItem(k)!); Object.assign(o, { greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], b2: 'accepted', m70: 'thanked', fs: 'done' }); localStorage.setItem(k, JSON.stringify(o)) })
  await A('resetGarden'); await sleep(300); await A('grant', 130); await sleep(500)
  g = await greg()
  ok(g.opts.includes(FOLD_TEXT.ask), `the fold offered (${g.line.slice(0, 40)} / ${g.opts.join(' / ')})`)
  await pick(FOLD_TEXT.ask)
  ok(await poll(async () => ((await bubble()) ?? '') === FOLD_TEXT.done, 8000), 'the fold goes through: the garden opens')
  ok((await store('open.tutorial.v1'))?.folded === true, 'folded saved')
  const o0 = await opts()
  ok(o0.join() === ANSWERS.more, `the done line chains on ("${o0.join(' / ')}"), no "To my garden" yet`)
  await pick(ANSWERS.more)
  const g1 = await hear()
  ok(g1 === L('greg.grimoire.1'), `grimoire.1 first in the chain: "${g1}"`)
  ok((await scene()).includes(L('greg.grimoire.scene')), `.1 carries the moved [SCENE] ("${(await scene()).slice(0, 50)}")`)
  await pick(ANSWERS.more)
  const g2 = await hear()
  ok(g2 === L('greg.grimoire.2'), `grimoire.2: "${g2}"`)
  ok(await poll(() => p.evaluate(() => !!(window as any).__arrow?.shown && !!document.querySelector('[data-hud="first-arrow"]')), 6000), 'on .2 the first-time arrow is SHOWN over the talk')
  const ar = await p.evaluate(() => { const a = (window as any).__arrow, el = document.querySelector('[data-hud="first-arrow"]')?.getBoundingClientRect(), sl = a ? document.querySelector(`[data-hud="hotbar"] [aria-label="slot ${a.slot + 1}"]`)?.getBoundingClientRect() : null; return { id: a?.id, slot: a?.slot, pinned: a?.pinned, ax: el ? el.x + el.width / 2 : null, abottom: el ? el.bottom : null, atop: el ? el.top : null, sx: sl ? sl.x + sl.width / 2 : null, stop: sl ? sl.top : null, sbottom: sl ? sl.bottom : null, up: !!document.querySelector('[data-hud="first-arrow"] svg.first-arrow-up') } }) as any
  const inv = await store('open.inv.v1'), inSlot = inv?.slots?.[ar.slot]?.id
  ok(ar.id === 'grimoire' && ar.pinned === true, `the arrow is the grimoire's, pinned by the line (${JSON.stringify({ id: ar.id, pinned: ar.pinned })})`)
  ok(inSlot === 'grimoire_pedestal', `it points at hotbar slot ${ar.slot + 1}, which holds the Grimoire Pedestal (${inSlot})`)
  // 11-30 sweep (M305 desktop only): the desktop hotbar is TOP-left (game-hud.tsx layout), so the arrow hangs UNDER its slot pointing up
  // (first-arrow-up); 'over the slot pointing down' was the phone's bottom bar
  ok(ar.ax !== null && ar.sx !== null && Math.abs(ar.ax - ar.sx) < 4 && ar.atop >= ar.sbottom - 1 && ar.up, `the arrow sits under that slot, pointing up at it (arrow x ${ar.ax?.toFixed(1)} / slot x ${ar.sx?.toFixed(1)}, arrow top ${ar.atop?.toFixed(0)} >= slot bottom ${ar.sbottom?.toFixed(0)}, up ${ar.up})`)
  await p.screenshot({ path: `${out}/s2-grimoire2-arrow-390.png` })
  await pick(ANSWERS.more)
  const g3 = await hear()
  ok(g3 === L('greg.grimoire.3'), `grimoire.3: "${g3.slice(0, 50)}"`)
  ok(await poll(() => p.evaluate(() => !(window as any).__arrow?.pinned), 3000), 'off .2 the pin lets go')
  await pick(ANSWERS.more)
  const g4 = await hear()
  ok(g4 === L('greg.grimoire.4'), `grimoire.4: "${g4}"`)
  const o4 = await opts()
  // M282 s3 (meaning moved): the s3 hook is filled: .4 runs on into Greg's seed bag (scripts/m282-seeds-check.mts walks it)
  ok(o4.join() === ANSWERS.more, `after .4 the answer is "And then?" into the seed bag (s3): ${o4.join(' / ')}`)
  const t = await store('open.tutorial.v1')
  ok((t?.gifts ?? []).includes('grimoire'), 'the grimoire gift is recorded')
  await closeTalk(); await sleep(800)
  g = await greg(); said.push(g.line); await closeTalk()
  ok(g.line !== L('greg.grimoire.1'), `fires once: Greg does not start it again ("${g.line.slice(0, 40)}")`)
  ok(!said.some(s => RETIRED.includes(s)), 'the retired b1 lines never appear')
  ok(errs.length === 0, `0 page errors (${errs.slice(0, 3).join(' | ')})`)
} catch (e) { ok(false, `crashed: ${String(e).slice(0, 300)}`) }
await br.close()
console.log(fails ? `M282 s1+s2: ${fails} FAIL` : 'M282 s1+s2: ALL PASS')
process.exit(fails ? 1 : 0)
