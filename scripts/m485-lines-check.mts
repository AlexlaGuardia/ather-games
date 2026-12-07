// M485 s1: the SIGNED lark arcade line set (docs/lines/arcade-ui-2026-12-06.md, MAIN column only) is what a player
// reads, on prod, at 1280x800 (DESK) and 390x844 touch (PHONE). Scope = s1 + s2 + s4 (12-06b b2-b7): every cabinet. Reads each cabinet's visible strings (innerText, so display:none twins don't count):
//   - mute button: `sound` (sound on), aria-label `turn sound off`; never the old `snd`
//   - each in-scope ready / start / deck / under-board line the doc rules, the DESK or PHONE twin per device
//   - no em dash left in the visible text of a doc'd cabinet, no exception (s4: the panel line + Gravitar tagline signed in 12-06b)
//   - the catalog taglines + each in-scope layout's meta description = the doc's §11 MAIN
//   - SOURCE leg: the lines a fresh load cannot reach (over / clear / map cards) read from the files themselves
// Headless Chrome matches neither (hover: hover) nor (pointer: fine), so the DESK leg copies ArcadeCabinet's desktop
// media block in (as m462 / m481 do) and shows the DESK twin of each <DeskPhone> the same way the real query would.
// Never writes a daily board. Owner-only cabinets need OWNER_KEY.
//   npx tsx --import ./scripts/lib/no-arcade-post.mts scripts/m485-lines-check.mts [--url https://ather.games] [--only id1,id2]
import puppeteer, { type Page } from 'puppeteer-core'
import { existsSync, readFileSync } from 'fs'
import { GAMES } from '../src/lib/games'
const KEY = process.env.OWNER_KEY || (existsSync('.env') ? /OWNER_KEY=(.+)/.exec(readFileSync('.env', 'utf8'))?.[1]?.trim() : undefined)
const flag = (k: string, d: string) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games')
const only = flag('--only', '').split(',').filter(Boolean)
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: boolean, m: string) => { if (!c) fails++; console.log(`${c ? 'PASS' : 'FAIL'} ${m}`) }
const DOC = readFileSync('docs/lines/arcade-ui-2026-12-06.md', 'utf8')
// every expected line below must be quoted in the doc itself (guards against a typo here passing a typo in the page)
const inDoc = (s: string) => DOC.includes(s.replace(/&apos;/g, "'"))
// PHONE twins the doc writes as "same, opening `X`": the opening + the DESK tail are each quoted, the joined line is not
const COMPOSED = new Set(['drag the stick to steer. graze the dross, swallow a seed to take its colour, gather motes to boost. keep eating or you fade. never put your head into another worm.',
  'gates rush in, each tuned to an element. slide to the matching lane before it reaches you. the wrong lane is a wall. tap Hop to clear the gaps.',
  'drag the stick to swim. eat anything smaller than you, slip anything bigger. grow enough and you change. your first bite decides what you become.'])

