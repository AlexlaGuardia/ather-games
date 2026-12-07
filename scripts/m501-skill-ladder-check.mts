// ── M501 SKILL LADDER check (2026-12-07, play lane) ────────────────────────────────────────────────────────────────
// Seeds a known open-world skill save (non-owner, the Ather garden), opens the pack's Skills tab (U), CLICKS a skill and
// asserts its ladder opens: the skill's level bar on top, then rungs where lit <=> the rung's level <= the keeper's level,
// greyed rungs say `Opens at {Skill} {level}`. Forestry at 10 (Goldwood 5 + Shimmeroak 10 lit, Starwillow 20 grey) and
// Rinning at 5 (catches 1-4 + Glowfin Rinstick lit, 7 / 10 grey); Farming's ladder is empty (no level gate in code).
// Back returns to the list; the save is unchanged; 0 page errors. Shots to --out. FAIL before M501 (no ladder).
// ★ s2 (Alex 12-07): the ladder is GROUPED by level: one [data-ladder-group] per distinct rung level, climbing strictly,
// header `Level N`, every rung inside the group of its own level; a grey group's HEADER says `Opens at {Skill} N` (moved
// off each rung). Group lit <=> level <= the keeper's. FAIL before s2 (flat list, no groups).
//   npx tsx scripts/m501-skill-ladder-check.mts [--url https://ather.games] [--out /tmp]
import puppeteer from 'puppeteer-core'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const out = flag('--out', '/tmp'), url = flag('--url', 'https://ather.games')
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))   // pure UI-settle sleeps (no game-time assert here)
const SEED = [
  { id: 'farming', level: 1, xp: 0 }, { id: 'forestry', level: 10, xp: 37 }, { id: 'prospecting', level: 2, xp: 11 },
  { id: 'rinning', level: 5, xp: 5 }, { id: 'alchemy', level: 1, xp: 20 }, { id: 'mana', level: 1, xp: 0 },
]
const b = await puppeteer.launch({ protocolTimeout: 180000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const p = await b.newPage()
await p.setViewport({ width: 1280, height: 800 })
const errs: string[] = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
await p.evaluateOnNewDocument((seed: string) => { try {
  if (!localStorage.getItem('ather:shimmer:birthRune')) localStorage.setItem('ather:shimmer:birthRune', 'star')
  if (!sessionStorage.getItem('skills-seeded')) { localStorage.setItem('open.skills.v1', seed); sessionStorage.setItem('skills-seeded', '1') }
} catch {} }, JSON.stringify(SEED))
await p.goto(`${url}/shimmer/open/ather?spine=0&hour=13`, { waitUntil: 'load', timeout: 180000 })
await p.waitForFunction('!!window.__ather?.state', { timeout: 180000 }); await sleep(3000)
const bad: string[] = [], res: Record<string, unknown> = {}
await p.keyboard.press('KeyU'); await sleep(900)
res.panel = await p.evaluate(() => document.querySelector('[data-panel^="pack-"]')?.getAttribute('data-panel') ?? null)
if (res.panel !== 'pack-skills') bad.push(`panel ${res.panel}`)
await p.screenshot({ path: `${out}/m501-0-list.png` })

async function ladder(id: string) {
  const at = await p.evaluate((sid: string) => { const r = document.querySelector(`[data-skills] [data-skill="${sid}"]`)?.getBoundingClientRect(); return r ? { x: r.x + r.width / 2, y: r.y + r.height / 2 } : null }, id)
  if (!at) { bad.push(`no ${id} row to click`); return null }
  await p.mouse.click(at.x, at.y); await sleep(700)
  return p.evaluate(() => {
    const L = document.querySelector<HTMLElement>('[data-ladder]')
    if (!L) return null
    const bar = L.querySelector<HTMLElement>('[data-skill] .rounded-full > .rounded-full')
    return { skill: L.dataset.ladder, level: Number(L.dataset.level), barTop: !!bar && bar.getBoundingClientRect().top < (L.querySelector('[data-rung]')?.getBoundingClientRect().top ?? 1e9),
      rungs: [...L.querySelectorAll<HTMLElement>('[data-rung]')].map(e => { const g = e.closest<HTMLElement>('[data-ladder-group]')
        return { id: e.dataset.rung, need: Number(e.dataset.need), lit: e.dataset.lit === '1', text: e.textContent ?? '', op: Number(getComputedStyle(e).opacity),
          group: g ? Number(g.dataset.ladderGroup) : null, head: g?.querySelector('[data-group-head]')?.textContent ?? '' } }),
      groups: [...L.querySelectorAll<HTMLElement>('[data-ladder-group]')].map(g => ({ level: Number(g.dataset.ladderGroup), lit: g.dataset.groupLit === '1',
        head: g.querySelector('[data-group-head]')?.textContent ?? '', n: g.querySelectorAll('[data-rung]').length })) }
  })
}
async function back() { await p.click('[data-ladder-back]').catch(() => bad.push('no back button')); await sleep(500) }

const want: Record<string, { level: number; name: string; lit: string[]; grey: string[]; empty?: boolean }> = {
  forestry: { level: 10, name: 'Forestry', lit: ['goldwood_blade', 'shimmeroak_blade'], grey: ['starwillow_blade'] },
  rinning: { level: 5, name: 'Rinning', lit: ['shimmerscale', 'glowfin', 'glowfin_rinstick'], grey: ['moonkoi', 'moonkoi_rinstick', 'crystal_rinn'] },
  farming: { level: 1, name: 'Farming', lit: [], grey: [], empty: true },
}
for (const [id, w] of Object.entries(want)) {
  const L = await ladder(id)
  res[id] = L ? { level: L.level, n: L.rungs.length, lit: L.rungs.filter(r => r.lit).length, groups: L.groups.map(g => `${g.level}:${g.n}${g.lit ? '' : 'g'}`).join(' ') } : null
  if (!L) { bad.push(`${id}: clicking the skill opened no ladder`); continue }
  await p.screenshot({ path: `${out}/m501-${id}.png` })
  const s2Groups = await p.evaluate(() => document.querySelectorAll('[data-ladder-group]').length > 0)
  if (id === 'rinning') {   // the long ladder, scrolled to its greyed end too (the look Alex asked about)
    await p.evaluate(() => { const s = document.querySelector('[data-ladder-rungs]'); if (s) s.scrollTop = 1e6 }); await sleep(400)
    await p.screenshot({ path: `${out}/m501-rinning-end.png` })
    // scrolled to the end, the last group's header stays pinned at the top of the list (sticky): you always see which level
    const pin = await p.evaluate(() => { const s = document.querySelector('[data-ladder-rungs]')!, hs = [...document.querySelectorAll<HTMLElement>('[data-group-head]')]
      const last = hs[hs.length - 1]; return last ? Math.abs(last.getBoundingClientRect().top - s.getBoundingClientRect().top) : 1e9 })
    if (s2Groups && pin > 6) bad.push(`rinning: last group header not pinned when scrolled (${pin.toFixed(0)}px off the top)`)
    await p.evaluate(() => { const s = document.querySelector('[data-ladder-rungs]'); if (s) s.scrollTop = 0 })
  }
  if (L.skill !== id || L.level !== w.level) bad.push(`${id}: ladder says ${L.skill} lv${L.level}`)
  if (w.empty) { if (L.rungs.length) bad.push(`${id}: ${L.rungs.length} rungs, want an empty ladder`) }
  else {
    if (!L.barTop) bad.push(`${id}: the level bar is not above the rungs`)
    for (const r of L.rungs) {
      if (r.lit !== (r.need <= w.level)) bad.push(`${id}/${r.id}: lit=${r.lit} at lv${w.level}, needs ${r.need}`)
      if (r.group !== r.need) bad.push(`${id}/${r.id}: needs ${r.need} but sits in group ${r.group}`)
      if (!r.lit && !r.head.includes(`Opens at ${w.name} ${r.need}`)) bad.push(`${id}/${r.id}: grey rung's group header lacks 'Opens at ${w.name} ${r.need}'`)
      if (!r.lit && r.op > 0.7) bad.push(`${id}/${r.id}: grey rung not greyed (opacity ${r.op})`)
    }
    const lv = L.groups.map(g => g.level), distinct = new Set(L.rungs.map(r => r.need)).size
    if (L.groups.length !== distinct) bad.push(`${id}: ${L.groups.length} groups for ${distinct} distinct levels`)
    for (let i = 1; i < lv.length; i++) if (!(lv[i - 1] < lv[i])) bad.push(`${id}: groups do not climb (${lv[i - 1]} then ${lv[i]})`)
    for (const g of L.groups) {
      if (!g.head.includes(`Level ${g.level}`)) bad.push(`${id}: group ${g.level} header '${g.head}' lacks 'Level ${g.level}'`)
      if (g.lit !== (g.level <= w.level)) bad.push(`${id}: group ${g.level} lit=${g.lit} at lv${w.level}`)
      if (!g.n) bad.push(`${id}: empty group ${g.level}`)
    }
    for (const x of w.lit) if (!L.rungs.find(r => r.id === x && r.lit)) bad.push(`${id}: ${x} not lit`)
    for (const x of w.grey) if (!L.rungs.find(r => r.id === x && !r.lit)) bad.push(`${id}: ${x} not greyed`)
  }
  await back()
  if (!(await p.evaluate(() => !!document.querySelector('[data-skills]')))) bad.push(`${id}: back did not return to the list`)
}
res.saveAfter = await p.evaluate(() => localStorage.getItem('open.skills.v1'))
if (JSON.stringify(JSON.parse(String(res.saveAfter))) !== JSON.stringify(SEED)) bad.push('save changed by viewing')
res.errors = errs.slice(0, 5)
if (errs.length) bad.push('page errors')
console.log(JSON.stringify(res, null, 1))
console.log(bad.length ? `FAIL: ${bad.join('; ')}` : 'PASS')
await b.close(); process.exit(bad.length ? 1 : 0)
