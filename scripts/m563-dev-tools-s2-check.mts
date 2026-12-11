// M563 s2 (12-11): the dev-tools polish fixes, asserted on prod at 1280x800.
//   OWNER_KEY=... npx tsx scripts/m563-dev-tools-s2-check.mts [--url https://ather.games] [--legs hub,looks,blueprints,birth,gallery] [--out dir]
//   box browser (owner): hub,looks,blueprints,birth,gallery,s3   ·   EliteDesk only (they draw 3D worlds): terrain (owner), k (non-owner)
//   M563 s3 (12-11): the Craft/Sim/Evolution/Moves hub tabs and six dev pages were removed. The hub leg now reads the tabs that
//   remain; leg `s3` walks every remaining hub tab (bar Creative mode: it draws the Wilds) + every registered dev page: no page
//   error, every same-origin link answers < 400, and the removed tabs/pages are gone.
// NOTHING IS SAVED: every non-GET to the site is aborted, except the Look review's POST, which is answered HERE with a
// fake ok (request.respond), so Kill / Undo can be driven without touching board/reviews.json. Storage is a fresh context.
import puppeteer from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
import { DEV_PAGES } from '../src/app/shimmer/dev/templates/dev-pages'

const arg = (k: string, d: string) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d }
const url = arg('url', 'https://ather.games')
const legs = arg('legs', 'hub,looks,blueprints,birth,gallery,s3').split(',')
const out = arg('out', 'docs/looks/m563-s2-2026-12-11'); mkdirSync(out, { recursive: true })
const KEY = process.env.OWNER_KEY
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: unknown, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails++ }

const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser',
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })

async function page(owner: boolean) {
  const p = await (await br.createBrowserContext()).newPage()
  await p.setViewport({ width: 1280, height: 800 })
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  const posts: string[] = [], bad: string[] = []
  p.on('response', r => { if (r.status() >= 400 && r.url().startsWith(url) && !r.url().includes('/cdn-cgi/')) bad.push(`${r.status()} ${r.url().replace(url, '')}`) })
  await p.setRequestInterception(true)
  p.on('request', r => {
    const u = r.url(), m = r.method()
    if (m === 'GET' || m === 'HEAD' || m === 'OPTIONS' || !u.startsWith(url)) { r.continue(); return }
    posts.push(`${m} ${u.replace(url, '')} ${r.postData() ?? ''}`)
    if (u.includes('/shimmer/save-look-review')) {
      const b = JSON.parse(r.postData() ?? '{}')
      const review = b.verdict === 'clear' ? null : { verdict: b.verdict, ...(b.note ? { note: b.note } : {}), at: new Date().toISOString() }
      r.respond({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, review }) })
    } else r.abort()
  })
  if (owner) {
    if (!KEY) { console.log('OWNER_KEY not set'); process.exit(2) }
    await p.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'load', timeout: 120000 })
  }
  return { p, posts, bad }
}
const hScroll = (p: any) => p.evaluate(() => document.scrollingElement!.scrollWidth - innerWidth)
const rectOf = (p: any, sel: string) => p.evaluate((s: string) => { const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: b.height, bottom: b.bottom, right: b.right } }, sel)
const btnByText = (p: any, re: string) => p.evaluate((src: string) => [...document.querySelectorAll('button')].filter(b => new RegExp(src).test((b.textContent ?? '').trim())).length, re)

if (legs.includes('hub')) {   // #1 the dead 'Deploy to Game' button + Ctrl-K entry
  const { p, posts } = await page(true)
  for (const m of ['spirits', 'fair']) {   // M563 s3: tools / skills were removed; the remaining tabs
    await p.goto(`${url}/shimmer/dev?mode=${m}`, { waitUntil: 'networkidle2', timeout: 120000 }); await sleep(2500)
    ok(await btnByText(p, '^(Deploy to Game|Building\\.\\.\\.|Deployed!|Build failed)$') === 0, `#1 hub ?mode=${m}: no Deploy to Game button`)
  }
  await p.keyboard.down('Control'); await p.keyboard.press('KeyK'); await p.keyboard.up('Control'); await sleep(600)
  await p.keyboard.type('deploy'); await sleep(500)
  const pal = await p.evaluate(() => document.body.innerText)
  ok(!/Deploy to Game/.test(pal), '#1 Ctrl-K "deploy": no Deploy to Game entry')
  await p.screenshot({ path: `${out}/1-hub-palette.jpg`, type: 'jpeg', quality: 70 })
  ok(!posts.some(x => x.includes('/shimmer/deploy')), '#1 nothing POSTed /shimmer/deploy')
  await p.close()
}