type Want = { desk?: string[]; phone?: string[]; both?: string[]; deskNot?: string[]; phoneNot?: string[]; bothNot?: string[] }
// the doc'd cabinets in s1 (em-dash rule applies); seedfall + lucernyx carry only the shared mute pair
const WANT: Record<string, Want> = {
  updraft: {
    desk: ['press Space or click to rise. let go and you fall. thread the void-gates.', 'or press Enter · then Space to rise'],
    phone: ['tap to rise. let go and you fall. thread the void-gates.', 'then tap to rise', 'tap to rise · let go to fall'],
    bothNot: ['beat your wings', 'then tap to fly'],
  },
  ward: {
    desk: ['the void is falling on the spires. click the sky to bloom Ather and unmake it before it lands.', 'click the sky · bloom early, the ring takes a moment', 'or press Enter'],
    phone: ['the void is falling on the spires. tap the sky to bloom Ather and unmake it before it lands.', 'tap the sky · bloom early, the ring takes a moment'],
    phoneNot: ['or press Enter', 'click the sky'], deskNot: ['tap the sky'],
  },
  voranyx: {
    desk: ['steer with the mouse or W A S D. graze the dross, swallow a seed to take its colour, gather motes to boost. keep eating or you fade. never put your head into another worm.', 'or press Enter · then steer'],
    phone: ['drag the stick to steer. graze the dross, swallow a seed to take its colour, gather motes to boost. keep eating or you fade. never put your head into another worm.', 'then steer to dive', 'drag the stick to steer · hold boost to surge'],
    bothNot: ['(WASD or your cursor on desktop)'],
  },
  squall: { phone: ['drag the stick to weave the storm'] },
  gravitar: {
    both: ['gravity never lets go. turn and burn to round the wells and gather the cores. each one relights your fuel. touch a world and you\'re done. the edge only turns you back.'],
    desk: ['arrows / WASD'], phoneNot: ['arrows / WASD'], phone: ['◄ ► turn · ▲ thrust'],
  },
  rekindle: {},
  // Vault opens on its title card (default hint: DESK `or press Enter`, PHONE none)
  // (its endless / daily ready card, where the rules line + `or press Space` / `tap to vault` sit, and the deck under a run: SOURCE leg)
  vault: { desk: ['or press Enter'], phoneNot: ['or press Enter'], bothNot: ['tap = short hop'] },
  // s2: Atherdash §1 (the deck shows on phone only: desktop swaps it for the key plate)
  atherdash: {
    desk: ['gates rush in, each tuned to an element. slide to the matching lane before it reaches you. the wrong lane is a wall. press Space to hop the gaps.', 'or press Enter · then hop'],
    // b2 (12-06b SIGNED MAIN): the phone START hint `then slide and hop`; DESK keeps `or press Enter · then hop`
    phone: ['gates rush in, each tuned to an element. slide to the matching lane before it reaches you. the wrong lane is a wall. tap Hop to clear the gaps.', 'slide to the matching lane · hop the gaps', 'then slide and hop'],
    phoneNot: ['or press Enter', 'press Space to hop', 'left · ←', 'hop · space', 'right · →'], deskNot: ['tap Hop', 'then slide and hop'],
    bothNot: ['tap to hop the gaps', 'before each reaches you'],
  },
  // s2: Dewdrop §7 + s3: the 12-06b addendum b1 (held movement; SIGNED MAIN on all four rows): start hint DESK / PHONE twins,
  // the phone deck hint (the key legend `W A S D · move` is a SOURCE leg below). The superseded M467 placeholders must be gone.
  dewdrop: {
    both: ['grab a wildbloom and their collars snap. they deflate and flee, so chase them down. clear the warren.'],
    desk: ['or press Enter · then hold W A S D to roam'],
    phone: ['then hold the pad to roam', 'hold the pad to move · grab a wildbloom · clear the dew'],
    phoneNot: ['or press Enter', 'then hold W A S D to roam'], deskNot: ['then hold the pad to roam'],
    bothNot: ['collars snap — they', 'hold a direction to move', 'let go to stop'],
  },
  // s2: Driftling §3 (+ the HUD `depth` label)
  driftling: {
    desk: ['steer with the mouse or W A S D. eat anything smaller than you, slip anything bigger. grow enough and you change. your first bite decides what you become.', 'or press Enter · then swim'],
    phone: ['drag the stick to swim. eat anything smaller than you, slip anything bigger. grow enough and you change. your first bite decides what you become.', 'then drag to swim', 'drag the stick to swim · eat up the ladder'],
    phoneNot: ['or press Enter', 'steer with the mouse'], deskNot: ['then drag to swim'],
    bothNot: ['touch and drag to swim that way', 'grow enough and you evolve'],
  },
}
const MUTE_ONLY = ['seedfall', 'lucernyx']
// s4: the em-dash exemption (the panel's empty-board line + Gravitar's tagline, once owed to @lark) RETIRED: 12-06b b6/b7
// signed both, so every visible line of a doc'd cabinet is held to the no-em-dash rule with no exception
const NOT_IN_DOC = /$^/g
for (const w of Object.values(WANT)) for (const s of [...(w.desk ?? []), ...(w.phone ?? []), ...(w.both ?? [])]) if (!COMPOSED.has(s) && !inDoc(s)) { ok(false, `check typo: "${s}" is not quoted in the doc`) }

