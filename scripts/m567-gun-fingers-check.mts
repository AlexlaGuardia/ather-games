// BETA M567 s1 (Alex 12-12): THE GUN TUNER'S "(+) Advanced" FINGERS (owner, desktop 1280, box).
// A) a fresh profile: no finger moves saved; every gun's mitts wear today's grip (R = hand-model 'grip', L = 'grip' / 'cradle' per
//    gun) read off __fpGun.fingers(); the Advanced bodies are closed.
// B) under each mitt the toggle opens + closes its body; each finger slider moves that finger only (the posed joint angles); the
//    thumb-back slider moves the right thumb tip off the index (thumbGap up); the value saves per gun (open:gun-tune.v2) and a reload
//    keeps it, another gun stays on today's grip; Reset fingers puts it back. Shots: the right mitt before / thumb back.
//   OWNER_KEY=... npx tsx scripts/m567-gun-fingers-check.mts [--url https://ather.games] [--out docs/looks/m567-s1-2026-12-12]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync, readFileSync } from 'node:fs'
import { HAND_POSES } from '../src/app/shimmer/open/shared/hand-model'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', 'docs/looks/m567-s1-2026-12-12')
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let bad = 0
const say = (ok: boolean, m: string) => { if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', m) }
const DIG = ['index', 'middle', 'flipper', 'thumb'] as const
type Pose = Record<typeof DIG[number], number[]>
const same = (a: number[], b: readonly number[]) => a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) < 1e-6)
const samePose = (p: Pose, q: Pose) => DIG.every(d => same(p[d], q[d]))
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'] })
const errs: string[] = []
const KEY = process.env.OWNER_KEY; if (!KEY) { console.log('FAIL OWNER_KEY not set'); process.exit(1) }

async function page(): Promise<Page> {
  const p = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.goto(`${url}/owner?key=${encodeURIComponent(KEY!)}`, { waitUntil: 'load', timeout: 120000 })
  return p
}
const load = async (p: Page, gun: string) => {
  await p.goto(`${url}/shimmer/dev/guns?gun=${gun}&preview=hip`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => { const f = (window as any).__fpGun; return !!f && !!f.key() && !!f.fingers?.()?.R }, { timeout: 240000 })
  await sleep(800)
}
const fingers = (p: Page) => p.evaluate(() => (window as any).__fpGun.fingers()) as Promise<{ R: { pose: Pose; thumbGap: number; base: string }; L: { pose: Pose; thumbGap: number; base: string } }>
const set = (p: Page, k: string, v: number) => p.evaluate((k, v) => {
  const el = document.querySelector(`[data-knob="${k}"]`) as HTMLInputElement | null; if (!el) return false
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(el, String(v)); el.dispatchEvent(new Event('input', { bubbles: true })); return true
}, k, v)
const afterFrames = (p: Page) => p.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r)))))
const bodyOpen = (p: Page, s: string) => p.evaluate(s => !!document.querySelector(`[data-adv-body="${s}"]`), s)
const toggle = (p: Page, s: string) => p.click(`[data-adv-toggle="${s}"]`)
const shot = async (p: Page, name: string) => { const c = await p.$('canvas'); if (c) await c.screenshot({ path: `${out}/${name}.jpg`, type: 'jpeg', quality: 85 }) }

// A) fresh
{
  const p = await page()
  for (const [gun, lBase] of [['charred-rifle', 'grip'], ['backbone', 'cradle'], ['lance', 'grip']] as const) {
    await load(p, gun)
    const saved = await p.evaluate(() => localStorage.getItem('open:gun-tune.v2'))
    const f = await fingers(p)
    say(!saved, `fresh ${gun}: no tune saved`)
    say(f.R.base === 'grip' && samePose(f.R.pose, HAND_POSES.grip as unknown as Pose), `fresh ${gun}: right mitt = today's grip (${JSON.stringify(f.R.pose.thumb)})`)
    say(f.L.base === lBase && samePose(f.L.pose, HAND_POSES[lBase] as unknown as Pose), `fresh ${gun}: left mitt = today's ${lBase}`)
    say(!(await bodyOpen(p, 'MR')) && !(await bodyOpen(p, 'ML')), `fresh ${gun}: both Advanced closed`)
  }
  await p.browserContext().close()
}