if (legs.includes('looks')) {   // #8 Kill asks first, Undo takes back the last click, image buttons >= 24 px + labelled
  const { p, posts } = await page(true)
  await p.goto(`${url}/shimmer/dev/looks`, { waitUntil: 'networkidle2', timeout: 120000 }); await sleep(2000)
  const tiny = await p.evaluate(() => [...document.querySelectorAll('button')].filter(b => { const r = b.getBoundingClientRect(); return r.width > 0 && (r.width < 24 || r.height < 24) }).map(b => `${(b.textContent || b.getAttribute('aria-label') || '?').trim().slice(0, 20)} ${Math.round(b.getBoundingClientRect().width)}x${Math.round(b.getBoundingClientRect().height)}`))
  ok(tiny.length === 0, `#8 no button under 24 px (${tiny.slice(0, 4).join(', ')})`)
  const unl = await p.evaluate(() => [...document.querySelectorAll('[data-look-open]')].filter(b => !(b.getAttribute('aria-label') ?? '').trim()).length)
  ok(unl === 0, `#8 every look-open button is labelled (${unl} not)`)
  const card = await p.evaluate(() => document.querySelector('[data-card]')?.getAttribute('data-card') ?? null)
  ok(!!card, `#8 a card to drive (${card})`)
  if (card) {
    const n0 = posts.length
    await p.click(`[data-card="${card}"] [data-v="kill"]`); await sleep(400)
    ok(posts.length === n0 && !!(await p.$(`[data-card="${card}"] [data-kill-ask]`)), '#8 Kill asks first: confirm shown, nothing sent')
    await p.screenshot({ path: `${out}/8-looks-kill-ask.jpg`, type: 'jpeg', quality: 70 })
    await p.click(`[data-card="${card}"] [data-kill-no]`); await sleep(300)
    ok(posts.length === n0 && !(await p.$('[data-kill-ask]')), '#8 Cancel closes the ask, nothing sent')
    const before = await p.evaluate((c: string) => document.querySelector(`[data-card="${c}"] [data-verdict]`)?.getAttribute('data-verdict') ?? null, card)
    const pick = before === 'later' ? 'keep' : 'later'
    await p.click(`[data-card="${card}"] [data-v="${pick}"]`); await sleep(800)
    ok(posts.length === n0 + 1 && !!(await p.$('[data-undo]')), `#8 ${pick} (faked save) shows Undo`)
    await p.click('[data-undo]'); await sleep(800)
    const sent = posts[posts.length - 1] ?? ''
    const after = await p.evaluate((c: string) => document.querySelector(`[data-card="${c}"] [data-verdict]`)?.getAttribute('data-verdict') ?? null, card)
    ok(posts.length === n0 + 2 && sent.includes(before ? `"verdict":"${before}"` : '"verdict":"clear"') && after === before && !(await p.$('[data-undo]')), `#8 Undo puts back ${before ?? 'no verdict'} (now ${after})`)
    await p.screenshot({ path: `${out}/8-looks-undone.jpg`, type: 'jpeg', quality: 70 })
  }
  const other = posts.filter(x => !x.includes('/shimmer/save-look-review'))
  ok(other.every(x => /client-log|\/cdn-cgi\/rum|\/api\/(log|vitals|beacon)/.test(x)), `#8 no other write left the page (aborted anyway): ${other.map(x => x.slice(0, 60)).join(' | ')}`)
  await p.close()
}

