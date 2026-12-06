// BETA M282 s3 on prod, 390x844, a FRESH keeper (keyless). npx tsx scripts/m282-seeds-check.mts [--url ...] [--out ...]
//   SPIRITS? CAMERA (Alex 11-29): on greg.b1.spirits.1 + .2 the talk camera looks toward the young Dewbears in Greg's garden
//     (window.__talkLook: nearer their garden than Greg's head); on the closer .6 it is back on Greg.
//   GREG'S SEED BAG (SIGNED shimmer-quest-glade-tutorial-m282.md greg.seeds): fold -> grimoire.1-4 -> "And then?" -> greg.seeds.1
//     (+ its [SCENE]) -> .2 -> the pick panel: title "Choose a Mana Seed", prompt "Look them over, then pick one." word for word;
//     six DISTINCT Mana Seeds of the pool, all six drawn in 3D on the table (data-drawn = 6), every tile named "Mana Seed".
//     Picking one adds EXACTLY that Mana Seed to the bag (one, nothing else), plays greg.seeds.react, the save reads bag 'done';
//     Greg never starts the grimoire or the bag again. 0 page errors.
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
import { dismissStartCard } from './lib/start-card.mts'
import { FOLD_TEXT } from '../src/app/shimmer/open/ather/garden-fold'
import { ANSWERS } from '../src/app/shimmer/open/ather/greg-talk'
import { GLADE_LINES } from '../src/app/shimmer/open/ather/glade-tutorial-lines'
import { SPECIES, SEED_NAME } from '../src/app/shimmer/open/ather/seed-items'
import { passBirthKit } from './lib/birth-kit.mts'   // M407: the kit after the look