// B) the toggle + sliders
{
  const p = await page(); await load(p, 'charred-rifle')
  for (const s of ['MR', 'ML']) {
    await toggle(p, s); const o1 = await bodyOpen(p, s); await toggle(p, s); const o2 = await bodyOpen(p, s)
    say(o1 && !o2, `${s}: (+) Advanced opens (${o1}) and closes (${!o2})`)
    await toggle(p, s)
  }
  await shot(p, 'a-right-mitt-today')
  for (const [s, slot] of [['MR', 'R'], ['ML', 'L']] as const) {
    const base = (await fingers(p))[slot].pose
    for (const [d, K] of [['index', 'INDEX'], ['middle', 'MIDDLE'], ['flipper', 'FLIPPER'], ['thumb', 'THUMB']] as const) for (const kind of ['CURL', 'SWING']) {
      const k = `${s}_${kind}_${K}`, v = kind === 'CURL' ? -0.5 : 0.4
      const okSet = await set(p, k, v); await afterFrames(p)
      const now = (await fingers(p))[slot].pose
      const moved = DIG.filter(e => !same(now[e], base[e]))
      say(okSet && moved.length === 1 && moved[0] === d, `${k} ${v}: only ${d} moves (moved: ${moved.join(',') || 'none'})`)
      await set(p, k, 0); await afterFrames(p)
    }
    say(samePose((await fingers(p))[slot].pose, base), `${s}: back to today's pose at 0`)
  }
  const g0 = (await fingers(p)).R.thumbGap
  await set(p, 'MR_THUMB_BACK', 0.3); await afterFrames(p)
  const f1 = await fingers(p)
  say(f1.R.thumbGap > g0 + 0.05 && DIG.filter(e => !same(f1.R.pose[e], (HAND_POSES.grip as unknown as Pose)[e])).join() === 'thumb', `thumb back 0.3: the right thumb tip moves off the index (${g0} -> ${f1.R.thumbGap}), thumb only`)
  await sleep(400); await shot(p, 'b-right-mitt-thumb-back')
  const saved = await p.evaluate(() => JSON.parse(localStorage.getItem('open:gun-tune.v2') ?? '{}'))
  say(saved['charred-rifle']?.MR_THUMB_BACK === 0.3, `saved per gun: charred-rifle MR_THUMB_BACK ${saved['charred-rifle']?.MR_THUMB_BACK}`)
  const copy = await p.evaluate(() => document.querySelector('[data-values]')?.textContent ?? '')
  say(copy.includes('"MR_THUMB_BACK":0.3'), 'Copy values carries MR_THUMB_BACK')
  await load(p, 'charred-rifle')
  const f2 = await fingers(p)
  say(Math.abs(f2.R.thumbGap - f1.R.thumbGap) < 1e-4, `a reload keeps it (${f2.R.thumbGap})`)
  await load(p, 'lance')
  say(samePose((await fingers(p)).R.pose, HAND_POSES.grip as unknown as Pose), 'another gun (lance) stays on today\'s grip')
  await load(p, 'charred-rifle'); await toggle(p, 'MR'); await p.click('[data-adv-reset="MR"]'); await afterFrames(p)
  say(samePose((await fingers(p)).R.pose, HAND_POSES.grip as unknown as Pose), 'Reset fingers: back to today\'s grip')
  await p.browserContext().close()
}
// C) M567 labels (12-12d, SIGNED ALL MAIN): the toggle + note read the signed words, verbatim from the canon file; rows 4-13 kept.
{
  const canon = readFileSync('/root/athernyx/CANON/game/shimmer-lines-batch-2026-12-12d.md', 'utf8')
  const main = (key: string) => { const r = canon.split('\n').find(l => l.startsWith(`| \`${key}\``)); return r ? r.split('|')[4].trim() : '' }
  const [plus, minus, note] = [main('dev.guns.fingers.open'), main('dev.guns.fingers.close'), main('dev.guns.fingers.note')]
  say(plus === '(+) Fingers' && minus === '(-) Fingers' && note === 'Fingers round the grip. Minus opens, plus closes.', `canon 12-12d MAIN read: ${plus} / ${minus} / ${note}`)
  const p = await page(); await load(p, 'charred-rifle')
  const txt = (sel: string) => p.evaluate(sel => document.querySelector(sel)?.textContent?.trim() ?? '', sel)
  for (const s of ['MR', 'ML']) {
    say(await txt(`[data-adv-toggle="${s}"]`) === plus, `${s}: closed toggle reads "${await txt(`[data-adv-toggle="${s}"]`)}"`)
    await toggle(p, s)
    say(await txt(`[data-adv-toggle="${s}"]`) === minus, `${s}: open toggle reads "${await txt(`[data-adv-toggle="${s}"]`)}"`)
    say(await txt(`[data-adv-body="${s}"] > span`) === note, `${s}: note reads "${await txt(`[data-adv-body="${s}"] > span`)}"`)
    const labels = await p.evaluate(s => [...document.querySelectorAll(`[data-adv-body="${s}"] label > span:first-child`)].map(e => e.textContent), s)
    const want = ['index curl', 'middle curl', 'ring+pinky curl', 'thumb curl', 'index turn', 'middle turn', 'ring+pinky turn', 'thumb turn', ...(s === 'MR' ? ['thumb back'] : [])]
    const rows = ['curl', 'turn', 'back'].flatMap(k => ['index', 'middle', 'ring', 'thumb'].map(d => main(`dev.guns.fingers.${d}.${k}`)).filter(Boolean))
    say(want.every(w => labels.includes(w)) && want.every(w => rows.includes(w)), `${s}: slider labels = 12-12d MAIN (${labels.join(', ')})`)
    say(await txt(`[data-adv-reset="${s}"]`) === main('dev.guns.fingers.reset'), `${s}: reset chip "${await txt(`[data-adv-reset="${s}"]`)}"`)
  }
  const panel = await p.$('[data-adv="MR"]')
  const box = await p.evaluate(() => { const a = document.querySelector('[data-adv="MR"]')!.getBoundingClientRect(), b = document.querySelector('[data-adv="ML"]')!.getBoundingClientRect(); return { x: Math.min(a.x, b.x) - 12, y: Math.min(a.y, b.y) - 40, w: Math.max(a.right, b.right) - Math.min(a.x, b.x) + 24, h: Math.max(a.bottom, b.bottom) - Math.min(a.y, b.y) + 52 } })
  if (panel) await p.screenshot({ path: `${out}/p4-fingers-labels.jpg`, type: 'jpeg', quality: 88, captureBeyondViewport: true, clip: { x: Math.max(0, box.x), y: Math.max(0, box.y), width: box.w, height: box.h } })
  await p.browserContext().close()
}
say(errs.length === 0, `page errors: ${errs.length} ${errs.slice(0, 3).join(' | ')}`)
await br.close()
console.log(bad ? `M567 s1: ${bad} FAIL` : 'M567 s1: ALL PASS'); process.exit(bad ? 1 : 0)
