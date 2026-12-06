// ── M407 THE BIRTH PICK, on the live page at 1280 (play lane 12-03) ────────────────────────────────────────────────────
// A fresh profile: BE BORN (the real tap), Looks good, then the KIT: the tactical row offers 4-5 words with the keeper's own
// one-rune word first; pick a DIFFERENT rune's tactical + the last glove word, Ready. Then: the HUD's Q plate names the pick,
// Q spends mana (it cast), the X plate names the glove word, the pick is stored, Greg's gems were never given, and a reload
// keeps it all with no gate. 0 page errors.
//   npx tsx scripts/m407-birth-pick-check.mts [--url https://ather.games] [--out dir]
import { mkdirSync } from 'node:fs'
import puppeteer, { type Page } from 'puppeteer-core'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', '')
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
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
const ls = (p: Page) => p.evaluate(() => Object.fromEntries(Object.keys(localStorage).map(k => [k, localStorage.getItem(k)])) as Record<string, string>)
const plates = (p: Page) => p.evaluate(() => document.querySelector('[data-hud="casts"]')?.textContent ?? '')
try {
  const p = await (await br.createBrowserContext()).newPage()
  await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=13`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!(window as any).__ather?.state, { timeout: 240000 })
  ok(await poll(() => p.evaluate(() => !!document.querySelector('[data-panel="birth"]')), 90000), '1. the birth gate shows')
  ok(await tapText(p, /^BE BORN/), '1. tapped BE BORN')
  ok(await poll(() => p.evaluate(() => !!document.querySelector('[data-creator-done]')), 45000), '1. the look follows the birth')
  await (await p.$('[data-creator-done]'))?.click()
  ok(await poll(() => p.evaluate(() => !!document.querySelector('[data-panel="birth-kit"]')), 20000), '2. the KIT follows the look')
  const birth = Object.entries(await ls(p)).find(([k]) => k.endsWith('ather:shimmer:birthRune'))?.[1] ?? ''
  const kit = await p.evaluate(() => ({
    tac: [...document.querySelectorAll<HTMLElement>('[data-kit-row="tactical"] [data-kit-move]')].map(e => ({ id: e.dataset.kitMove!, name: e.querySelector('div')?.textContent ?? '', on: e.getAttribute('aria-pressed') === 'true' })),
    ult: [...document.querySelectorAll<HTMLElement>('[data-kit-row="ultimate"] [data-kit-move]')].map(e => ({ id: e.dataset.kitMove!, name: e.querySelector('div')?.textContent ?? '', on: e.getAttribute('aria-pressed') === 'true' })),
  }))
  console.log(`   birth ${birth} · tacticals ${kit.tac.map(t => t.id)} · ultimates ${kit.ult.map(t => t.id)}`)
  ok(kit.tac.length >= 4 && kit.tac.length <= 5, `2. 4-5 tacticals on the element lane (${kit.tac.length})`)
  ok(kit.tac[0]?.on === true && kit.ult[0]?.on === true, '2. both rows start on a pick (Ready always works)')
  ok(kit.ult.length >= 1, `2. at least one glove word (${kit.ult.length})`)
  if (out) { mkdirSync(out, { recursive: true }); await p.screenshot({ path: `${out}/a-kit.png` }) }
  const tac = kit.tac[kit.tac.length - 1], ult = kit.ult[kit.ult.length - 1]
  await p.click(`[data-kit-move="${tac.id}"]`); await p.click(`[data-kit-move="${ult.id}"]`); await sleep(400)
  ok(await p.evaluate((id: string) => document.querySelector(`[data-kit-move="${id}"]`)?.getAttribute('aria-pressed') === 'true', tac.id), `3. picked ${tac.name} (not the own-rune word ${kit.tac[0]?.name})`)
  if (out) await p.screenshot({ path: `${out}/b-picked.png` })
  await (await p.$('[data-kit-done]'))?.click()
  ok(await poll(() => p.evaluate(() => !document.querySelector('[data-panel="birth-kit"]')), 15000), '3. Ready closes the kit')
  ok(await poll(async () => (await p.evaluate(() => (window as any).__ather?.zone?.())) === 'glade', 120000), '3. the first frame is the Glade')
  const store = await ls(p)
  const pick = Object.entries(store).find(([k]) => k.endsWith('ather:shimmer:birthMove'))?.[1] ?? ''
  ok(pick.includes(`"tactical":"${tac.id}"`) && pick.includes(`"birth":"${birth}"`), `4. the pick is stored (${pick})`)
  ok(!Object.entries(store).some(([k, v]) => k.endsWith('open.errand.v1') && /given/.test(v ?? '')), "4. Greg's gems never given")
  await sleep(4000); await p.mouse.click(640, 400); await sleep(800)
  ok(await poll(async () => { const t = await plates(p); return t.includes(tac.name) && t.includes(ult.name) }, 30000), `5. HUD plates name the pick: "${await plates(p)}"`)
  const mana0 = await p.evaluate(() => (window as any).__ather.mana())
  await p.keyboard.press('KeyQ')
  let mana1 = mana0
  for (const t0 = Date.now(); Date.now() - t0 < 6000 && mana1 >= mana0 - 5; await sleep(250)) mana1 = await p.evaluate(() => (window as any).__ather.mana())
  ok(mana1 < mana0 - 5, `5. Q cast ${tac.name}: mana ${Number(mana0).toFixed(0)} -> ${Number(mana1).toFixed(0)}`)
  if (out) await p.screenshot({ path: `${out}/c-cast.png` })
  await p.reload({ waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!(window as any).__ather?.state, { timeout: 240000 })
  await sleep(8000)
  ok(!(await p.evaluate(() => !!document.querySelector('[data-panel="birth"], [data-panel="birth-kit"]'))), '6. reload: no gate, no kit')
  await p.mouse.click(640, 400); await sleep(800)
  ok(await poll(async () => (await plates(p)).includes(tac.name), 30000), `6. reload: Q still ${tac.name} ("${await plates(p)}")`)
  ok(errs.length === 0, `7. page errors: ${errs.length} ${errs.join(' | ')}`)
} finally { await br.close() }
console.log(fails ? `FAIL (${fails})` : 'PASS'); process.exit(fails ? 1 : 0)