const ids = [...Object.keys(WANT), ...MUTE_ONLY].filter(id => !only.length || only.includes(id))
const DESKTOP_CSS = `document.addEventListener('DOMContentLoaded', () => { for (const s of document.querySelectorAll('style')) { const t = s.textContent || ''; const i = t.indexOf('@media (hover: hover) and (pointer: fine)'); if (i < 0) continue; const a = t.indexOf('{', i); let d = 0, j = a; for (; j < t.length; j++) { if (t[j] === '{') d++; else if (t[j] === '}') { d--; if (d === 0) break } } const st = document.createElement('style'); st.setAttribute('data-m485-desktop', ''); st.textContent = t.slice(a + 1, j) + ' [data-dev=desk]{display:inline !important} [data-dev=phone]{display:none !important}'; document.head.appendChild(st); break } })`
const br = await puppeteer.launch({ protocolTimeout: 120000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio'] })
const norm = (s: string) => s.replace(/\s+/g, ' ').toLowerCase()

async function open(id: string, dev: 'desk' | 'phone'): Promise<Page> {
  const ctx = await br.createBrowserContext(); const p = await ctx.newPage()
  if (dev === 'desk') { await p.setViewport({ width: 1280, height: 800 }); await p.evaluateOnNewDocument(DESKTOP_CSS) }
  else await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 })
  const g = GAMES.find(x => x.id === id)!
  if (g.tier === 'back-room') await p.goto(`${url}/owner?key=${encodeURIComponent(KEY!)}`, { waitUntil: 'domcontentloaded', timeout: 60000 })
  await p.goto(`${url}/${id}`, { waitUntil: 'networkidle2', timeout: 90000 })
  await sleep(1500)
  return p
}

