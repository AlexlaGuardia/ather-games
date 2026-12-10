// M233 s4 prod check: THE FAIR'S EVENT LOBBY. Two signed-in test keepers (dummy_m233_a = the chord's starter, dummy_m233_b) in
// M384 s4 (12-09): the roving Fair is DELETED; this check walks the CARNIVAL's centre tent in Lingston (scripts/lib/fair-tent.mts: same
//   tent shape, its real door, the Clash tent = this week's bracket) on the plain url.
// ONE chord (a stored chord code), both in the Wilds with a base fox each:
//   1. both open the first EASY Clash tent's sign-up panel: each sees the OTHER listed (data-signup-lobby=2), a Ready toggle
//   2. both ready up: the field starts by itself (the host's 'start'), each keeper's ring mounts with BOTH foxes seated
//      (round one = the two keepers face each other), runs to the final, and both read the SAME tree + the SAME champion
//   3. the purse (server, once per tent per season) went to the champion's keeper only, if a keeper won it
//   4. Smash: both open the Smash tent, see each other, ready up: each swings once, both read the same contest + winner
//   5. solo still works: B gone, A's Clash panel has the solo Enter (no lobby) and its ring runs to a result
//   5o. M446: Options open at the tent door = E opens nothing under it; Esc closes Options; E then opens the tent
//       (5o-1b: M, I, J, P, C, Tab open nothing under Options either)
//   6. 0 page errors
// ⚠ Writes the LIVE accounts db for the two test keepers only: their fair_clash, fair_smash(_tries) and saves rows are wiped
//   at the start and the end.   npx tsx scripts/m233-lobby-check.mts [--phone] [--url https://ather.games] [--out /tmp/m233lobby]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync, readFileSync } from 'fs'
import { dismissStartCard } from './lib/start-card.mts'
import { hubTent, hubTents, fairDoor, tentLabel } from './lib/fair-tent.mts'
import { loadSeed, seededKeeper } from './lib/test-keepers.mts'
import { WILDS_URL } from './lib/wilds-data.mts'   // M446: the live (v2) Wilds data root
// M446 s34 (12-10): SPLIT. The test keepers are seeded + torn down (accounts and every row) on the BOX; the check renders on the EliteDesk:
//   npx tsx scripts/seeded-edesk.mts m233-lobby [args]  (scripts/lib/test-keepers.mts). This file never opens the accounts db.
const SEED = loadSeed('m233-lobby')

const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), PHONE = false /* M305 desktop only: the --phone leg is retired */, out = flag('--out', '/tmp/m233lobby') + (PHONE ? '-390' : '-desk')
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const errs: string[] = [], fails: string[] = []
const ok = (c: unknown, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails.push(m) }

const keeper = (n: string) => seededKeeper(SEED, n)
const KA = keeper('dummy_m233_a'), KB = keeper('dummy_m233_b')
const wipe = () => {}   // M446 s34: the box seeds clean keepers and tears them down (seeded-edesk.mts); no db here
wipe()
const CHORD = `M233L${Math.random().toString(36).slice(2, 7).toUpperCase()}`
const tents = hubTents()
const easy = hubTent('clash'), easyNo = easy.no, smash = hubTent('smash')   // M384 s4: the centre Clash tent = this week's bracket

const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const TUT = { v: 1, live: true, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: [], gifts: ['pruner', 'spike'], b2: 'none', baitDay: null, m70: 'none', m70node: null, m70side: 'none', folded: true }

