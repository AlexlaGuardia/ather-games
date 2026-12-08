// ── BETA M501 s4: LEARN THE TRADE (Prospecting, the template skill; Alex RULED 12-07 + the level map 12-08) ──
// A FRESH keeper (born in the real page, non-owner, nothing server-side), in the Glade, with Otto's spike:
//   1. level 1: the Glade's Aqual node (learned at 8) reads '???' (crosshair name + prompt), the Small Mana Seep (1) is named
//   2. level 1: the small seep breaks with its shards and NO dewl (dewls are learned at 3)
//   3. level 1: working the '???' node WARNS first (the node-ask panel, unknown); 'Start anyway' drains mana; it breaks and gives
//      NOTHING (no ground loot from it, no Prospecting XP)
//   4. skillTo 3: a toast says Dewls are learned; the Skills ruler's 'learn:dewl' field note is lit + named, 'learn:water' grey '???'
//   5. skillTo 9: the Dinloid node (9) is named; working it (no ask) pays normally: its crystal + dewls, and XP lands
//   6. (M501 s5, signed lark 12-08a) the ask / broke / toast say the SIGNED words; skillTo 25: Otto's line 25 lands as a Morel text (s6)
//   npx tsx scripts/m501-learn-check.mts [--url https://ather.games] [--out docs/looks/m501-s4-2026-12-08]
import { mkdirSync } from 'node:fs'
import puppeteer, { type Page } from 'puppeteer-core'
import { aimAt } from './lib/aim.mts'
import { passBirthKit } from './lib/birth-kit.mts'
import { installGameClock, waitFor, waitGameSeconds } from './lib/game-time.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', '')
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const layer = await (await fetch(`${url}/shimmer/open/glade-edits`, { cache: 'no-store' })).json() as { props?: { k: string; x: number; z: number; id?: string }[] }
const nodes = (layer.props ?? []).filter(p => p.k.startsWith('node:')).map(p => ({ ...p, kind: p.k.slice(5) }))
const byKind = (k: string) => nodes.find(n => n.kind === k)
const seep = byKind('seep_s'), aqual = byKind('water'), dinloid = byKind('earth')
console.log(`  Glade layer nodes: ${nodes.map(n => n.kind).join(', ')}`)
if (!seep || !aqual || !dinloid) { console.log('FAIL: the Glade layer lacks seep_s / water / earth'); process.exit(1) }
const gid = (n: { id?: string; kind: string }) => `glade:${n.id}:${n.kind}`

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
// SIGNED 12-08a (athernyx CANON/game/shimmer-lines-batch-2026-12-08a.md, all MAIN; signed-lines-m501.test diffs the build against it)
const SIGNED_ASK = "You don't know this one yet, so it would drain a lot of mana and might give nothing. Learn more Prospecting first."
const SIGNED_BROKE = 'It broke apart. You found nothing.'
const SIGNED_OTTO_25 = "Ha! Twenty-five already. You're hitting it square now, Keeper."
const OTTO_TEXT_25 = `Message from Otto: ${SIGNED_OTTO_25}`   // M501 s6: a text through Morel (Alex 12-08), drawn 'Morel: Message from Otto: ...'
const A = (p: Page, fn: string, ...args: unknown[]) => p.evaluate((f: string, a: unknown[]) => (window as any).__ather?.[f]?.(...a), fn, args)
try {
  const p = await (await br.createBrowserContext()).newPage()
  await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  const clk = await installGameClock(p)
  await p.goto(`${url}/shimmer/open/ather?hour=13&spine=0`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!(window as any).__ather?.state, { timeout: 240000 })
  ok(await poll(() => p.evaluate(() => !!document.querySelector('[data-panel="birth"]')), 90000), '0. the birth gate shows')
  ok(await tapText(p, /^BE BORN/), '0. tapped BE BORN')
  ok(await poll(() => p.evaluate(() => !!document.querySelector('[data-creator-done]')), 45000), '0. the creator follows the birth')
  const done = await p.$('[data-creator-done]'); if (done) await done.click().then(() => passBirthKit(p))
  ok(await poll(async () => (await A(p, 'zone')) === 'glade', 60000), `0. the newborn is in the Glade (zone ${await A(p, 'zone')})`)
  // Otto's spike (the tutorial save marks the gift; the page re-reads its tools), as m446-seep-verb-check
  await p.evaluate(() => { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i)!; if (k.includes('open.tutorial.v1')) { const t = JSON.parse(localStorage.getItem(k)!); t.gifts = [...new Set([...(t.gifts ?? []), 'spike'])]; localStorage.setItem(k, JSON.stringify(t)) } } window.dispatchEvent(new Event('open:tools')) })
  await sleep(1500)
  const hasProbe = !!(await p.evaluate(() => (window as any).__ather?.skillTo))
  ok(hasProbe, '0. the build has the M501 s4 probes (skillTo)')
  if (!hasProbe) { // the pre-M501-s4 build: read what a level-1 keeper sees at the Aqual node, then stop (no level probe to go on with)
    await A(p, 'gladeAt', aqual.x, aqual.z + 3, 0); await sleep(2000); await aimAt(p, aqual.x, aqual.z, 0.3)
    const line = await p.evaluate(() => [...document.querySelectorAll('[data-prompt-line]')].map(e => (e as HTMLElement).innerText).join(' | '))
    ok(/\?\?\?/.test(line) && !/Aqual/.test(line), `1. the Aqual node reads '???' at level 1 ["${line}"]`)
    throw new Error('no M501 s4 build')
  }
  const level = () => A(p, 'skillTo', 'prospecting', 0) as Promise<number>
  const skillsSave = () => p.evaluate(() => { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i)!; if (k.includes('open.skills.v1')) return localStorage.getItem(k) } return null }) as Promise<string | null>
  const lootOf = (node: string) => p.evaluate((n: string) => (((window as any).__ather?.loot?.() ?? []) as any[]).filter(d => [d.id, ...(d.ids ?? [])].some((x: unknown) => typeof x === 'string' && x.includes(n))).map(d => ({ item: d.item, n: d.n })), node) as Promise<{ item: string; n: number }[]>
  // bag + the Glade's ground: a pile can be picked up while the check stands by (all items; the node's own piles are read too)
  const have = () => p.evaluate(() => {
    const t: Record<string, number> = {}
    for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i)!; if (!k.includes('open.inv.v1')) continue
      try { for (const s of JSON.parse(localStorage.getItem(k)!)?.slots ?? []) if (s?.id) t[s.id] = (t[s.id] ?? 0) + s.n } catch { /* */ } }
    for (const d of ((window as any).__ather?.loot?.() ?? []) as any[]) t[d.item] = (t[d.item] ?? 0) + d.n
    return t }) as Promise<Record<string, number>>
  const delta = (a: Record<string, number>, b: Record<string, number>) => Object.fromEntries([...new Set([...Object.keys(a), ...Object.keys(b)])].map(k => [k, (b[k] ?? 0) - (a[k] ?? 0)]).filter(([, v]) => v !== 0))
  const aimNode = async (n: { x: number; z: number; id?: string; kind: string }) => {
    let id: string | null = null, name: string | null = null, line = ''
    for (let i = 0; i < 8 && id !== gid(n); i++) {
      await A(p, 'gladeAt', n.x, n.z + 3, 0); await sleep(2000)
      await aimAt(p, n.x, n.z, 0.3)
      id = await p.evaluate(() => (window as any).__ather?.crystal?.()?.id ?? null)
      name = await A(p, 'crystalName') as string | null
      line = await p.evaluate(() => ([...document.querySelectorAll('[data-prompt-line]')].map(e => (e as HTMLElement).innerText).join(' | ')))
    }
    return { picked: id === gid(n), name, line }
  }
  const finish = async (gameS: number) => {
    const top = setInterval(() => { p.evaluate(() => (window as any).__ather?.setMana?.(100)).catch(() => {}) }, 700)
    try { return (await waitFor(clk, async () => !(await A(p, 'chan')), { gameS, capRealS: gameS * 12 })).ok } finally { clearInterval(top) }
  }
  ok((await level()) === 1, `0. a fresh keeper is Prospecting 1 (${await level()})`)

  // 1 · names at level 1
  const s1 = await aimNode(seep)
  ok(s1.picked && s1.name === 'Small Mana Seep', `1. the Small Mana Seep is named at level 1 (${s1.name}) ["${s1.line}"]`)
  const q1 = await aimNode(aqual)
  ok(q1.picked && q1.name === '???', `1. the Aqual node reads '???' at level 1 (${q1.name})`)
  ok(/\?\?\?/.test(q1.line) && !/Aqual/.test(q1.line), `1. the prompt says '???', never 'Aqual' ["${q1.line}"]`)
  if (out) { mkdirSync(out, { recursive: true }); await p.screenshot({ path: `${out}/a-unknown-aqual.png` }) }

  // 2 · the small seep at level 1: shards, no dewl
  const h2 = await have()
  await aimNode(seep); await A(p, 'setMana', 100); await A(p, 'mine')
  ok(await finish(60), '2. the small seep breaks')
  await sleep(1200)
  const d2 = delta(h2, await have())
  ok((d2.raw_mana_shard ?? 0) > 0 && !d2.dewl, `2. level 1: shards and NO dewl (${JSON.stringify(d2)})`)

  // 3 · the unknown node: warns, drains, gives nothing
  const xp0 = await skillsSave(), lv0 = await level(), h3 = await have()
  await aimNode(aqual); await A(p, 'setMana', 100); await A(p, 'mine'); await sleep(800)
  const ask = await p.evaluate(() => { const e = document.querySelector('[data-node-ask]'); return e ? { unknown: e.getAttribute('data-unknown'), text: (e as HTMLElement).innerText } : null })
  ok((await A(p, 'panel')) === 'nodeask' && ask?.unknown === '1' && /mana/i.test(ask.text), `3. working '???' WARNS first (${JSON.stringify(ask)})`)
  ok(!(await A(p, 'chan')), '3. nothing started before the answer')
  ok(!!ask && ask.text.includes(SIGNED_ASK), `3. the ask is the SIGNED unknownAsk ["${ask?.text}"]`)
  if (out) await p.screenshot({ path: `${out}/b-unknown-warn.png` })
  const go = await p.$$('[data-panel="nodeask"] button'); if (go.length) await go[go.length - 1].click()
  await sleep(600)
  ok(!!(await A(p, 'chan')), '3. Start anyway: the keeper tries it')
  const m0 = await A(p, 'mana') as number
  await waitGameSeconds(clk, 2, { minRealS: 2 })
  const m1 = await A(p, 'mana') as number, g = await A(p, 'gather') as { need: number } | null
  ok(m1 < m0, `3. it drains mana (${m0} -> ${m1}; whole need ${g?.need})`)
  ok(!!g && g.need >= 200, `3. far too much: the unknown node needs ${g?.need} mana (UNKNOWN_DRAIN x)`)
  ok(await finish(240), '3. the unknown node breaks')
  await sleep(1500)
  const l3 = await lootOf(gid(aqual)), xp1 = await skillsSave(), d3 = delta(h3, await have())
  ok(l3.length === 0 && Object.values(d3).every(v => v <= 0), `3. it gives NOTHING (its piles ${JSON.stringify(l3)}, bag+ground ${JSON.stringify(d3)})`)
  ok(xp1 === xp0 && (await level()) === lv0, `3. no Prospecting XP for it`)
  ok(await p.evaluate(() => /found nothing/i.test(document.body.innerText)), '3. the line says nothing was found')
  ok(await p.evaluate((t: string) => document.body.innerText.includes(t), SIGNED_BROKE), `3. the broke line is the SIGNED unknownBroke ("${SIGNED_BROKE}")`)

  // 4 · level 3: toast + the field note
  ok((await A(p, 'skillTo', 'prospecting', 3)) === 3, '4. Prospecting 3')
  ok(await poll(() => p.evaluate(() => /can now find[^\n]*Dewls/.test(document.body.innerText)), 8000), '4. the toast says Dewls are learned')
  ok(await p.evaluate(() => /Prospecting: you can now find [^\n]*Dewls\./.test(document.body.innerText)), '4. the toast is the signed "Prospecting: you can now find {names}."')
  if (out) await p.screenshot({ path: `${out}/c-learned-toast.png` })
  await p.keyboard.press('KeyU'); await sleep(900)
  const at = await p.evaluate(() => { const r = document.querySelector('[data-skills] [data-skill="prospecting"]')?.getBoundingClientRect(); return r ? { x: r.x + r.width / 2, y: r.y + r.height / 2 } : null })
  if (at) await p.mouse.click(at.x, at.y)
  await sleep(900)
  const card = (id: string) => p.evaluate((i: string) => { const e = document.querySelector<HTMLElement>(`[data-ladder="prospecting"] [data-rung="${i}"]`); return e ? { lit: e.getAttribute('data-lit'), need: e.getAttribute('data-need'), text: e.innerText } : null }, id)
  const dewlNote = await card('learn:dewl'), waterNote = await card('learn:water')
  ok(dewlNote?.lit === '1' && dewlNote.need === '3' && /Dewls/.test(dewlNote.text), `4. the ruler's field note at 3 is lit: ${JSON.stringify(dewlNote)}`)
  ok(waterNote?.lit === '0' && /\?\?\?/.test(waterNote.text) && !/Aqual/.test(waterNote.text), `4. the Aqual note (8) is grey '???': ${JSON.stringify(waterNote)}`)
  if (out) await p.screenshot({ path: `${out}/d-field-note.png` })
  await p.keyboard.press('Escape'); await sleep(600)

  // 5 · level 9: Dinloid named, works with no ask, pays normally
  ok((await A(p, 'skillTo', 'prospecting', 9)) === 9, '5. Prospecting 9')
  const d5 = await aimNode(dinloid)
  ok(d5.picked && d5.name === 'Dinloid' && /Dinloid/.test(d5.line), `5. the Dinloid node is named (${d5.name}) ["${d5.line}"]`)
  const xp5 = await skillsSave(), h5 = await have()
  await A(p, 'setMana', 100); await A(p, 'mine'); await sleep(800)
  ok((await A(p, 'panel')) !== 'nodeask' || !(await p.evaluate(() => document.querySelector('[data-node-ask]')?.getAttribute('data-unknown'))), '5. a known node asks no unknown warning')
  if ((await A(p, 'panel')) === 'nodeask') { const b = await p.$$('[data-panel="nodeask"] button'); if (b.length) await b[b.length - 1].click(); await sleep(600) }
  ok(await finish(240), '5. the Dinloid node breaks')
  await sleep(1500)
  const d5b = delta(h5, await have())
  ok((d5b.earth_crystal ?? 0) > 0 && (d5b.dewl ?? 0) > 0, `5. it pays normally: its crystal + dewls (${JSON.stringify(d5b)})`)
  ok((await skillsSave()) !== xp5, '5. Prospecting XP lands')
  // 6 · Prospecting 25: Otto's signed milestone line, as a TEXT through Morel (M501 s6; was a chat line in s5; Otto not staged in person)
  ok(!(await p.evaluate((t: string) => document.body.innerText.includes(t), SIGNED_OTTO_25)), '6. no Otto line before 25')
  ok((await A(p, 'skillTo', 'prospecting', 25)) === 25, '6. Prospecting 25')
  const ottoLog = () => p.evaluate(() => ((window as any).__morelPing?.log ?? []) as { from: string; line: string }[])
  ok(await poll(async () => (await ottoLog()).some(e => e.from === 'Otto' && e.line === SIGNED_OTTO_25), 8000), `6. Otto's 25 line lands in the Morel log (${JSON.stringify(await ottoLog())})`)
  const said = await p.evaluate(() => [...document.querySelectorAll('[data-hud="messages"] [data-say]')].map(e => ({ k: e.getAttribute('data-say'), t: (e as HTMLElement).innerText })))
  ok(said.some(l => l.k === 'morel' && l.t.includes(OTTO_TEXT_25)), `6. it shows as Morel's line: "Morel: ${OTTO_TEXT_25}" (${JSON.stringify(said)})`)
  ok(!said.some(l => l.k === 'chat' && l.t.includes(SIGNED_OTTO_25)), '6. no plain Otto chat line any more')
  if (out) await p.screenshot({ path: `${out}/e-otto-25.png` })
  ok(errs.length === 0, `7. 0 page errors${errs.length ? ': ' + errs.join(' | ') : ''}`)
} catch (e) { ok(false, `aborted: ${String(e).slice(0, 160)}`) } finally { await br.close() }
console.log(fails ? `FAIL (${fails})` : 'PASS'); process.exit(fails ? 1 : 0)