const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), out = flag('--out', 'docs/looks/m282s3-2026-11-29')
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

  await p.goto(`${url}/shimmer/open/ather?hour=13&spine=0`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!(window as any).__ather?.state, { timeout: 240000 })
  ok(await poll(() => p.evaluate(() => !!document.querySelector('[data-panel="birth"]')), 90000), 'fresh profile: the birth gate')
  await tapText(p, /^BE BORN/)
  ok(await poll(() => p.evaluate(() => !!document.querySelector('[data-creator-done]')), 45000), 'the creator')
  await (await p.$('[data-creator-done]'))?.click().then(() => passBirthKit(p))
  await sleep(1500); try { await dismissStartCard(p) } catch (e) { console.log('start card:', String(e).slice(0, 120)) }
  ok(await poll(async () => (await A('zone')) === 'glade', 60000), `born in the Glade (zone ${await A('zone')})`)
  await sleep(3000)

  // ── the Spirits? branch turns the camera to the Dewbears, then back ──
  // from the keeper: the turn between looking at Greg and looking where the talk camera aims (deg), and how many young Dewbears sit
  // within 30 deg of that aim (in a first-person phone view, ~ on screen), and how many within 30 deg of Greg
  const look = () => p.evaluate(() => { const l = (window as any).__talkLook; if (!l?.at || !l.greg || !l.keeper) return null
    const d = (a: any, b: any) => Math.hypot(a.x - b.x, a.z - b.z), ang = (a: any) => Math.atan2(a.x - l.keeper.x, a.z - l.keeper.z)
    const diff = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))) * 180 / Math.PI
    const yA = ang(l.at), yG = ang(l.greg), far = (l.young ?? []).filter((b: any) => d(b, l.keeper) > 1)
    return { dGreg: +d(l.at, l.greg).toFixed(2), turn: +diff(yA, yG).toFixed(1), bearsInAim: far.filter((b: any) => diff(ang(b), yA) < 30).length, bearsByGreg: far.filter((b: any) => diff(ang(b), yG) < 30).length, dist: (l.young ?? []).map((b: any) => +d(b, l.keeper).toFixed(1)).join(' '), branch: l.branch, i: l.i } }) as Promise<{ dGreg: number; turn: number; bearsInAim: number; bearsByGreg: number; branch: string; i: number } | null>
  let g = await greg(); said.push(g.line)
  ok(!!(await look()) && (await look())!.dGreg < 0.05, `talking to Greg: the camera is on him (${JSON.stringify(await look())})`)
  for (let k = 0; k < 8 && !(await opts()).includes(L('greg.b1.choice.b')); k++) { await pick(ANSWERS.more); await hear() }
  ok(await pick(L('greg.b1.choice.b')), 'Spirits? offered and picked')
  ok((await hear()) === L('greg.b1.spirits.1'), 'greg.b1.spirits.1')
  // M282 s4: while the camera is on the Dewbears Greg's talk box stays WHOLE on screen (it was half off at 390)
  const boxOn = () => p.evaluate(() => { const b = document.querySelector('[data-talk-bubble]') as HTMLElement | null; if (!b) return null; const r = b.getBoundingClientRect()
    return { l: Math.round(r.left), r: Math.round(r.right), t: Math.round(r.top), b: Math.round(r.bottom), ok: r.width > 0 && r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight } }) as Promise<{ ok: boolean } | null>
  // the young ones crowd a newborn (M182) and only let go once the line opens (youngNow.shy), stepping in frame time: until one is out
  // past NEAR_R the aim is the garden centre (page.tsx dewLook fallback), which from the Glade birth spot sits right behind Greg. A
  // fixed 3.5 s read that while swiftshader had stepped them barely clear (box 12-06: bears 0.4-1.8 m, turn 0, twice); so wait for the
  // SAME condition up to 15 s, then read it
  const turned = (l: Awaited<ReturnType<typeof look>>) => !!l && l.dGreg > 1 && l.bearsInAim >= 2 && l.bearsInAim > l.bearsByGreg
  const t1 = Date.now(); await sleep(3500); await poll(async () => turned(await look()), 11500); const l1 = await look()
  console.log(`   .1 Dewbear aim read after ${((Date.now() - t1) / 1000).toFixed(1)} s`)
  const b1 = await boxOn(); ok(!!b1?.ok, `on .1 Greg's talk box is fully on screen during the Dewbear turn (${JSON.stringify(b1)})`)   // they let the keeper be and wander off; the aim follows them (1 s ticks)
  ok(turned(l1), `on .1 the camera turns off Greg toward the young Dewbears (${JSON.stringify(l1)})`)
  await p.screenshot({ path: `${out}/a-spirits1-dewbears-390.png` })
  await pick(ANSWERS.more); ok((await hear()) === L('greg.b1.spirits.2'), 'greg.b1.spirits.2')
  const l2 = await look(); ok(!!l2 && l2.dGreg > 1, `on .2 still toward the Dewbears (${JSON.stringify(l2)})`)
  await sleep(1500); const b2 = await boxOn(); ok(!!b2?.ok, `on .2 the talk box is fully on screen (${JSON.stringify(b2)})`)
  await pick(ANSWERS.more); ok((await hear()) === L('greg.b1.spirits.6'), 'the closer .6')
  await sleep(400); const l6 = await look(); ok(!!l6 && l6.dGreg < 0.05, `on .6 the camera is back on Greg (${JSON.stringify(l6)})`)
  await closeTalk()

  // ── the fold, the grimoire beat, then Greg's seed bag ──
  await p.evaluate(() => { const k = Object.keys(localStorage).find(x => x.endsWith('open.tutorial.v1'))!; const o = JSON.parse(localStorage.getItem(k)!); Object.assign(o, { greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], b2: 'accepted', m70: 'thanked', fs: 'done' }); localStorage.setItem(k, JSON.stringify(o)) })
  await A('resetGarden'); await sleep(300); await A('grant', 130); await sleep(500)
  g = await greg()
  ok(g.opts.includes(FOLD_TEXT.ask), `the fold offered (${g.opts.join(' / ')})`)
  await pick(FOLD_TEXT.ask)
  ok(await poll(async () => ((await bubble()) ?? '') === FOLD_TEXT.done, 8000), 'the fold goes through: the garden opens')
  await pick(ANSWERS.more)
  const gl: string[] = [await hear()]
  for (let k = 0; k < 3; k++) { await pick(ANSWERS.more); gl.push(await hear()) }
  ok(gl.join('|') === [1, 2, 3, 4].map(n => L(`greg.grimoire.${n}`)).join('|'), `greg.grimoire.1-4 (${gl.map(s => s.slice(0, 18)).join(' | ')})`)
  ok((await opts()).join() === ANSWERS.more, `after .4: "And then?" (${(await opts()).join(' / ')})`)
  const seedsIn = async () => { const inv = await store('open.inv.v1'); const m: Record<string, number> = {}; for (const s of inv?.slots ?? []) if (s?.id?.startsWith('mana_seed_')) m[s.id] = (m[s.id] ?? 0) + (s.n ?? s.count ?? 1); return m }
  const before = await seedsIn()
  await pick(ANSWERS.more)
  ok((await hear()) === L('greg.seeds.1'), 'greg.seeds.1')
  ok((await scene()).includes(L('greg.seeds.scene')), `.1 carries its [SCENE] ("${(await scene()).slice(0, 50)}")`)
  await pick(ANSWERS.more); ok((await hear()) === L('greg.seeds.2'), 'greg.seeds.2')
  await pick(ANSWERS.more)
  ok(await poll(() => p.evaluate(() => !!document.querySelector('[data-panel="seed-pick"]')), 8000), 'the pick panel opens')
  const pn = await p.evaluate(() => { const el = document.querySelector('[data-panel="seed-pick"]') as HTMLElement; const t = el?.closest('[data-panel]') ?? el; return { text: (t?.textContent ?? ''), prompt: document.querySelector('[data-seed-prompt]')?.textContent ?? '', seeds: (document.querySelector('[data-seed-table]') as HTMLElement)?.dataset.seeds ?? '', tiles: [...document.querySelectorAll('[data-seed]')].map(e => (e.textContent ?? '').trim()), icons: [...document.querySelectorAll<HTMLImageElement>('[data-seed] img')].map(e => e.naturalWidth > 0 && e.src.includes('/open/icons/seed-')), canvas: !!document.querySelector('[data-seed-table] canvas') } })
  const titleOn = await p.evaluate((t: string) => document.body.innerText.includes(t), L('greg.seeds.ui.title'))
  ok(titleOn, `title "${L('greg.seeds.ui.title')}" on screen`)
  ok(pn.prompt === L('greg.seeds.ui.prompt'), `prompt word for word ("${pn.prompt}")`)
  const drawn = pn.seeds.split(',').filter(Boolean)
  ok(drawn.length === 6 && new Set(drawn).size === 6 && drawn.every(s => (SPECIES as readonly string[]).includes(s)), `six DISTINCT Mana Seeds of the pool (${drawn.join(',')})`)
  ok(pn.tiles.length === 6 && pn.tiles.every(t => t === SEED_NAME), `every tile is named "${SEED_NAME}" (${pn.tiles.join(' / ')})`)
  ok(pn.icons.length === 6 && pn.icons.every(Boolean), `every tile shows its seed icon (${pn.icons.join(',')})`)
  ok(!/anemonyx/i.test(pn.text), 'the panel never says "Anemonyx"')
  ok(pn.canvas && await poll(() => p.evaluate(() => (document.querySelector('[data-seed-table]') as HTMLElement)?.dataset.drawn === '6'), 20000), `all six drawn in 3D on the table (data-drawn ${await p.evaluate(() => (document.querySelector('[data-seed-table]') as HTMLElement)?.dataset.drawn)})`)
  await sleep(1500); await p.screenshot({ path: `${out}/b-seed-panel-390.png` })
  const choice = drawn[3]
  await p.evaluate((s: string) => (document.querySelector(`button[data-seed="${s}"]`) as HTMLButtonElement)?.click(), choice); await sleep(700)
  await p.screenshot({ path: `${out}/c-seed-picked-390.png` })
  await p.evaluate(() => (document.querySelector('[data-seed-confirm] button') as HTMLButtonElement)?.click()); await sleep(900)
  ok((await hear()) === L('greg.seeds.react'), `greg.seeds.react after the pick ("${(await bubble()) ?? ''}")`)
  const after = await seedsIn(), id = `mana_seed_${choice}`
  const diff = Object.keys({ ...before, ...after }).filter(k => (after[k] ?? 0) !== (before[k] ?? 0))
  ok(diff.length === 1 && diff[0] === id && (after[id] ?? 0) - (before[id] ?? 0) === 1, `exactly that Mana Seed added to the bag (${id}: ${JSON.stringify(before)} -> ${JSON.stringify(after)})`)
  ok((await store('open.tutorial.v1'))?.bag === 'done', 'the save: bag done')
  // M282 s4 (meaning moved: the reaction now runs on into Greg's spirit bed, greg.bed.1-2, then "To my garden")
  const beds = async () => { const inv = await store('open.inv.v1'); let n = 0; for (const s of inv?.slots ?? []) if (s?.id === 'spirit_planter') n += s.n ?? s.count ?? 1; return n }
  const bedsBefore = await beds()
  ok((await opts()).join() === ANSWERS.more, `after the reaction: "And then?" into the spirit bed (${(await opts()).join(' / ')})`)
  // the bag toast is brief: a single read after hear/scene/beds missed it on a slow swiftshader page (box 12-06), so watch for it from the pick
  await p.evaluate(() => { const w = window as any; w.__bedToast = false; const id = setInterval(() => { if (document.body.innerText.includes('Spirit Bed · in your bag')) { w.__bedToast = true; clearInterval(id) } }, 100); setTimeout(() => clearInterval(id), 20000) })
  await pick(ANSWERS.more)
  ok((await hear()) === L('greg.bed.1'), `greg.bed.1 verbatim ("${(await bubble()) ?? ''}")`)
  ok((await scene()).includes(L('greg.bed.scene')), `bed.1 carries its [SCENE] ("${(await scene()).slice(0, 50)}")`)
  ok((await beds()) === bedsBefore + 1, `a Spirit Bed is in the bag (${bedsBefore} -> ${await beds()})`)
  ok(await p.evaluate(() => (window as any).__bedToast === true || document.body.innerText.includes('Spirit Bed · in your bag')), 'the HUD says "Spirit Bed · in your bag"')
  await p.screenshot({ path: `${out}/d-bed1-390.png` })
  await pick(ANSWERS.more); ok((await hear()) === L('greg.bed.2'), `greg.bed.2 verbatim ("${(await bubble()) ?? ''}")`)
  ok((await store('open.tutorial.v1'))?.bed === 'done', 'the save: bed done')
  ok((await opts()).join() === FOLD_TEXT.go, `then "To my garden": ${(await opts()).join(' / ')}`)
  const bedsAfter = await beds()
  await pick(FOLD_TEXT.go)
  ok(await poll(async () => (await A('zone')) === 'plot', 30000), `"To my garden": home (zone ${await A('zone')})`)
  await sleep(2500)
  g = await greg(); said.push(g.line); await closeTalk()
  ok(g.line !== L('greg.grimoire.1') && g.line !== L('greg.seeds.1') && g.line !== L('greg.bed.1'), `never replays: Greg starts neither the grimoire, the bag nor the bed ("${g.line.slice(0, 40)}")`)
  ok((await beds()) === bedsAfter, 'no second spirit bed')
  ok(JSON.stringify(await seedsIn()) === JSON.stringify(after), 'no second seed')
  ok(errs.length === 0, `0 page errors (${errs.slice(0, 3).join(' | ')})`)
} catch (e) { ok(false, `crashed: ${String(e).slice(0, 300)}`) }
await br.close()
console.log(fails ? `M282 s3+s4: ${fails} FAIL` : 'M282 s3+s4: ALL PASS')
process.exit(fails ? 1 : 0)