async function open(k: { id: string; name: string }, pot: string): Promise<Page> {
  const ctx = await br.createBrowserContext(), p = await ctx.newPage()
  if (PHONE) await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 2 })
  else await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', e => errs.push(`${k.name}: ${String(e).slice(0, 200)}`))
  await p.setCookie({ name: 'ather_session', value: k.cookie, domain: new URL(url).hostname, path: '/', httpOnly: true })
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument((s: any) => {
    if (sessionStorage.getItem('m233l-seeded')) return
    sessionStorage.setItem('m233l-seeded', '1')
    localStorage.setItem('ather:epoch', '2'); localStorage.setItem('ather:mp:party', s.chord)
    localStorage.setItem('open.tutorial.v1', JSON.stringify(s.TUT))
    localStorage.setItem('open.rinquest.v1', JSON.stringify({ v: 1, state: 'done', step: 0 }))
    for (const pre of ['', `u:${s.id}:`]) {
      localStorage.setItem(`${pre}ather:shimmer:birthRune`, 'star'); localStorage.setItem(`${pre}ather:shimmer:runes`, JSON.stringify(['star']))
      localStorage.setItem(`${pre}open.tutorial.v1`, JSON.stringify(s.TUT))
      localStorage.setItem(`${pre}ather.grimoire.v1`, JSON.stringify({ v: 1, pages: [{ species: 'fox', stage: 'seen', at: 1 }], pots: { [s.pot]: { seed: 'mana_seed_fox', at: 1, bloomed: true } }, met: [] }))
      localStorage.setItem(`${pre}ather.spiritParty.v1`, JSON.stringify([s.pot]))
      localStorage.setItem(`${pre}ather.spiritStats.v1`, JSON.stringify({ [s.pot]: { form: 'base', g: { agi: 10 }, plays: 0, xp: 0, grown: 0 } }))
    }
  }, { TUT, id: k.id, pot, chord: CHORD } as any)
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=14&clashx=8`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!(window as any).__ather?.travel, { timeout: 180000, polling: 1000 })
  await sleep(3000)
  try { await dismissStartCard(p) } catch { for (let i = 0; i < 3; i++) { await p.keyboard.press('Escape'); await sleep(600) }; await dismissStartCard(p).catch(() => {}) }
  for (let i = 0; i < 4 && await p.evaluate(() => /Resume[\s\S]{0,40}Tooltips/.test(document.body.innerText)); i++) { await p.keyboard.press('Escape'); await sleep(600) }
  return p
}
const A = (p: Page, fn: string, ...a: unknown[]) => p.evaluate((f: string, x: unknown[]) => (window as any).__ather?.[f]?.(...x), fn, a)
const look = (from: { x: number; z: number }, at: { x: number; z: number }) => Math.atan2(-(at.x - from.x), -(at.z - from.z))
/** walk to a tent's door, press E, wait for its panel */
async function openTent(p: Page, t: typeof easy, panel: string) {
  // M446 s35: the panel left open from the leg before must CLOSE first (an open panel swallows E: page.tsx `if (panel) return`).
  // Say so when one Esc did not close it (diag, evidence for game-vs-check), then Esc again; a panel that never closes = return false.
  const openPanels = () => p.evaluate(() => [...document.querySelectorAll('[data-panel]')].map(e => (e as HTMLElement).dataset.panel ?? '?'))
  const before = await openPanels()
  // M446 cards (m246's opener): the roster prompt eats keys (stopPropagation) and has no Esc: answer it Not now; the M515 click-to-play
  // card is no Esc panel either (a canvas click retires it): Esc the rest, then dismissStartCard (it throws loudly if the card stays).
  if (before.includes('roster-prompt')) {
    const b = await p.evaluateHandle(() => [...document.querySelectorAll('[data-panel="roster-prompt"] button')].find(e => /Not now/.test((e as HTMLElement).innerText)) ?? null)
    if (b.asElement()) { await p.evaluate(e => (e as HTMLButtonElement).click(), b.asElement()!); await sleep(800); console.log(`   openTent(${panel}): roster prompt answered Not now`) }
  }
  const others = async () => (await openPanels()).filter(x => x !== 'click-to-play')
  if ((await others()).length) { await p.keyboard.press('Escape'); await sleep(500) }
  for (let i = 0; i < 4 && (await others()).length; i++) {
    const d = await p.evaluate(() => ({ panels: [...document.querySelectorAll('[data-panel]')].map(e => (e as HTMLElement).dataset.panel), vis: document.visibilityState, focus: document.hasFocus(), active: document.activeElement?.tagName ?? null }))
    console.log(`   openTent(${panel}): Esc #${i + 1} left a panel open (before ${JSON.stringify(before)}; now ${JSON.stringify(d)})`)
    await p.keyboard.press('Escape'); await sleep(800)
  }
  if (!(await others()).length && (await openPanels()).includes('click-to-play')) await dismissStartCard(p)
  if ((await openPanels()).length) { console.log(`   openTent(${panel}): a panel never closed: ${JSON.stringify(await openPanels())}`); return false }
  const d = fairDoor(t), word = tentLabel(t), back = { x: t.x + Math.sin(t.yaw) * 40, z: t.z + Math.cos(t.yaw) * 40 }
  if ((await A(p, 'zone')) === 'wilds') { await A(p, 'tp', back.x, back.z, 0); await sleep(5000) }
  if ((await A(p, 'zone')) !== 'wilds') {
    for (let i = 0; i < 6 && !(await A(p, 'wmGoto', back.x, back.z)); i++) await sleep(2000)
    for (let k = 0; k < 40 && (await A(p, 'zone')) !== 'wilds'; k++) await sleep(1000)
    await sleep(6000)
  }
  await p.evaluate((a: any) => { const X = (window as any).__ather; X.tp(a.x, a.z, a.yaw); X.look?.(a.yaw, -0.05) }, { ...d, yaw: look(d, t) })
  let txt = ''
  for (let i = 0; i < 60 && !txt.includes(`E · The Thistledown Fair · ${word}`); i++) { await sleep(500); txt = await p.evaluate(() => document.body.innerText); if (i % 12 === 11) await p.evaluate((a: any) => (window as any).__ather.tp(a.x, a.z, a.yaw), { ...d, yaw: look(d, t) }) }
  await p.keyboard.press('KeyE')
  for (let i = 0; i < 30 && !(await p.$(`[data-panel="${panel}"]`)); i++) await sleep(500)
  const got = !!(await p.$(`[data-panel="${panel}"]`))
  if (!got) console.log(`   openTent(${panel}): E did not open it (prompt seen ${txt.includes(`E · The Thistledown Fair · ${word}`)}; panels ${JSON.stringify(await openPanels())}; at ${JSON.stringify(await p.evaluate(() => { const s = (window as any).__ather?.state?.(); return s ? [Math.round(s.px), Math.round(s.pz)] : null }).catch(() => null))}, door ${Math.round(d.x)},${Math.round(d.z)})`)
  return got
}
const lobbyOf = (p: Page) => p.evaluate(() => {
  const l = document.querySelector('[data-signup-lobby]') as HTMLElement | null
  return l ? { n: Number(l.dataset.signupLobby), host: l.dataset.lobbyHost, rows: [...l.querySelectorAll('[data-entrant]')].map(e => `${(e as HTMLElement).dataset.entrant}:${(e as HTMLElement).dataset.ready}`) } : null
})
const clickIn = async (p: Page, sel: string) => { const b = await p.$(`${sel} button`); if (!b) return false; await p.evaluate(e => (e as HTMLButtonElement).click(), b); return true }
/** the ring to its result: the tree, the champion, both keepers' seats */
async function ringOut(p: Page) {
  // the ring comes up after the models load (swiftshader + a heavy page: tens of seconds), so wait 120 s and say WHAT phase it stalled in
  await p.waitForSelector('[data-clash-ring="ring"]', { timeout: 120000 }).catch(async (e) => {
    const ph = await p.evaluate(() => ({ ring: (document.querySelector('[data-clash-ring]') as HTMLElement | null)?.dataset.clashRing ?? 'none', load: !!document.querySelector('[data-clash-load]'), panel: !!document.querySelector('[data-panel]'), txt: document.body.innerText.slice(0, 160) }))
    console.log('   ring stalled:', JSON.stringify(ph)); throw e })
  const first = await p.evaluate(() => (document.querySelector('[data-bracket-bout="0"]') as HTMLElement | null)?.innerText ?? '')
  for (let i = 0; i < 1600 && !(await p.$('[data-clash-ring-result]')); i++) await sleep(250)
  return p.evaluate((f: string) => {
    const r = document.querySelector('[data-clash-ring-result]') as HTMLElement | null
    return { first: f, res: r?.dataset.clashRingResult ?? null, champ: r?.dataset.clashChampion ?? null, name: (document.querySelector('[data-clash-champion-name]') as HTMLElement | null)?.innerText ?? '',
      tree: [...document.querySelectorAll('[data-bracket-bout]')].map(e => `${(e as HTMLElement).dataset.bracketBout}:${(e as HTMLElement).dataset.boutWinner}`).join(' '),
      cheer: !!document.querySelector('[data-clash-cheer]'),
      cer: (document.querySelector('[data-clash-ring]') as HTMLElement | null)?.dataset.clashCeremony ?? '' }   // M233 v2d
  }, first)
}

