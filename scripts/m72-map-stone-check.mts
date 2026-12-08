// BETA M72 (s2b follow-up, 11-28): does a NORMAL tour newborn still break a stone after Greg's map cutscene? (frozen must not
// latch through the cutscene: page.tsx derives it from live state.) Fresh anonymous newborn at 390x844 on prod: Greg's talk ->
// The Wilds? -> the map cutscene runs to its end -> wilds.2-4 -> Bonn (pruner) -> the dial -> Hazel -> Otto (spike) -> work the
// Glade's raw stone: it fills past 0% and breaks. Never an Esc with nothing open (headless Esc then opens Options, which holds
// every channel at 0%: the 11-28 m72-skip-quests "stall"). 0 page errors.
//   npx tsx scripts/m72-map-stone-check.mts [--url https://ather.games] [--out docs/looks/m72-2026-11-28/map-stone]
import puppeteer, { type Page } from 'puppeteer-core'
import { veilDown, gladeAtVeil } from './lib/veil.mts'   // gladeAt = a full arrival (veil <= 6 s, keys ignored): wait it out, never a fixed settle
import { dismissStartCard } from './lib/start-card.mts'
import { aimAt } from './lib/aim.mts'
import { mkdirSync } from 'node:fs'
import { GLADE_LINES } from '../src/app/shimmer/open/ather/glade-tutorial-lines'
import { ANSWERS } from '../src/app/shimmer/open/ather/greg-talk'
import { gladeKeepers } from '../src/app/shimmer/open/ather/glade-cluster'
import { setGladePeople } from '../src/app/shimmer/open/ather/glade-people'
import { gladeNodes } from '../src/app/shimmer/open/ather/glade-nodes'
import { parseGladeLayer } from '../src/app/shimmer/open/ather/glade-layer'
import { passBirthKit } from './lib/birth-kit.mts'   // M407: the kit after the look
import { completeWalk } from './lib/walk.mts'   // M351 s3: a walkthrough block holds every key (E too) until its own input finishes it
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), out = flag('--out', 'docs/looks/m72-2026-11-28/map-stone')
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms)), L = (id: string) => GLADE_LINES[id]?.text ?? `<${id}>`
let fails = 0
const ok = (c: unknown, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const poll = async (f: () => Promise<unknown>, ms = 60000) => { for (let t = 0; t < ms; t += 500) { if (await f().catch(() => false)) return true; await sleep(500) } return false }
const T0 = Date.now()
const layer = parseGladeLayer(await (await fetch(`${url}/shimmer/open/glade-edits`, { cache: 'no-store' })).json()); setGladePeople(layer.props)
// M355 s2 (Alex 12-01): the Glade's Raw Mana node is now a small mana seep (tier 1, raw_mana_shard), so the Glade's first stone is the seep
const stone = gladeNodes(layer.props ?? [], () => 0).crystals.find(c => c.kind === 'raw' || c.kind === 'seep_s')
console.log(`glade stone: ${stone?.id}`)
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'] })
const errs: string[] = []
let reached = 'start'
try {
  const p: Page = await (await br.createBrowserContext()).newPage()
  await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  const A = (fn: string, ...args: unknown[]) => p.evaluate((f: string, a: unknown[]) => (window as any).__ather?.[f]?.(...a), fn, args)
  const tut = async () => JSON.parse(await p.evaluate(() => { const k = Object.keys(localStorage).find(x => x.endsWith('open.tutorial.v1')); return k ? localStorage.getItem(k) : null }) ?? 'null') as any
  const line = () => p.evaluate(() => { const b = document.querySelector('[data-talk-bubble]'); if (!b) return ''; const sc = b.querySelector('[data-talk-scene]')?.textContent ?? ''; return (b.firstElementChild?.textContent ?? '').slice(sc.length) }) as Promise<string>
  const opts = () => p.evaluate(() => [...document.querySelectorAll('[data-talk-option]')].map(e => (e.textContent ?? '').replace(/^›/, '').replace(/short$/i, '').trim())) as Promise<string[]>
  const pick = async (want: string[] = []) => { const o = await opts(); const w = want.find(x => o.includes(x)) ?? null; await p.evaluate((l: string | null) => { const b = [...document.querySelectorAll<HTMLButtonElement>('[data-talk-option]')].find(e => !l || (e.textContent ?? '').includes(l)); b?.click() }, w); await sleep(700) }
  const talk = async (want: string[], max = 30) => { const ls: string[] = []; for (let i = 0; i < max && (await opts()).length; i++) { await poll(async () => !!(await line()), 4000); ls.push(await line()); await pick(want) } return ls }
  const menu = () => p.evaluate(() => !!document.querySelector('[data-panel="options"]')) as Promise<boolean>
  const close = async () => { if ((await opts()).length || await A('panel')) await p.keyboard.press('Escape'); await sleep(900) }   // never an Esc with nothing open
  const frame = () => p.evaluate('new Promise(r => { let k = 3; (function t() { if (--k <= 0) r(0); else requestAnimationFrame(t) })() })')
  const walkTo = async (id: string) => { const f = gladeKeepers().find(x => x.id === id) ?? ((await p.evaluate(() => (window as any).__glade?.folk ?? [])) as any[]).find(x => x.id.endsWith(`:${id}`)); if (!f) return false; const x = f.x + Math.sin(f.yaw) * 1.8, z = f.z + Math.cos(f.yaw) * 1.8, yaw = Math.atan2(-(f.x - x), -(f.z - z)); await gladeAtVeil(p, A, x, z, yaw, 1500); await A('look', yaw, gladeKeepers().some(x => x.id === id) ? -0.15 : -0.55); await sleep(1200); return true }
  const unwalk = async (why: string) => { if (await p.evaluate(() => !!(window as any).__walk?.()?.step)) console.log(`   ${why}: walkthrough finished with its own input [${(await completeWalk(p, { closeAfter: true })).join(',')}]`) }
  const talkTo = async (id: string) => { for (let tr = 0; tr < 3; tr++) { await walkTo(id); await unwalk(`before E at ${id}`); await p.keyboard.press('KeyE'); if (await poll(async () => (await opts()).length > 0, 5000)) { for (let i = 0; i < 20 && (await opts()).length; i++) await pick(); break } } await close() }
  // ── born ──
  await p.goto(`${url}/shimmer/open/ather?hour=13&spine=0`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!(window as any).__ather?.state, { timeout: 240000 })
  // M501 s4 (learn the trade): a fresh keeper knows only Prospecting-1 kinds; this check's keeper knows them all (M446 s20)
  await p.evaluate(() => (window as any).__ather.skillTo?.('prospecting', 30))
  await poll(() => p.evaluate(() => !!document.querySelector('[data-panel="birth"]')), 90000)
  for (let k = 0; k < 3 && !(await p.$('[data-creator-done]')); k++) { await p.evaluate(() => { let b: HTMLElement | null = null; for (const e of document.querySelectorAll<HTMLElement>('button, a, [role="button"]')) if (/^BE BORN/i.test((e.innerText ?? '').trim())) b = e; b?.click() }); await poll(() => p.evaluate(() => !!document.querySelector('[data-creator-done]')), 30000) }
  await (await p.$('[data-creator-done]'))?.click().then(() => passBirthKit(p))
  await sleep(1500); try { await dismissStartCard(p) } catch (e) { console.log('start card:', String(e).slice(0, 120)) }
  ok(await poll(async () => (await A('zone')) === 'glade', 60000), 'born in the Glade'); await sleep(2500); reached = 'born'
  // ── Greg: Moglins?, Spirits?, Back soon; then The Wilds? -> the map runs to its end -> wilds.2-4 ──
  const [cA, cB, cC] = ['a', 'b', 'c'].map(x => L(`greg.b1.choice.${x}`))
  await A('open', 'greg'); await poll(async () => (await opts()).length > 0, 10000)
  await talk([cA, cB, ANSWERS.more, ANSWERS.bye]); await sleep(9000)   // the grimoire arrow retires after 8 s
  await A('open', 'greg'); await poll(async () => (await opts()).length > 0, 10000)
  await talk([cC, ANSWERS.more], 2)
  ok(await poll(() => p.evaluate(() => !!document.querySelector('[data-cutscene]')), 8000), "Greg's map cutscene starts after wilds.1"); reached = 'map'
  ok(await poll(() => p.evaluate(() => !document.querySelector('[data-cutscene]')), 25000), 'the cutscene runs to its end by itself')
  ok(await poll(async () => (await line()) === L('greg.b1.wilds.2'), 6000), "back in Greg's talk on wilds.2")
  await talk([ANSWERS.more, ANSWERS.bye]); await close()
  ok((await tut())?.greg?.wilds === true, 'greg.wilds set'); reached = 'wilds-lines'
  await poll(() => p.evaluate(() => !!(window as any).__walk?.()?.step), 6000); await unwalk('after greg.wilds (M351 W1-W5)')
  // ── Bonn (pruner), the dial, Hazel, Otto (spike) ──
  await talkTo('bonn'); ok((await tut())?.gifts?.includes('pruner'), `Bonn hands the pruner (gifts [${(await tut())?.gifts}])`)
  await sleep(1500); await p.evaluate(() => (document.querySelector('[data-dial-hint="1"]') as HTMLElement | null)?.click()); await sleep(1200); await unwalk('the dial (M351 W6)'); await close()
  await talkTo('hazel'); await sleep(1500)
  await talkTo('otto'); reached = 'otto'
  const tz = await tut(), tools = await A('tools') as any
  ok(tz?.gifts?.includes('spike') && !!tools?.prospecting, `Otto hands the spike, lit (gifts [${tz?.gifts}])`)
  // ── the stone ──
  ok(!(await menu()), 'no Options menu over the work')
  if (!stone) throw new Error('no Glade raw stone in the live layer')
  const aimed = async () => ((await A('crystal')) as { id: string } | null)?.id === stone.id
  let on = false
  for (let k = 0; k < 4 && !on; k++) {
    await A('setMana', 100); await gladeAtVeil(p, A, stone.x, stone.z + 4.5, 0, 2500)
    for (let i = 0; i < 12 && !(await aimed()); i++) { await aimAt(p, stone.x, stone.z, 0.5); await frame(); await sleep(300) }
    if (!(await aimed())) continue
    await A('mine'); on = await poll(async () => !!(await A('chan')), 6000)
  }
  ok(on, `the stone ${stone.id} is worked (stance ${JSON.stringify(await A('stance'))})`); reached = 'stone-on'
  let most = 0, broke = false, tick = 0
  await poll(async () => {
    await A('setMana', 100)
    const ch = await A('chan') as { done: number } | null
    if (ch) most = Math.max(most, ch.done)
    if (++tick % 10 === 0) console.log(`   wait ${tick / 2}s: chan ${JSON.stringify(ch)} options ${await menu()} cut ${await p.evaluate(() => !!document.querySelector('[data-cutscene]'))}`)
    if (!ch && most > 0.5) { broke = true; return true }
    if (!ch && tick % 6 === 0) { for (let i = 0; i < 6 && !(await aimed()); i++) { await aimAt(p, stone.x, stone.z, 0.5); await frame(); await sleep(200) } await A('mine') }
    return false
  }, 60000)
  ok(most > 0, `the work fills past 0% after the map (most ${Math.round(most * 100)}%)`)
  ok(broke, 'the stone breaks')
  if (broke) reached = 'stone-broken'
  await p.screenshot({ path: `${out}/stone.png` }).catch(() => {})
} catch (e) { fails++; console.log('STOPPED:', String(e).slice(0, 300)) } finally { await br.close() }
ok(errs.length === 0, `page errors ${errs.length} ${errs.slice(0, 3).join(' | ')}`)
console.log(`reached: ${reached} · ${fails ? `FAIL ${fails}` : 'PASS'} · ${Math.round((Date.now() - T0) / 1000)} s`); process.exit(fails ? 1 : 0)