for (const id of ids) {
  const g = GAMES.find(x => x.id === id)
  if (!g || (g.tier === 'back-room' && !KEY)) { console.log(`SKIP ${id} (back-room, no OWNER_KEY)`); continue }
  for (const dev of ['desk', 'phone'] as const) {
    const p = await open(id, dev)
    const r = await p.evaluate(() => {
      const mute = [...document.querySelectorAll('button')].filter(b => b.offsetParent !== null && /^(snd|son|sound|muted)$/i.test(b.innerText.trim()))
      return { text: document.body.innerText, mute: mute.map(b => ({ t: b.innerText.trim(), aria: b.getAttribute('aria-label') })),
        hasScoreLabel: [...document.querySelectorAll('span')].some(s => s.offsetParent !== null && s.childNodes.length === 1 && /^score$/i.test((s.textContent ?? '').trim())),
        hasDepthLabel: [...document.querySelectorAll('span')].some(s => s.offsetParent !== null && s.childNodes.length === 1 && /^depth$/i.test((s.textContent ?? '').trim()) && !!s.nextElementSibling?.classList.contains('tabular-nums')),
        hasSurviveLabel: [...document.querySelectorAll('span')].some(s => s.offsetParent !== null && s.childNodes.length === 1 && /^survive$/i.test((s.textContent ?? '').trim())) }
    })
    const T = norm(r.text)
    const tag = `${id} ${dev}`
    ok(r.mute.length > 0 && r.mute.every(m => /^sound$/i.test(m.t) && m.aria === 'turn sound off'), `${tag}: mute reads "sound" / aria "turn sound off" (${JSON.stringify(r.mute)})`)
    const w = WANT[id]
    if (w) {
      for (const s of [...(w.both ?? []), ...(w[dev] ?? [])]) ok(T.includes(norm(s)), `${tag}: shows "${s}"`)
      for (const s of [...(w.bothNot ?? []), ...((dev === 'desk' ? w.deskNot : w.phoneNot) ?? [])]) ok(!T.includes(norm(s)), `${tag}: no "${s}"`)
      const dashes = r.text.replace(NOT_IN_DOC, '').split('\n').filter(l => l.includes('—'))
      ok(dashes.length === 0, `${tag}: no em dash in visible text${dashes.length ? ' (' + dashes.slice(0, 3).join(' | ') + ')' : ''}`)
      if (id === 'squall') ok(r.hasScoreLabel && !r.hasSurviveLabel, `${tag}: HUD label "score" (not "survive")`)
      if (id === 'driftling') ok(r.hasDepthLabel, `${tag}: HUD label "depth" beside the score`)
      // b7: the side panel's empty board reads the signed line (only when today's board is empty), never the old dash
      ok(!T.includes(norm('no runs yet today — set the pace')), `${tag}: panel no "no runs yet today — set the pace"`)
      if (/no runs yet today/.test(T)) ok(T.includes(norm('no runs yet today · set the pace')), `${tag}: panel empty board "no runs yet today · set the pace"`)
      if (id === 'gravitar') {
        // b4: pick Daily on the title (a mode chip, no run, no post): the signed subline + the shared leader form
        await p.evaluate(() => (document.querySelector('[data-gv-mode=daily]') as HTMLButtonElement | null)?.click()); await sleep(1500)
        const d = await p.evaluate(() => ({ t: document.body.innerText, l: (document.querySelector('[data-leader]') as HTMLElement | null)?.innerText ?? null }))
        ok(norm(d.t).includes(norm('the same wells for everyone today')), `${tag}: daily subline "the same wells for everyone today"`)
        ok(d.l === null || /^daily board · #\d+ · 1\. \S.* \d{1,3}(,\d{3})*$/.test(d.l.trim()), `${tag}: daily leader in the shared form "daily board · #N · 1. name score" (${d.l === null ? 'no #1 today' : d.l})`)
      }
      if (id === 'rekindle') {
        // b5: Endless, START, then the board hint under the board (desk / phone twin)
        await p.evaluate(() => { const b = [...document.querySelectorAll('button')].find(x => /^endless$/i.test((x.textContent || '').trim())); (b as HTMLButtonElement | undefined)?.click() }); await sleep(500)
        await p.evaluate(() => { const b = [...document.querySelectorAll('button')].find(x => /START/.test(x.textContent || '')); (b as HTMLButtonElement | undefined)?.click() }); await sleep(2000)
        const B = norm(await p.evaluate(() => document.body.innerText))
        const want = dev === 'desk' ? 'click to turn · right-click to turn back · keep each colour pure' : 'tap to turn · hold to turn back · keep each colour pure'
        const not = dev === 'desk' ? 'tap to turn · hold to turn back' : 'right-click to turn back'
        ok(inDoc(want) && B.includes(norm(want)), `${tag}: board hint "${want}"`)
        ok(!B.includes(norm(not)) && !B.includes('click a tile to turn it'), `${tag}: board hint has no "${not}" / old "click a tile to turn it"`)
      }
    }
    await p.browserContext().close()
  }
}

// §11: catalog taglines + layout meta (prod HTML)
const TAG: Record<string, string> = {
  manana: 'match three mana · cascades pay more · a sweet little puzzle',
  rekindle: 'route the Ather · relight the dark machines · a cozy conduit puzzle',
  ward: 'the void rains on the spires · bloom Ather to hold the line',
  updraft: 'a spark of Ather rides the rising light · one tap to climb · mind the void',
  voranyx: "a worm of Ather-light in the Silt · eat, grow, boost, don't crash",
  driftling: 'a newborn Rinn adrift · eat small, flee big · the first bite picks your path',
  squall: "a mote of Ather in the void's storm · no shield, no shots · weave and last",
  dewdrop: "a wild Dewbear in the Moglins' burrow · gobble the dew, dodge the collar · snap it with a wildbloom",
  atherdash: 'dash the elemental lanes ahead of the Dying · read the gate, swap in time',
  vault: "a mote of Ather-light runs the greying ground · vault the void's tears · unmake the grey",
  // s4: 12-06b b6 (SIGNED MAIN)
  seedfall: 'guide a Mana Seed down the wind · land it soft to plant · a cozy descent',
  lucernyx: "rekindle the grey, don't slay it · jump to convert, light 3 torches",
  gravitar: 'round the gravity wells, gather the cores · turn and thrust, mind the worlds',
}
const META_S1 = ['manana', 'rekindle', 'ward', 'updraft', 'voranyx', 'squall', 'vault', 'atherdash', 'driftling', 'dewdrop', 'seedfall', 'lucernyx', 'gravitar']
const unent = (s: string) => s.replace(/&#x27;|&#39;|&apos;/g, "'").replace(/&amp;/g, '&').replace(/&quot;/g, '"')
for (const [id, t] of Object.entries(TAG)) {
  ok(inDoc(t), `check typo guard: tagline ${id} quoted in doc`)
  ok(GAMES.find(g => g.id === id)?.tagline === t, `catalog ${id}: games.ts tagline = MAIN`)
}
{
  const ctx = await br.createBrowserContext(); const p = await ctx.newPage(); await p.setViewport({ width: 1280, height: 800 })
  await p.goto(`${url}/arcade/all`, { waitUntil: 'networkidle2', timeout: 90000 }); await sleep(1000)
  const T = norm(await p.evaluate(() => document.body.innerText))
  for (const [id, t] of Object.entries(TAG)) { const g = GAMES.find(x => x.id === id)!; if (g.tier === 'back-room') continue; ok(T.includes(norm(t)), `/arcade/all card ${id}: shows MAIN tagline`) }
  await ctx.close()
}
for (const id of META_S1) {
  // a back-room cabinet's page is gated for a key-less fetch (it serves the site default): its layout is the SOURCE leg below
  if (GAMES.find(g => g.id === id)?.tier === 'back-room') { console.log(`SKIP meta ${id} (back-room: gated fetch; source leg reads its layout)`); continue }
  const html = unent(await (await fetch(`${url}/${id}`)).text())
  const m = [...html.matchAll(/<meta (?:name|property)="(?:description|og:description|twitter:description)" content="([^"]*)"/g)].map(x => x[1])
  ok(m.length >= 3 && m.every(x => x === TAG[id]), `meta ${id}: description x${m.length} = MAIN${m.length && m[0] !== TAG[id] ? ' (got "' + m[0] + '")' : ''}`)
}

// SOURCE leg: lines behind a run (over / clear / map / level cards), read from the files the build ships
const src = (f: string) => readFileSync(f, 'utf8')
ok(/maxMulti\}` : 'none' \}/.test(src('src/app/ward/page.tsx')), `source ward: best chain empty value = "none"`)
ok(src('src/app/rekindle/page.tsx').includes('{fmtScore(used)} turns · par {fmtScore(par)}') /* M495 s3: numbers through the one arcade format */ && inDoc('{used} turns · par {par}'), `source rekindle: clear card "{used} turns · par {par}"`)
ok(src('src/app/rekindle/components/WorldMap.tsx').includes("'· · ·'"), `source rekindle: locked node "· · ·"`)
const vp = src('src/app/vault/page.tsx'), vl = src('src/app/vault/lib/vault.ts')
ok(vp.includes('`${AREAS[a].name} cleared`'), `source vault: "<area> cleared" title`)
ok(vp.includes('the light does not stop. it passes on, still crossing, past where the Mug can follow.'), `source vault: finished line`)
ok(vp.includes('hint="tap for a short hop · hold to float higher"'), `source vault: deck hint "tap for a short hop · hold to float higher"`)
ok(vp.includes('hint={<DeskPhone desk="or press Space" phone="tap to vault" />}'), `source vault: ready hint DESK "or press Space" / PHONE "tap to vault"`)
ok(vp.includes('vault the void&apos;s tears. land on the grey to unmake it and earn one more leap. you cannot hold the light still. carry it.'), `source vault: ready rules line`)
for (const b of ['the light, new. leap the first tears', 'the grey rises. unmake it, chain it', 'grey that has taken root. that, you leap', 'faster, more broken. the Dying presses']) ok(vl.includes(`'${b}'`) && inDoc(b), `source vault blurb: "${b}"`)
// s2 lines behind a run: Atherdash's over line, Driftling's daily board (only up when today's board has a #1)
ok(src('src/app/atherdash/page.tsx').includes(': <>cleared · best {fmtScore(best)}') && !src('src/app/atherdash/page.tsx').includes('gates threaded'), `source atherdash: over line "cleared · best N"`)
ok(src('src/app/driftling/page.tsx').includes('daily board · #{leader.number} · 1. <span'), `source driftling: daily board in the shared form "daily board · #N · 1. name score"`)
ok(src('src/app/vault/Trail.tsx').includes("', play'"), `source vault Trail aria: "level N, play"`)
const dp = src('src/app/dewdrop/page.tsx')
ok(dp.includes(`keyLegend={[{ keys: 'W A S D', label: 'move' }]}`) && inDoc('key legend label: `move` (beside `W A S D`)'), `source dewdrop: key legend "W A S D · move" (b1 signed)`)
ok(dp.includes('hint="hold the pad to move · grab a wildbloom · clear the dew"'), `source dewdrop: deck hint "hold the pad to move · grab a wildbloom · clear the dew"`)
ok(dp.includes('hint={<DeskPhone desk="or press Enter · then hold W A S D to roam" phone="then hold the pad to roam" />}'), `source dewdrop: start hint DESK / PHONE twins (b1 signed)`)
// s4 (12-06b b2-b7, SIGNED MAIN)
ok(src('src/app/atherdash/page.tsx').includes('hint={<DeskPhone desk="or press Enter · then hop" phone="then slide and hop" />}'), `source atherdash: START hint DESK / PHONE twins (b2)`)
{
  const dpg = src('src/app/driftling/page.tsx'), dl = src('src/app/driftling/lib/driftling.ts')
  // MOVED 12-07 (M495, after 79834f70): the over card's lead now comes from lark 12-07a §3 driftlingSummary ('became'
  // past the start tier, 'still a' at it); the b3 'became {tier} · ate' form is held there, not as a page literal.
  const dl1207a = src('src/lib/arcade/lines-1207a.ts')
  ok(dpg.includes('driftlingSummary(tier, START_TIER, tierName, eaten)') && dpg.includes('{s.lead} <span style={{ color: accent }}>{s.name}</span> · ') && dl1207a.includes("return { lead: 'became', name: tierName, tail: `ate ${eaten}` }") && !dpg.includes('reached <span') && inDoc('`became {tier} · ate {N} · {Branch}-line`'), `source driftling: over card "became {tier} · ate {N} · {Branch}-line" (b3, via 12-07a driftlingSummary)`)
  ok(dpg.includes('setTierName(tierLabel(w.tier, w.branch))'), `source driftling: the tier shown is tierLabel (the apex reads the branch's Rinn-kin, not "Apex")`)
  for (const [el, kin] of [['mana', 'Prismstrike'], ['earth', 'Coilguard'], ['water', 'Frilldrift'], ['storm', 'Duskpuff']]) ok(dl.includes(`${el}: '${kin}'`), `source driftling: apex ${el} = ${kin} (CANON game/driftling.md)`)
}
ok(src('src/app/gravitar/page.tsx').includes('daily board · #{leader.number} · 1. <span'), `source gravitar: daily board in the shared form (b4)`)
ok(src('src/app/rekindle/page.tsx').includes('<DeskPhone desk="click to turn · right-click to turn back · keep each colour pure" phone="tap to turn · hold to turn back · keep each colour pure" />'), `source rekindle: board hint DESK / PHONE twins (b5)`)
{
  const pf = src('src/app/_components/ArcadePanelFill.tsx'), pb = src('src/lib/arcade/panel-best.ts')
  ok(pf.includes('no runs yet today · set the pace') && !pf.includes('—  set the pace') && !pf.includes('today — set'), `source panel: empty board "no runs yet today · set the pace" (b7)`)
  ok(pf.includes("daily board{num ? ` · #${num}` : ''}") && pf.includes('loading…'), `source panel: "daily board · #n" + "loading…" (b7 signed as-is)`)
  ok(/label: 'endless'/.test(pb) && pb.includes('label: `daily #${dailyNumber}`'), `source panel-best: "endless" + "daily #n" labels (b7 signed as-is)`)
  for (const id of ['seedfall', 'gravitar', 'lucernyx']) { const L = src(`src/app/${id}/layout.tsx`); ok(L.includes(TAG[id]) && !L.split('\n').some(l => /description:|DESC =/.test(l) && l.includes('—')), `source ${id}/layout.tsx: meta = MAIN, no em dash (b6)`) }
}
for (const f of ['seedfall', 'lucernyx', 'updraft', 'voranyx', 'ward', 'squall', 'gravitar', 'rekindle', 'vault', 'atherdash', 'driftling', 'dewdrop']) ok(!/'son' : 'snd'/.test(src(`src/app/${f}/page.tsx`)), `source ${f}: no snd/son`)

await br.close()
console.log(fails ? `M485 LINES: ${fails} FAIL` : 'M485 LINES: ALL PASS')
process.exit(fails ? 1 : 0)