if (legs.includes('blueprints')) {   // #4 no console 404s from the house-blueprints asks
  const { p, bad } = await page(true)
  await p.goto(`${url}/shimmer/dev/blueprints`, { waitUntil: 'networkidle2', timeout: 120000 }); await sleep(3000)
  const bp404 = bad.filter(x => x.includes('house-blueprints'))
  ok(bp404.length === 0, `#4 Worktable: no house-blueprints 404 (${bp404.length}: ${bp404.slice(0, 2).join(', ')})`)
  const st = await p.evaluate(() => JSON.stringify((window as any).__worktable?.status?.() ?? {}))
  ok(/blockout|blueprint/.test(st), `#4 Worktable lot status still filled: ${st.slice(0, 120)}`)
  await p.close()
}

if (legs.includes('birth')) {   // #14 the neighbour runes' names no longer show through the description
  const { p } = await page(true)
  await p.goto(`${url}/shimmer/play3d/birth`, { waitUntil: 'networkidle2', timeout: 120000 }); await sleep(2500)
  const names = await p.evaluate(() => {
    const vis = (e: Element) => { let o = 1; for (let n: Element | null = e; n; n = n.parentElement) o *= +getComputedStyle(n).opacity; return o }
    return [...document.querySelectorAll('div')].filter(d => d.children.length === 0 && /^[A-Z][a-z]+$/.test((d.textContent ?? '').trim()) && +getComputedStyle(d).fontSize.replace('px', '') >= 20)
      .map(d => ({ t: d.textContent!.trim(), o: Math.round(vis(d) * 100) / 100 }))
  })
  const ghosts = names.filter(n => n.o < 0.9)
  ok(names.some(n => n.o >= 0.9) && ghosts.length === 0, `#14 birth: one rune name, no ghost names (${JSON.stringify(names)})`)
  await p.screenshot({ path: `${out}/14-birth.jpg`, type: 'jpeg', quality: 70 })
  await p.close()
}

if (legs.includes('gallery')) {   // #16 no empty Inspector; Size + Copy/Reset above the fold
  const { p } = await page(true)
  await p.goto(`${url}/shimmer/dev?mode=spirits`, { waitUntil: 'networkidle2', timeout: 120000 }); await sleep(4000)
  const body = await p.evaluate(() => document.body.innerText)
  ok(!body.includes('No details available'), '#16 gallery: no empty Inspector column')
  const copy = await rectOf(p, '[data-gallery-size-copy]')
  const slider = await p.evaluate(() => { const e = document.querySelector('[data-gallery-size-slider]'); return e ? e.getBoundingClientRect().bottom : null })
  ok(!!copy && copy.bottom <= 800 && slider !== null && slider <= 800, `#16 Size slider (${slider}) + Copy values (bottom ${copy?.bottom}) above the fold`)
  await p.screenshot({ path: `${out}/16-gallery.jpg`, type: 'jpeg', quality: 70 })
  // M563 s3: the Items tab (the only one that filled the Inspector) was removed; its assert moved to leg s3 (Items is gone)
  await p.close()
}

if (legs.includes('terrain')) {   // #3 Creative mode: Publish + History above the fold, the stale-draft badge (EliteDesk only)
  const { p } = await page(true)
  await p.goto(`${url}/shimmer/dev?mode=terrain`, { waitUntil: 'networkidle2', timeout: 180000 }); await sleep(8000)
  const pubBtn = await p.evaluate(() => { const b = [...document.querySelectorAll('button')].find(x => /publish to players/i.test(x.textContent ?? '')); return b ? b.getBoundingClientRect().bottom : null })
  const hist = await rectOf(p, '[data-testid="history"]')
  ok(pubBtn !== null && pubBtn <= 800 && !!hist && hist.y < 800, `#3 Publish (bottom ${pubBtn}) + History (top ${hist?.y}) above the fold`)
  const ago = await p.evaluate(() => document.querySelector('[data-testid="saved-ago"]')?.textContent ?? '')
  const badge = await p.evaluate(() => document.querySelector('[data-testid="stale-draft"]')?.textContent ?? null)
  const h = /saved (\d+) h ago/.exec(ago), old = !!h && +h[1] >= 3 && /unpublished/.test(ago)
  ok(old ? !!badge : true, `#3 stale draft badge: '${badge}' (saved-ago '${ago.trim()}')`)
  const dark = await p.evaluate(() => { const c = document.querySelector('canvas') as HTMLCanvasElement | null; if (!c) return 'no canvas'; const r = c.getBoundingClientRect(); return `${Math.round(r.width)}x${Math.round(r.height)}` })
  console.log(`INFO #3 canvas ${dark} (Fly view: see the shot)`)
  await p.screenshot({ path: `${out}/3-terrain.jpg`, type: 'jpeg', quality: 70 })
  await p.close()
}

