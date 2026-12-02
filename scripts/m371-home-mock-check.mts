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
//   Shots: <out>/home.png, road.png, road-top.png, taverns.png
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
  await common(h, 'home')
  await h.screenshot({ path: `${out}/home.png` })

  const r = await open('/magi/home-mock?view=road')
  const rv = await r.evaluate(() => ({
    ms: [...new Set([...document.querySelectorAll('[data-milestone]')].map(e => +e.getAttribute('data-milestone')!))],
    badges: [...document.querySelectorAll('[data-badge]')].map(e => ({ at: +e.getAttribute('data-milestone')!, name: e.getAttribute('data-badge'), shown: e.textContent })),
    banner: document.querySelector('[data-testid=path-lock-banner]')?.textContent ?? '',
    ranks: document.querySelectorAll('[data-testid=leaderboard] [data-rank]').length,
    y: scrollY, max: document.documentElement.scrollHeight - innerHeight,
  }))
  const msOk = rv.ms.length === 160 && Math.min(...rv.ms) === 1 && Math.max(...rv.ms) === 160
  ok(msOk, `road: ${rv.ms.length} distinct milestones 1..160`)
  const want = [...CANON_BADGES].sort((a, b) => b.at - a.at)
  const badgeOk = rv.badges.length === 8 && rv.badges.every((b, i) => b.at === want[i].at && b.name === want[i].name && b.shown?.includes(want[i].name))
  ok(badgeOk, `road: badges ${rv.badges.map(b => b.at + ' ' + b.name).join(', ')} = canon`)
  ok(/Level 5/.test(rv.banner), `road: lock banner '${rv.banner}'`)
  ok(rv.ranks === 6, `road: leaderboard stub ${rv.ranks} rows (5 + you)`)
  ok(rv.max > 0 && rv.y >= rv.max - 4, `road: starts at the bottom (scrollY ${rv.y} of ${rv.max})`)
  await common(r, 'road')
  await r.screenshot({ path: `${out}/road.png` })
  await r.evaluate(() => scrollTo(0, 0)); await sleep(400)
  await r.screenshot({ path: `${out}/road-top.png` })

  const t = await open('/magi/home-mock?view=taverns')
  const tv = await t.evaluate(() => ({
    fav: !!document.querySelector('details[data-testid=favourites] summary'),
    open: [...document.querySelectorAll('[data-tavern][data-locked=false]')].map(e => e.textContent),
    locked: document.querySelectorAll('[data-tavern][data-locked=true]').length,
  }))
  ok(tv.fav, 'taverns: favourites dropdown')
  ok(tv.open.length === 1 && /Kindled Mug/.test(tv.open[0] ?? ''), `taverns: open ${tv.open.join('|')}`)
  ok(tv.locked >= 1, `taverns: ${tv.locked} locked rows`)
  await t.click('details[data-testid=favourites] summary'); await sleep(300)
  await common(t, 'taverns')
  await t.screenshot({ path: `${out}/taverns.png` })
  ok(errs.length === 0, `0 page errors${errs.length ? ': ' + errs.join(' | ') : ''}`)
} finally { await br.close() }
console.log(fails ? `${fails} FAIL` : 'ALL PASS')
process.exit(fails ? 1 : 0)
