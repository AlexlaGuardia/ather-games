// BETA M371 s1 (sprites, 2026-12-02) + s1b (world, 2026-12-02): the Magi phone home-screen LAYOUT MOCK at /magi/home-mock.
//   Box browser, PUBLIC. Phone leg 390x844 (iPhone UA, touch). s1b = the ruled shape (Mug main mode, Level + Pass,
//   Travelers Path locked till Level 5, Taverns). Asserts:
//   1. /magi/home-mock, ?view=road and ?view=taverns answer 200.
//   2. home: top bar + level chip, season pass, Mug hero with the four regulars (= canon rune-hold.md) + purse 100,
//      mode chip (mug, last played), Travelers Path locked tile, Play, deck strip (5), packet slots (4), 5 tabs with the
//      Path tab locked: all in the first screen.
//   3. road (Travelers Path): 160 distinct milestones, 8 badges at every 20th whose names = CANON_GAPS word for word,
//      lock banner, leaderboard stub (5 rows + you), opens at the bottom (scroll UP).
//   4. taverns: favourites dropdown, the Mug open, >= 1 locked row.
//   5. every view: never the old rank word ('grade') nor 'Magi Road'; no horizontal scroll; every <img> loaded; 0 page errors.
//   6. (s1c) every MOCK_COPY label = lark's batch CANON/game/shimmer-lines-batch-2026-12-02g.md MAIN column, word for word
//      (READ from the file, not copied; SIGNED by Alex 12-03, athernyx 6df610d: H1 = 'Player', H7 = 'Season {n}'). No em dash.
//   7. one 1280x800 desktop sanity shot of home (renders, 0 errors).
//   Shots: <out>/home.png, road.png, road-top.png, taverns.png, desktop.png
//   npx tsx scripts/m371-home-mock-check.mts [--url https://ather.games] [--out docs/looks/m371-2026-12-02b]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync, readFileSync } from 'node:fs'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, '')
const out = flag('--out', 'docs/looks/m371-2026-12-02b'); mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms)); let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails++ }
const errs: string[] = []
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1'
// Canon, read from the files (not copied): the badge ladder (CANON_GAPS, RULED 2026-12-02) and the four regulars (rune-hold.md).
const CANON = process.env.CANON_DIR ?? '/root/athernyx/CANON'
const badgeLine = readFileSync(`${CANON}/CANON_GAPS.md`, 'utf8').split('\n').find(l => l.includes('(20) Consolation Pastry')) ?? ''
const CANON_BADGES = [...badgeLine.matchAll(/\((\d+)\) ([^·(*]+?)\s*(?=·|\.\*\*|$)/g)].map(m => ({ at: +m[1], name: m[2].trim() }))
const regLine = readFileSync(`${CANON}/world/rune-hold.md`, 'utf8').match(/They are \*\*([^*]+)\*\*/)?.[1] ?? ''
const CANON_REGULARS = regLine.split('·').map(s => s.trim()).filter(Boolean)
// lark's labels batch (MAIN column): id (H1..H31, X1..X9) -> every backticked string in the MAIN cell.
const LINES = readFileSync(`${CANON}/game/shimmer-lines-batch-2026-12-02g.md`, 'utf8')
const MAIN: Record<string, string[]> = {}
for (const l of LINES.split('\n')) {
  const c = l.split('|').map(x => x.trim()); const id = c[1]
  // SIGNED 12-03: a struck ~~old~~ value is not MAIN (H1 ~~Keeper~~ -> Player); drop struck spans before reading.
  if (/^[HX]\d+$/.test(id ?? '')) MAIN[id] = [...(c[3] ?? '').replace(/~~[^~]*~~/g, '').matchAll(/`([^`]+)`/g)].map(m => m[1])
}
const M = (id: string, fill: Record<string, string | number> = {}) => {
  const v = MAIN[id]?.[0]; if (v === undefined) throw new Error(`canon label ${id} missing from 12-02g`)
  return v.replace(/\{(\w+)\}/g, (all, k) => (k in fill ? String(fill[k]) : all))
}
ok(Object.keys(MAIN).length === 40, `canon read: 12-02g holds ${Object.keys(MAIN).length} labels (31 + 9)`)
const MUG = M('H29')
ok(CANON_BADGES.length === 8 && CANON_REGULARS.length === 4, `canon read: badges ${CANON_BADGES.map(b => b.at + ' ' + b.name).join(', ')} | regulars ${CANON_REGULARS.join(', ')}`)

const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio'] })
async function open(path: string): Promise<Page> {
  const p = await (await br.createBrowserContext()).newPage()
  p.on('pageerror', e => errs.push(String(e).slice(0, 300)))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.setUserAgent(IPHONE)
  await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true })
  const r = await p.goto(`${url}${path}`, { waitUntil: 'networkidle2', timeout: 120000 })
  ok(r?.status() === 200, `${path} answers ${r?.status()}`)
  await sleep(1200)
  return p
}
const common = async (p: Page, tag: string) => {
  const m = await p.evaluate(() => ({
    sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth,
    imgs: [...document.images].map(i => ({ src: i.src, ok: i.complete && i.naturalWidth > 0 })),
    text: document.querySelector('[data-testid=home-mock]')?.textContent ?? '',
  }))
  ok(m.sw <= m.cw, `${tag}: no horizontal scroll (scrollWidth ${m.sw} <= ${m.cw})`)
  const bad = m.imgs.filter(i => !i.ok)
  ok(m.imgs.length > 0 && bad.length === 0, `${tag}: all ${m.imgs.length} images loaded${bad.length ? ' BAD ' + bad.map(b => b.src).join(',') : ''}`)
  ok(m.text.length > 50 && !/grade/i.test(m.text) && !/magi road/i.test(m.text), `${tag}: no 'grade' / 'Magi Road' in ${m.text.length} chars`)
  ok(!m.text.includes('\u2014'), `${tag}: no em dash on screen`)
}
try {
  const h = await open('/magi/home-mock')
  const v = await h.evaluate(() => {
    const inView = (s: string) => { const e = document.querySelector(s); if (!e) return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.top >= 0 && r.bottom <= innerHeight + 1 }
    const regions = Object.fromEntries(['top-bar', 'level-chip', 'pass', 'hero', 'purse', 'mode-chip', 'path-locked', 'play', 'deck-strip', 'packet-slots', 'tab-bar']
      .map(k => [k, inView(`[data-testid=${k}]`)]))
    return {
      regions,
      level: document.querySelector('[data-testid=level-chip]')?.textContent ?? '',
      regulars: [...document.querySelectorAll('[data-regular]')].map(e => e.textContent),
      purse: document.querySelector('[data-testid=purse]')?.textContent ?? '',
      mode: document.querySelector('[data-testid=mode-chip]')?.getAttribute('data-mode'),
      modeText: document.querySelector('[data-testid=mode-chip]')?.textContent ?? '',
      pathLocked: document.querySelector('[data-testid=path-locked]')?.getAttribute('data-locked'),
      pathText: document.querySelector('[data-testid=path-locked]')?.textContent ?? '',
      cards: document.querySelectorAll('[data-testid=deck-strip] [data-cards2]').length,
      slots: document.querySelectorAll('[data-testid=packet-slots] [data-testid^=packet-]').length,
      tabNames: [...document.querySelectorAll('[data-tab]')].map(e => e.getAttribute('data-tab')),
      pathTabLock: !!document.querySelector('[data-tab=Path] [data-tab-lock]'),
      player: document.querySelector('[data-testid=top-bar] .truncate')?.textContent ?? '',
      marksAria: document.querySelector('[data-testid=marks]')?.getAttribute('aria-label') ?? '',
      passLines: [...document.querySelectorAll('[data-testid=pass] div div, [data-testid=pass] > span')].map(e => e.textContent).filter(Boolean),
      playLines: [...document.querySelectorAll('[data-testid=play] span')].map(e => e.textContent),
      modeLines: [...document.querySelectorAll('[data-testid=mode-chip] span, [data-testid=mode-chip] > div')].map(e => e.textContent),
      pathLines: [...document.querySelectorAll('[data-testid=path-locked] span, [data-testid=path-locked] > div')].map(e => e.textContent),
      deckLines: [...document.querySelectorAll('[data-testid=deck-strip] > div:first-child > *')].map(e => e.textContent),
      packetHead: document.querySelector('[data-testid=packet-slots] > div')?.textContent ?? '',
      packetLabels: [...document.querySelectorAll('[data-testid=packet-slots] [data-testid^=packet-] > span')].map(e => e.textContent),
      tabLabels: [...document.querySelectorAll('[data-tab] > span > span:last-child')].map(e => e.textContent),
    }
  })
  const missing = Object.entries(v.regions).filter(([, x]) => !x).map(([k]) => k)
  ok(missing.length === 0, `home: every region in the first screen${missing.length ? ' MISSING ' + missing.join(',') : ''}`)
  ok(/^Level \d+$/.test(v.level), `home: level chip '${v.level}'`)
  ok(JSON.stringify(v.regulars) === JSON.stringify(CANON_REGULARS), `home: Mug regulars ${v.regulars.join(',')} = canon`)
  ok(/100 Marks/.test(v.purse), `home: purse '${v.purse}'`)
  ok(v.mode === 'mug' && /Kindled Mug/.test(v.modeText) && /Last played/.test(v.modeText), `home: mode chip ${v.mode} '${v.modeText}'`)
  ok(v.pathLocked === 'true' && /Travelers Path/.test(v.pathText) && /Level 5/.test(v.pathText), `home: Travelers Path locked '${v.pathText}'`)
  ok(v.cards === 5, `home: deck strip holds ${v.cards} cards`)
  ok(v.slots === 4, `home: ${v.slots} packet slots`)
  ok(v.tabNames.join(',') === 'Packets,Deck,Play,Path,Taverns' && v.pathTabLock, `home: tabs ${v.tabNames.join(',')}, Path tab locked ${v.pathTabLock}`)
  // 6. labels = 12-02g MAIN, word for word
  const L = (c: boolean, id: string, got: unknown) => ok(c, `label ${id}: ${JSON.stringify(got)}`)
  L(v.player === M('H1') && M('H1') === 'Player', 'H1 (signed 12-03: Player)', v.player)
  L(M('H7', { n: 1 }) === 'Season 1' && v.passLines[0] === 'Season 1', 'H7 (signed 12-03: Season {n})', v.passLines[0])
  L(v.marksAria.endsWith(` ${M('H2')}`), 'H2', v.marksAria)
  L(v.level === M('H3', { n: 3 }), 'H3', v.level)
  L(v.passLines.join('|') === [M('H7', { n: 1 }), M('H5'), M('H6', { n: 7 })].join('|'), 'H7/H5/H6', v.passLines)
  L(v.playLines.join('|') === [M('H8'), M('H9', { tavern: MUG })].join('|'), 'H8/H9', v.playLines)
  L(v.purse === M('H10'), 'H10', v.purse)
  L(v.modeLines.includes(M('H12')) && v.modeLines.includes(M('H11')) && v.modeLines.includes(MUG), 'H12/H11/H29', v.modeLines)
  L(v.pathLines.includes(M('H13')) && v.pathLines.includes(M('H28')) && v.pathLines.includes(`${M('H14', { n: 5 })} · ${M('X2', { n: 3 })}`), 'H13/H28/H14/X2', v.pathLines)
  L(v.deckLines.join('|') === [M('H15'), M('H16')].join('|'), 'H15/H16', v.deckLines)
  L(v.packetHead === M('H17') && v.packetLabels.join('|') === [M('H18'), M('X6', { h: 2, m: 40 }), M('H19'), M('H19')].join('|'), 'H17/H18/X6/H19', [v.packetHead, ...v.packetLabels])
  const tabsWant = [...MAIN.H30]; tabsWant.splice(3, 0, M('H27'))
  L(v.tabLabels.join(',') === tabsWant.join(','), 'H30/H27', v.tabLabels)
  await common(h, 'home')
  await h.screenshot({ path: `${out}/home.png` })

  const r = await open('/magi/home-mock?view=road')
  const rv = await r.evaluate(() => ({
    ms: [...new Set([...document.querySelectorAll('[data-milestone]')].map(e => +e.getAttribute('data-milestone')!))],
    badges: [...document.querySelectorAll('[data-badge]')].map(e => ({ at: +e.getAttribute('data-milestone')!, name: e.getAttribute('data-badge'), shown: e.textContent })),
    banner: document.querySelector('[data-testid=path-lock-banner]')?.textContent ?? '',
    ranks: document.querySelectorAll('[data-testid=leaderboard] [data-rank]').length,
    y: scrollY, max: document.documentElement.scrollHeight - innerHeight,
    head: [...document.querySelectorAll('[data-testid=path] > div:first-child > div')].map(e => e.textContent),
    badgeSubs: [...document.querySelectorAll('[data-badge]')].map(e => e.querySelectorAll('span span')[1]?.textContent ?? ''),
    pipTitles: [...document.querySelectorAll('span[data-milestone]')].map(e => [+e.getAttribute('data-milestone')!, e.getAttribute('title')]),
    bannerLines: [...document.querySelectorAll('[data-testid=path-lock-banner] span')].map(e => e.textContent),
    stakes: document.querySelector('[data-testid=stakes-chip]')?.textContent ?? '',
    lbHead: document.querySelector('[data-testid=leaderboard] > div')?.textContent ?? '',
    rows: [...document.querySelectorAll('[data-testid=leaderboard] [data-rank]')].map(e => [...e.children].map(c => c.textContent)),
  }))
  const msOk = rv.ms.length === 160 && Math.min(...rv.ms) === 1 && Math.max(...rv.ms) === 160
  ok(msOk, `road: ${rv.ms.length} distinct milestones 1..160`)
  const want = [...CANON_BADGES].sort((a, b) => b.at - a.at)
  const badgeOk = rv.badges.length === 8 && rv.badges.every((b, i) => b.at === want[i].at && b.name === want[i].name && b.shown?.includes(want[i].name))
  ok(badgeOk, `road: badges ${rv.badges.map(b => b.at + ' ' + b.name).join(', ')} = canon`)
  ok(/Level 5/.test(rv.banner), `road: lock banner '${rv.banner}'`)
  ok(rv.ranks === 6, `road: leaderboard stub ${rv.ranks} rows (5 + you)`)
  ok(rv.max > 0 && rv.y >= rv.max - 4, `road: starts at the bottom (scrollY ${rv.y} of ${rv.max})`)
  L(rv.head.join('|') === [M('H28'), M('H31', { n: 1 })].join('|'), 'H28/H31', rv.head)
  L(rv.badgeSubs.length === 8 && rv.badgeSubs.every((x, i) => x === M('X7', { n: want[i].at }) && x.startsWith(M('H22') + ' · ') && x.endsWith(M('H21', { n: want[i].at }))), 'X7/H22/H21', rv.badgeSubs.slice(0, 2))
  L(rv.pipTitles.length === 152 && rv.pipTitles.every(([n, t]) => t === M('H21', { n: n as number })), 'H21 pip titles', rv.pipTitles.slice(0, 2))
  L(rv.bannerLines.join('|') === [M('X1').replace('{n}', '5'), M('X2', { n: 3 })].join('|') && M('X1') === M('H14', { n: 5 }), 'X1/X2', rv.bannerLines)
  L(rv.stakes === M('X3') && M('H20') === '{stakes}' && M('X3').startsWith(M('H20')), 'X3/H20 (token)', rv.stakes)
  L(rv.lbHead === `${M('H23')} · ${M('H7', { n: 1 })}`, 'H23', rv.lbHead)
  L(rv.rows.slice(0, 5).every((c, i) => c.join('|') === `#${i + 1}|${M('X4')}|`), 'X4', rv.rows[0])
  L(rv.rows[5]?.join('|') === `|${M('H24')}|${M('X5')}` && M('X5') === M('H13'), 'H24/X5', rv.rows[5])
  await common(r, 'road')
  await r.screenshot({ path: `${out}/road.png` })
  await r.evaluate(() => scrollTo(0, 0)); await sleep(400)
  await r.screenshot({ path: `${out}/road-top.png` })

  const t = await open('/magi/home-mock?view=taverns')
  const tv = await t.evaluate(() => ({
    fav: !!document.querySelector('details[data-testid=favourites] summary'),
    open: [...document.querySelectorAll('[data-tavern][data-locked=false]')].map(e => e.textContent),
    locked: document.querySelectorAll('[data-tavern][data-locked=true]').length,
    favHead: document.querySelector('details[data-testid=favourites] summary span')?.textContent ?? '',
    favLocked: [...document.querySelectorAll('details[data-testid=favourites] > div > span')].slice(1).map(e => e.textContent),
    lockedLines: [...document.querySelectorAll('[data-tavern][data-locked=true]')].map(e => [...e.querySelectorAll('span span')].map(x => x.textContent)),
    mugSub: document.querySelector('[data-tavern=mug] span span:nth-child(2)')?.textContent ?? '',
    stars: [...document.querySelectorAll('[data-testid=taverns] [role=img]')].map(e => e.getAttribute('aria-label')),
  }))
  ok(tv.fav, 'taverns: favourites dropdown')
  ok(tv.open.length === 1 && /Kindled Mug/.test(tv.open[0] ?? ''), `taverns: open ${tv.open.join('|')}`)
  ok(tv.locked >= 1, `taverns: ${tv.locked} locked rows`)
  const L2 = (c: boolean, id: string, got: unknown) => ok(c, `label ${id}: ${JSON.stringify(got)}`)
  L2(tv.favHead === M('H25'), 'H25', tv.favHead)
  L2(tv.favLocked.length === tv.locked && tv.favLocked.every(x => x === M('H26')), 'H26 (favourites)', tv.favLocked)
  L2(tv.lockedLines.every(([n, u]) => n === M('H26') && /^\d+$/.test(u!.replace(M('H14', { n: '' }), ''))), 'H26/H14 (rows)', tv.lockedLines[0])
  L2(tv.mugSub === M('X8') && M('X8') === M('H10'), 'X8', tv.mugSub)
  L2(tv.stars.length === 2 && tv.stars.every(x => x === M('X9')), 'X9 (star a11y)', tv.stars)
  await t.click('details[data-testid=favourites] summary'); await sleep(300)
  await common(t, 'taverns')
  await t.screenshot({ path: `${out}/taverns.png` })
  // 7. desktop sanity: 1280x800, home renders
  const d = await (await br.createBrowserContext()).newPage()
  d.on('pageerror', e => errs.push(String(e).slice(0, 300)))
  await d.setViewport({ width: 1280, height: 800 })
  const dr = await d.goto(`${url}/magi/home-mock`, { waitUntil: 'networkidle2', timeout: 120000 }); await sleep(1200)
  const dh = await d.evaluate(() => !!document.querySelector('[data-testid=play]') && !!document.querySelector('[data-testid=tab-bar]'))
  ok(dr?.status() === 200 && dh, `desktop 1280x800: home renders (${dr?.status()})`)
  await d.screenshot({ path: `${out}/desktop.png` })
  ok(errs.length === 0, `0 page errors${errs.length ? ': ' + errs.join(' | ') : ''}`)
} finally { await br.close() }
console.log(fails ? `${fails} FAIL` : 'ALL PASS')
process.exit(fails ? 1 : 0)