if (legs.includes('k')) {   // #15 K = the ground look is the owner's: a non-owner's K writes nothing
  const { p } = await page(false)
  await p.goto(`${url}/shimmer/open/ather`, { waitUntil: 'load', timeout: 180000 }); await sleep(8000)
  await p.mouse.click(640, 400).catch(() => {})
  for (let i = 0; i < 2; i++) { await p.keyboard.press('KeyK'); await sleep(400) }
  const lk = await p.evaluate(() => localStorage.getItem('ather.look2'))
  ok(lk === null, `#15 non-owner K on open/ather: ground look untouched (ather.look2=${lk})`)
  await p.close()
}

if (legs.includes('s3')) {   // M563 s3: folds/removals + a walk of everything that remains
  const { p, posts, bad } = await page(true)
  const errs: string[] = []
  p.on('pageerror', e => errs.push(String(e).slice(0, 160)))
  const sameOrigin = () => p.evaluate((o: string) => [...new Set([...document.querySelectorAll('a[href]')].map(a => (a as HTMLAnchorElement).href)
    .filter(h => h.startsWith(o) && !h.includes('#')))], url) as Promise<string[]>
  const links = new Set<string>()
  // the hub: index + the tabs that remain (Creative mode skipped on the box: it renders the Wilds)
  await p.goto(`${url}/shimmer/dev`, { waitUntil: 'load', timeout: 120000 }); await sleep(3000)
  const idx = await p.evaluate(() => document.body.innerText)
  ok(!/\b(Alchemy|Farming|Day\/Night|Evolution)\b/.test(idx), 's3 hub index: no Craft / Sim / Evolution editors listed')
  ok(!/Moglin Looks|Friends Bench|Greg and Blue|Vault map editor|Crucible editor|SFX vibe lab/.test(idx), 's3 hub index: the six removed pages are not listed')
  for (const h of await sameOrigin()) links.add(h)
  for (const m of ['spirits', 'fair']) {
    await p.goto(`${url}/shimmer/dev?mode=${m}`, { waitUntil: 'load', timeout: 120000 }); await sleep(3500)
    const tabs = await p.evaluate(() => [...document.querySelectorAll('button, a')].map(b => (b.textContent ?? '').trim()))
    ok(tabs.includes('Animate') && tabs.includes('Move Workbench') && !tabs.includes('Moves') && !tabs.includes('Evolution'), `s3 hub ?mode=${m}: Spirits row = Gallery, Fair events + Animate / Move Workbench links, no Moves / Evolution tab`)
    ok(!tabs.includes('Craft') && !tabs.includes('Sim'), `s3 hub ?mode=${m}: no Craft / Sim group`)
    for (const h of await sameOrigin()) links.add(h)
  }
  const animHref = await p.evaluate(() => (([...document.querySelectorAll('a')].find(a => a.textContent?.trim() === 'Animate') as HTMLAnchorElement | undefined)?.getAttribute('href')))
  ok(animHref === '/shimmer/dev/anim', `s3 Animate = a link to /shimmer/dev/anim (${animHref})`)
  await p.screenshot({ path: `${out}/s3-hub-spirits.jpg`, type: 'jpeg', quality: 70 })
  await p.goto(`${url}/shimmer/dev?mode=items`, { waitUntil: 'load', timeout: 120000 }); await sleep(2500)
  ok(!(await p.evaluate(() => /item details/i.test(document.body.innerText))) && new URL(p.url()).pathname === '/shimmer/dev', 's3 ?mode=items: the Items pixel editor is gone (lands on the index)')
  await p.goto(`${url}/shimmer/dev?mode=anim`, { waitUntil: 'load', timeout: 120000 }); await sleep(3000)
  ok(new URL(p.url()).pathname === '/shimmer/dev/anim', `s3 old ?mode=anim bookmark hops to /shimmer/dev/anim (${new URL(p.url()).pathname})`)
  // every registered dev page
  for (const dp of DEV_PAGES) {
    const n0 = errs.length
    const r = await p.goto(`${url}${dp.path}`, { waitUntil: 'load', timeout: 180000 }).catch(e => { errs.push(`${dp.path} goto ${String(e).slice(0, 80)}`); return null })
    await sleep(3500)
    ok(!!r && r.status() < 400 && errs.length === n0, `s3 page ${dp.path}: ${r?.status()} , ${errs.length - n0} page errors${errs.length > n0 ? ' ' + errs.slice(n0).join(' | ') : ''}`)
    for (const h of await sameOrigin()) links.add(h)
  }
  // the asset ledger: audio = one link to Game sounds; the keeper body: no Doll vs Rayman tab
  await p.goto(`${url}/shimmer/dev/assets`, { waitUntil: 'load', timeout: 120000 }); await sleep(2000)
  ok(await p.evaluate(() => document.querySelector('[data-audio-link]')?.getAttribute('href') === '/shimmer/dev/sounds' && !document.querySelector('[data-audio-row]')), 's3 asset ledger: audio = a link to Game sounds, no repeated table')
  await p.goto(`${url}/shimmer/dev/keeper-body`, { waitUntil: 'load', timeout: 120000 }); await sleep(3000)
  ok(!(await p.evaluate(() => /Doll vs Rayman/.test(document.body.innerText))), 's3 keeper body: no Doll vs Rayman tab')
  // removed pages answer 404 (owner cookie set, so a 404 is the route, not the gate)
  for (const gone of ['/shimmer/dev/moglin-looks', '/shimmer/dev/friends', '/shimmer/dev/greg-blue', '/vault/dev', '/nolmir/dev', '/nolmir/sfx-lab']) {
    const st = await p.evaluate(async (u: string) => (await fetch(u, { cache: 'no-store' })).status, gone)
    ok(st === 404, `s3 removed ${gone}: ${st}`)
  }
  const vs = await p.evaluate(async () => (await fetch('/vault/dev/save', { cache: 'no-store' })).status)
  ok(vs === 200, `s3 /vault/dev/save (the live vault reads it) still answers: ${vs}`)
  // no dead link anywhere we walked
  const dead: string[] = []
  for (const h of links) {
    const st = await p.evaluate(async (u: string) => { try { return (await fetch(u, { cache: 'no-store' })).status } catch { return 0 } }, h)
    if (st >= 400 || st === 0) dead.push(`${st} ${h.replace(url, '')}`)
  }
  ok(links.size > 10 && dead.length === 0, `s3 ${links.size} same-origin links walked, dead: ${dead.join(', ') || 'none'}`)
  const writes = posts.filter(x => !x.includes('/cdn-cgi/'))   // Cloudflare's RUM beacon is not a site write (aborted anyway)
  ok(writes.length === 0, `s3 nothing written (${writes.length} non-GET: ${writes.slice(0, 3).map(x => x.slice(0, 120)).join(' | ')})`)
  console.log(`INFO s3 4xx responses seen: ${bad.length ? bad.slice(0, 8).join(', ') : 'none'}`)
  await p.close()
}

await br.close()
console.log(fails ? `${fails} FAIL` : 'ALL PASS')
process.exit(fails ? 1 : 0)