try {
  const pa = await open(KA, 'vx-m233a')
  await sleep(4000)   // A first: the lobby's longest-standing member = the chord's starter = the lobby host
  const pb = await open(KB, 'vx-m233b')
  const roster = async (p: Page) => p.evaluate(() => ((window as any).__lobby?.members?.() ?? []).length as number)
  for (let i = 0; i < 60 && ((await roster(pa)) < 2 || (await roster(pb)) < 2); i++) await sleep(1000)
  ok((await roster(pa)) === 2 && (await roster(pb)) === 2, `0. both keepers stand in one chord (${CHORD}: ${await roster(pa)}/${await roster(pb)})`)

  // ── 1 · CLASH: both at the easy tent's panel ──
  const [oa, ob] = await Promise.all([openTent(pa, easy, 'clash'), openTent(pb, easy, 'clash')])
  let la = await lobbyOf(pa), lb = await lobbyOf(pb)
  for (let i = 0; i < 20 && (la?.n !== 2 || lb?.n !== 2); i++) { await sleep(500); la = await lobbyOf(pa); lb = await lobbyOf(pb) }
  ok(oa && ob && la?.n === 2 && lb?.n === 2 && la.rows.some(r => r.startsWith(`${KB.name}:`)) && lb.rows.some(r => r.startsWith(`${KA.name}:`)), `1. both see each other at the Clash panel (A ${JSON.stringify(la)}, B ${JSON.stringify(lb)})`)
  ok(la?.host === '1' && lb?.host === '0', `1b. the chord's starter (A) hosts the lobby (A ${la?.host}, B ${lb?.host})`)
  await pa.screenshot({ path: `${out}/1-clash-lobby-a.png` }); await pb.screenshot({ path: `${out}/1-clash-lobby-b.png` })

  // ── 2 · both ready: the field runs ──
  await clickIn(pb, '[data-lobby-ready]'); await sleep(1500)
  const midA = await lobbyOf(pa)
  ok(midA?.rows.includes(`${KB.name}:1`), `2a. A sees B ready (${midA?.rows.join(' ')})`)
  await clickIn(pa, '[data-lobby-ready]')
  const [ra, rb] = await Promise.all([ringOut(pa), ringOut(pb)])
  await pa.screenshot({ path: `${out}/2-clash-result-a.png` }); await pb.screenshot({ path: `${out}/2-clash-result-b.png` })
  console.log(`   A ${JSON.stringify(ra)}\n   B ${JSON.stringify(rb)}`)
  ok(ra.first.includes(KA.name) && ra.first.includes(KB.name) && rb.first.includes(KA.name) && rb.first.includes(KB.name), `2b. the field seats BOTH keepers' spirits, facing each other in round one (A "${ra.first.replace(/\n/g, ' / ')}")`)
  ok(!!ra.res && !!rb.res && ra.champ !== null && ra.champ !== '' && ra.champ === rb.champ && ra.tree === rb.tree, `2c. both rings run to the SAME tree + champion (A ${ra.tree} champ ${ra.champ} · B ${rb.tree} champ ${rb.champ})`)
  ok(!!ra.name && ra.name === rb.name, `2d. both read the champion by name ("${ra.name}" / "${rb.name}")`)
  // M233 v2d: the CEREMONY on every keeper's ring: intros + Begin before each bout, the winner + the tree after; same winners
  const cerOk = (log: string) => { const ev = log.split(',').filter(Boolean), at = (k: string, i: string) => ev.indexOf(`${k}:${i}`), fs = ev.filter(e => e.startsWith('fight:')).map(e => e.split(':')[1])
    return fs.length === 3 && fs.every(i => at('intro', i) >= 0 && at('intro', i) < at('begin', i) && at('begin', i) < at('fight', i) && at('fight', i) < at('winner', i) && at('tree', i) > at('winner', i)) }
  const winners = (log: string) => log.split(',').filter(e => e.startsWith('done:')).map(e => e.split(':').slice(0, 3).join(':')).join(' ')
  ok(cerOk(ra.cer) && cerOk(rb.cer) && winners(ra.cer) === winners(rb.cer), `2g. both rings: corner intros + Begin before each bout, the winner + the tree after, the same winners (A ${winners(ra.cer)} · B ${winners(rb.cer)})`)
  ok(!ra.cheer && !rb.cheer, '2e. no cheer in a field (every ring plays the same fights)')
  ok((ra.res === 'won') !== (rb.res === 'won') || (ra.res === 'lost' && rb.res === 'lost'), `2f. at most one keeper reads a win (A ${ra.res}, B ${rb.res})`)
  for (const p of [pa, pb]) { const ex = await p.$('[data-clash-exit]'); if (ex) await p.evaluate(e => (e as HTMLButtonElement).click(), ex) }
  await sleep(3000)
  const cookie = (k: typeof KA) => ({ cookie: `ather_session=${k.cookie}` })
  const [sa, sb] = await Promise.all([KA, KB].map(async k => (await (await fetch(`${url}/api/fair/clash`, { headers: cookie(k) })).json()) as { won: number[] }))
  const wa = sa.won.includes(easyNo), wb = sb.won.includes(easyNo)
  ok(wa === (ra.res === 'won') && wb === (rb.res === 'won'), `3. the purse went to the champion's keeper only (server: A ${wa}, B ${wb})`)
  const champA = await pa.evaluate(() => (document.querySelector('[data-clash-champion]:not([data-clash-ring-result])') as HTMLElement | null)?.dataset.clashChampion ?? '')
  ok(!!champA && champA === ra.name.replace(/^Champion: /, ''), `3b. back at the panel, A's sign-up shows the champion (${champA})`)

  // ── 4 · SMASH ──
  const [sa1, sb1] = await Promise.all([openTent(pa, smash, 'smash'), openTent(pb, smash, 'smash')])
  la = await lobbyOf(pa); lb = await lobbyOf(pb)
  for (let i = 0; i < 20 && (la?.n !== 2 || lb?.n !== 2); i++) { await sleep(500); la = await lobbyOf(pa); lb = await lobbyOf(pb) }
  ok(sa1 && sb1 && la?.n === 2 && lb?.n === 2, `4a. both see each other at the Smash panel (opened A ${sa1} B ${sb1}; A ${JSON.stringify(la)}, B ${JSON.stringify(lb)})`)
  for (let i = 0; i < 20 && !(await pa.$('[data-smash-tries]')); i++) await sleep(500)
  await clickIn(pb, '[data-lobby-ready]'); await sleep(1200); await clickIn(pa, '[data-lobby-ready]')
  const contest = (p: Page) => p.evaluate(() => { const c = document.querySelector('[data-smash-contest]') as HTMLElement | null; return c ? { over: c.dataset.smashOver, champ: c.dataset.smashChampion, hits: [...c.querySelectorAll('[data-contest-seat]')].map(e => `${(e as HTMLElement).dataset.contestSeat}=${(e as HTMLElement).dataset.contestHit}`).join(' ') } : null })
  // M246: each keeper first watches the bell show (smash-bell-view.tsx); its Back returns to the panel's contest
  for (let i = 0; i < 360 && !((await pa.$('[data-bell-end]')) && (await pb.$('[data-bell-end]'))); i++) await sleep(500)
  for (const p of [pa, pb]) await p.evaluate(() => (document.querySelector('[data-smash-exit]') as HTMLButtonElement | null)?.click())
  await sleep(1000)
  let ca = await contest(pa), cb = await contest(pb)
  for (let i = 0; i < 60 && (ca?.over !== '1' || cb?.over !== '1'); i++) { await sleep(500); ca = await contest(pa); cb = await contest(pb) }
  await pa.screenshot({ path: `${out}/4-smash-a.png` }); await pb.screenshot({ path: `${out}/4-smash-b.png` })
  ok(ca?.over === '1' && cb?.over === '1' && !!ca.champ && ca.champ === cb.champ && ca.hits === cb.hits && !ca.hits.includes('=,') && !/=$/.test(ca.hits), `4b. each swung once; both read the same contest + winner (A ${JSON.stringify(ca)}, B ${JSON.stringify(cb)})`)
  const top = ca ? Math.max(...ca.hits.split(' ').map(s => Number(s.split('=')[1]))) : -1
  ok(!!ca?.champ && Number(ca.champ.split(':')[1]) === top, `4c. the highest hit wins (${ca?.champ}, top ${top})`)

  // ── 5 · solo still works ──
  await pb.close()
  await sleep(7000)   // past LOBBY_STALE_MS: a closed tab says nothing more
  // ── 5o · M446 (12-10): the Options menu open = E at the tent door opens NOTHING under it; Esc closes Options; E then opens the tent ──
  {
    const panels = () => pa.evaluate(() => [...document.querySelectorAll('[data-panel]')].map(e => (e as HTMLElement).dataset.panel ?? '?'))
    for (let i = 0; i < 4 && (await panels()).length; i++) { await pa.keyboard.press('Escape'); await sleep(800) }
    const d = fairDoor(easy), word = tentLabel(easy)
    await pa.evaluate((a: any) => { const X = (window as any).__ather; X.tp(a.x, a.z, a.yaw); X.look?.(a.yaw, -0.05) }, { ...d, yaw: look(d, easy) })
    let txt = ''
    for (let i = 0; i < 60 && !txt.includes(`E · The Thistledown Fair · ${word}`); i++) { await sleep(500); txt = await pa.evaluate(() => document.body.innerText) }
    await pa.keyboard.press('KeyO')
    for (let i = 0; i < 20 && !(await pa.$('[data-panel="options"]')); i++) await sleep(500)
    const optUp = !!(await pa.$('[data-panel="options"]'))
    await pa.keyboard.press('KeyE'); await sleep(4000)   // a panel E opens mounts within a frame or two; 4 s covers ~1 fps
    const under = await panels()
    ok(txt.includes(`E · The Thistledown Fair · ${word}`) && optUp && JSON.stringify(under) === '["options"]', `5o-1. Options open at the tent door: E opens nothing under it (prompt ${txt.includes(`E · The Thistledown Fair · ${word}`)}, options ${optUp}, panels ${JSON.stringify(under)})`)
    // 5o-1b (12-10): the other panel keys (M map, I/J/P pack, C friends, Tab map view) open nothing under Options either
    const keyHits: string[] = []
    for (const k of ['KeyM', 'KeyI', 'KeyJ', 'KeyP', 'KeyC', 'Tab'] as const) {
      await pa.keyboard.press(k); await sleep(4000)
      const now = await panels(); if (JSON.stringify(now) !== '["options"]') keyHits.push(`${k}=${JSON.stringify(now)}`)
    }
    ok(optUp && keyHits.length === 0, `5o-1b. Options open: M, I, J, P, C, Tab open nothing under it (${keyHits.join(' ') || 'panels ["options"] after each'})`)
    await pa.keyboard.press('Escape')
    for (let i = 0; i < 10 && (await panels()).length; i++) await sleep(500)
    const afterEsc = await panels()
    ok(afterEsc.length === 0, `5o-2. Esc closes Options and leaves no panel (panels ${JSON.stringify(afterEsc)})`)
    await pa.keyboard.press('KeyE')
    for (let i = 0; i < 30 && !(await pa.$('[data-panel="clash"]')); i++) await sleep(500)
    const then = await panels()
    ok(JSON.stringify(then) === '["clash"]', `5o-3. then E at the door opens the tent (panels ${JSON.stringify(then)})`)
    await pa.screenshot({ path: `${out}/5o-after-options.png` })
  }
  await openTent(pa, easy, 'clash')
  for (let i = 0; i < 20 && (await pa.$('[data-signup-lobby]')); i++) await sleep(500)
  const solo = !(await pa.$('[data-signup-lobby]')) && !!(await pa.$('[data-signup-enter] button'))
  ok(solo, '5a. alone at the tent: the solo Enter, no lobby')
  if (solo) {
    await clickIn(pa, '[data-signup-enter]')
    const r = await ringOut(pa)
    ok(!!r.res && r.champ === null && r.first.split('\n').length >= 2, `5b. the solo ring runs to a result (${r.res}, tree ${r.tree})`)
    await pa.screenshot({ path: `${out}/5-solo.png` })
  }
  ok(errs.length === 0, `6. no page errors (${errs.slice(0, 3).join(' | ')})`)
} finally {
  await br.close()
  wipe()
}
console.log(fails.length ? `FAIL ${fails.length}` : 'PASS', `· shots ${out}`)
process.exit(fails.length ? 1 : 0)
