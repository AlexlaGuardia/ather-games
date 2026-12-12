// M562 s4 (Alex 12-12 "findings first"): the hands tuner's clear bugs from the s3 findings list, each an assert that failed
// on the s3 build (badc30bd9):
//   (a) Reset to defaults asks first, IN the page (no browser dialog): one click changes nothing, Cancel keeps, Reset all resets
//   (b) the Hold blend slider on 'free' reads the live turn (it read 1.00 whatever the mitt did)
//   (c) an Actions key slider moved off its default reads amber (grey at default)
//   (d) the melee action says on the panel that it edits a copy of punch 1 of the pool
//   (e) every slider row's label column is one width
//   (g) Actions has ONE pause control, and a global Pause set on another tab does not freeze the Actions mitt
// One shot of the Reset confirm (--out). Owner-only page: OWNER_KEY.
//   OWNER_KEY=... npx tsx scripts/m562-s4-findings-check.mts [--url https://ather.games] [--out docs/looks/m562-s4-2026-12-12]
import puppeteer from 'puppeteer-core'
import { mkdirSync, readFileSync } from 'node:fs'
import { installGameClock, waitGameSeconds } from './lib/game-time.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', 'docs/looks/m562-s4-2026-12-12')
mkdirSync(out, { recursive: true })
const KEY = process.env.OWNER_KEY; if (!KEY) { console.log('OWNER_KEY not set'); process.exit(2) }
const POOL = (JSON.parse(readFileSync('docs/handoff/punch-actions-2026-11-22.json', 'utf8')).variants ?? []).length
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const p = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 1280, height: 800 })
const errs: string[] = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
let dialogs = 0; p.on('dialog', d => { dialogs++; void d.dismiss() })
await p.evaluateOnNewDocument('window.__name = (f) => f')
await p.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'load', timeout: 120000 })
let fails = 0
const check = (name: string, c: boolean, detail = '') => { if (!c) fails++; console.log(c ? 'PASS' : 'FAIL', name, detail) }
const click = (sel: string) => p.$eval(sel, el => (el as HTMLElement).click())
const setRange = (sel: string, v: number) => p.$eval(sel, (el, v) => {
  const inp = el as HTMLInputElement, set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
  set.call(inp, String(v)); inp.dispatchEvent(new Event('input', { bubbles: true }))
}, v)
const open = async (q = '') => {
  await p.goto(`${url}/shimmer/dev/hands${q}`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!document.querySelector('[data-preview="actions"]') && !!document.querySelector('canvas') && !!(window as any).__openHands, { timeout: 240000 })
}
const tune = () => p.evaluate(() => JSON.parse(localStorage.getItem('open:hands-tune.v1') ?? 'null')) as Promise<Record<string, number> | null>
const AMBER = 'rgb(232, 176, 74)', GREY = 'rgb(139, 133, 152)'

await open()
await p.evaluate(() => { localStorage.removeItem('open:hands-tune.v1'); localStorage.removeItem('open:rod-grip.v1'); localStorage.removeItem('open:hands-actions.v1') })
await open()
const clk = await installGameClock(p)

// ── (k, l) a fresh browser = Alex's 12-12 tune; his curls only round the rod ──
const T12 = JSON.parse(readFileSync('docs/handoff/hands-tune-2026-12-12.json', 'utf8')) as Record<string, number>
const v12 = JSON.parse(await p.$eval('[data-values]', el => el.textContent ?? '{}')) as Record<string, number>
const bad12 = Object.entries(T12).filter(([k, v]) => k.startsWith('CURL_') ? !(v12[k] === 0 && v12[`GRIP_${k}`] === v) : Math.abs(v12[k] - v) > 1e-9).map(([k]) => k)
check('(k) fresh browser = Alex 12-12 tune (his curls as the GRIP set, open curls 0)', bad12.length === 0, bad12.join(',') || `${Object.keys(T12).length} keys`)
const reachR = () => p.evaluate(() => (window as any).__openHands.reach()) as Promise<number>
await click('[data-preview="rest"]'); await waitGameSeconds(clk, 1.5)
const rRest = await reachR()
await p.screenshot({ path: `${out}/rest-open.jpg`, type: 'jpeg', quality: 80 })
await click('[data-preview="actions"]'); await p.waitForSelector('[data-actions]'); await click('[data-action="rinstick.cast"]'); await click('[data-key="0"]')
await p.waitForFunction(() => !!(window as any).__heldRod?.tip?.(), { timeout: 30000 }); await waitGameSeconds(clk, 1.5)
const rRod = await reachR()
await p.$eval('[data-group="grip"]', el => el.scrollIntoView({ block: 'center' })).catch(() => {}); await sleep(200)
await p.screenshot({ path: `${out}/rod-grip.jpg`, type: 'jpeg', quality: 80 })
await click('[data-action="melee.swing"]'); await waitGameSeconds(clk, 1.5)
const rMelee = await reachR()
check('(l) open hand at Rest, closed round the rod in a rinstick action, open again off it', rRod < rRest - 0.03 && Math.abs(rMelee - rRest) < 1e-3, `reach rest ${rRest.toFixed(3)} rod ${rRod.toFixed(3)} melee ${rMelee.toFixed(3)} m`)

// ── (a) Reset to defaults: in-page confirm ──
await click('[data-preview="rest"]'); await sleep(300)
const x0 = await p.$eval('[data-knob="X"]', el => Number((el as HTMLInputElement).value))
await setRange('[data-knob="X"]', 0.2); await sleep(200)
await click('[data-act="reset-values"]'); await sleep(400)
const afterOne = (await tune())?.X
const box = await p.$('[data-reset-confirm]')
check('(a) one click on Reset to defaults changes nothing', afterOne === 0.2, `X=${afterOne}`)
check('(a) an in-page confirm shows (Reset all + Cancel), no browser dialog', !!box && !!(await p.$('[data-act="reset-confirm"]')) && !!(await p.$('[data-act="reset-cancel"]')) && dialogs === 0, `box=${!!box} dialogs=${dialogs}`)
if (box) { await p.$eval('[data-reset-confirm]', el => el.scrollIntoView({ block: 'center' })); await sleep(300); await p.screenshot({ path: `${out}/reset-confirm.jpg`, type: 'jpeg', quality: 80 }) }
if (await p.$('[data-act="reset-cancel"]')) {
  await click('[data-act="reset-cancel"]'); await sleep(300)
  check('(a) Cancel keeps the values and closes the confirm', (await tune())?.X === 0.2 && !(await p.$('[data-reset-confirm]')), `X=${(await tune())?.X}`)
  await click('[data-act="reset-values"]'); await sleep(300); await click('[data-act="reset-confirm"]'); await sleep(400)
  const xr = await p.$eval('[data-knob="X"]', el => Number((el as HTMLInputElement).value))
  check('(a) Reset all puts the defaults back', Math.abs(xr - x0) < 1e-6 && !(await p.$('[data-reset-confirm]')), `X ${xr} vs default ${x0}`)
} else check('(a) Cancel / Reset all reachable', false, 'no confirm')

// ── (b) Hold blend on 'free' reads the live turn ──
await click('[data-preview="hold"]'); await sleep(300)
await setRange('[data-knob="hold-blend"]', 0); await waitGameSeconds(clk, 1)
await click('[data-act="hold-free"]')
const reads: string[] = []; let off = 0, sawMid = false
for (let i = 0; i < 12; i++) {
  const r = await p.evaluate(() => ({ s: Number((document.querySelector('[data-knob="hold-blend"]') as HTMLInputElement).value), live: (window as any).__fpLive?.hold as number | undefined }))
  if (r.live === undefined || Math.abs(r.s - r.live) > 0.006) off++
  if (r.live !== undefined && r.live < 0.95) sawMid = true
  reads.push(`${r.s.toFixed(2)}/${r.live === undefined ? '?' : r.live.toFixed(2)}`)
  await sleep(40)
}
check('(b) on free the blend slider = the live turn (every read)', off === 0, reads.join(' '))
const final = await p.evaluate(() => ({ s: Number((document.querySelector('[data-knob="hold-blend"]') as HTMLInputElement).value), live: (window as any).__fpLive?.hold }))
console.log(`     (b) saw mid-turn: ${sawMid}; settled slider ${final.s} live ${final.live}`)

// ── (c) Actions key sliders: grey at default, amber once moved ──
await click('[data-preview="actions"]'); await p.waitForSelector('[data-actions]'); await sleep(300)
await click('[data-action="rinstick.cast"]'); await sleep(300)
await click('[data-key="0"]'); await sleep(200)
const keyCol = (k: string) => p.$eval(`label:has([data-keyknob="${k}"]) > span:last-child`, el => getComputedStyle(el).color)
const before = await keyCol('x')
await setRange('[data-keyknob="x"]', 0.4); await sleep(300)
const after = await keyCol('x'), yStill = await keyCol('y')
check('(c) a key value at default reads grey', before === GREY && yStill === GREY, `x ${before}, y ${yStill}`)
check('(c) a key value moved off default reads amber', after === AMBER, after)
await click('[data-act="reset"]'); await sleep(300)
check('(c) Reset action greys it again', (await keyCol('x')) === GREY, await keyCol('x'))

// ── (d) melee: the panel says which punch it edits ──
await click('[data-action="melee.swing"]'); await sleep(300)
const note = await p.$eval('[data-pool-note]', el => el.textContent ?? '').catch(() => '')
check('(d) melee names the punch it edits and the pool size', note.includes(`punch 1 of ${POOL}`) && POOL > 1, JSON.stringify(note.slice(0, 140)))
await click('[data-action="rinstick.cast"]'); await sleep(300)
check('(d) no pool note on the rinstick', !(await p.$('[data-pool-note]')))

// ── (e) one label column width everywhere ──
const widths = new Set<string>()
for (const tab of ['rest', 'run', 'jump', 'cast', 'hold', 'actions']) {
  await click(`[data-preview="${tab}"]`); await sleep(250)
  for (const w of await p.$$eval('aside label', ls => ls.map(l => getComputedStyle(l).gridTemplateColumns.split(' ')[0]).filter(Boolean))) widths.add(w)
}
check('(e) every slider row has the same label column', widths.size === 1, [...widths].join(' '))

// ── (g) one pause on Actions; a global Pause elsewhere does not freeze the Actions mitt ──
await click('[data-preview="actions"]'); await sleep(300)
const pauses = await p.$$eval('aside button', bs => bs.filter(b => /^(Pause|Paused|Play)$/.test((b.textContent ?? '').trim())).length)
check('(g) Actions shows ONE pause/play control', pauses === 1, `${pauses}`)
await click('[data-preview="rest"]'); await sleep(300)
const g = await p.$$eval('aside button', bs => { const b = bs.find(x => (x.textContent ?? '').trim() === 'Pause'); if (b) b.click(); return !!b })
await sleep(300)
await click('[data-preview="actions"]'); await sleep(300)
await click('[data-action="rinstick.cast"]'); await sleep(200)
const playTxt = await p.$eval('[data-act="play"]', el => el.textContent)
if (playTxt === 'Play') await click('[data-act="play"]')
const R = () => p.evaluate(() => (window as any).__openHands.R()) as Promise<{ x: number; y: number; z: number }>
let moved = 0, a0 = await R()
for (let i = 0; i < 6; i++) { await waitGameSeconds(clk, 0.25); const b = await R(); moved += Math.abs(a0.x - b.x) + Math.abs(a0.y - b.y) + Math.abs(a0.z - b.z); a0 = b }
check('(g) global Pause set on Rest; the Actions mitt still plays', g && moved > 0.01, `paused-on-rest=${g} moved ${moved.toFixed(4)} m`)

// ── (h-j) rotation sliders labelled by what they do; Rest's missing roll (REST_YAW) ──
type Q = [number, number, number, number]
const qR = () => p.evaluate(() => (window as any).__openHands.R().q) as Promise<Q>
const axisOf = (a: Q, b: Q) => { const m = (x: Q, y: Q): Q => [x[3] * y[0] + x[0] * y[3] + x[1] * y[2] - x[2] * y[1], x[3] * y[1] - x[0] * y[2] + x[1] * y[3] + x[2] * y[0], x[3] * y[2] + x[0] * y[1] - x[1] * y[0] + x[2] * y[3], x[3] * y[3] - x[0] * y[0] - x[1] * y[1] - x[2] * y[2]]
  let d = m(b, [-a[0], -a[1], -a[2], a[3]]); if (d[3] < 0) d = d.map(v => -v) as Q; const n = Math.hypot(d[0], d[1], d[2]) || 1; return [d[0] / n, d[1] / n, d[2] / n] }
await click('[data-preview="rest"]'); await sleep(300)
const labels = async () => Object.fromEntries(await p.$$eval('[data-label]', ls => ls.map(l => [l.getAttribute('data-label'), (l.textContent ?? '').trim()])))
const lr = await labels()
check('(i) Rest: PITCH = flip, ROLL = turn, REST_YAW = roll (measured words)', lr.PITCH === 'flip' && lr.ROLL === 'turn' && lr.REST_YAW === 'roll', JSON.stringify({ PITCH: lr.PITCH, ROLL: lr.ROLL, REST_YAW: lr.REST_YAW }))
await click('[data-preview="hold"]'); await sleep(300)
const lh = await labels()
check('(i) Hold: PITCH = flip, YAW = roll, ROLL = turn', lh.HOLD_PITCH === 'flip' && lh.HOLD_YAW === 'roll' && lh.HOLD_ROLL === 'turn', JSON.stringify({ P: lh.HOLD_PITCH, Y: lh.HOLD_YAW, R: lh.HOLD_ROLL }))
for (const [tab, k] of [['jump', 'JUMP_PITCH'], ['cast', 'CAST_PITCH']]) { await click(`[data-preview="${tab}"]`); await sleep(250); const l = await labels(); check(`(i) ${tab}: ${k} = flip`, l[k] === 'flip', l[k]) }
const vals = JSON.parse(await p.$eval('[data-values]', el => el.textContent ?? '{}')) as Record<string, number>
const shipped = JSON.parse(readFileSync('docs/handoff/hands-tune-2026-12-11.json', 'utf8')) as Record<string, number>
check('(j) defaults unchanged: the 12-11 tune + REST_YAW 0 in Copy values', vals.REST_YAW === 0 && Object.entries(shipped).every(([k, v]) => Math.abs(vals[k] - v) < 1e-4), `REST_YAW=${vals.REST_YAW}`)
/** the glove's attitude once it stops moving (the rig eases every output): read until two reads 1/4 game-s apart agree */
const qSettled = async () => { let a = await qR(); for (let i = 0; i < 40; i++) { await waitGameSeconds(clk, 0.25, { minRealS: 0.2 }); const b = await qR(); if (Math.abs(a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]) > 1 - 1e-9) return b; a = b } return a }
await click('[data-preview="rest"]'); await sleep(200)
// (g) left the global Pause ON (Rest freezes, as it should): let go of it first
if ((await p.$eval('[data-act="pause-all"]', el => el.textContent)) === 'Paused') await click('[data-act="pause-all"]')
await waitGameSeconds(clk, 1)
const q0 = await qSettled()
await setRange('[data-knob="REST_YAW"]', 0.3)
const q1 = await qSettled(), ax = axisOf(q0, q1)
console.log(`     (j) q0 ${q0.map(v => v.toFixed(4))} q1 ${q1.map(v => v.toFixed(4))}`)
check('(j) REST_YAW rolls the right glove about the view\'s forward axis; the other two stay put', Math.abs(ax[2]) > 0.99 && Math.abs(ax[0]) < 0.02 && Math.abs(ax[1]) < 0.12, ax.map(v => v.toFixed(3)).join(','))
check('(j) REST_YAW saves in the one tune', (await tune())?.REST_YAW === 0.3, String((await tune())?.REST_YAW))
await click('[data-preview="actions"]'); await sleep(300); await click('[data-action="rinstick.cast"]'); await sleep(300); await click('[data-key="0"]'); await sleep(200)
const la = await labels()
check('(i) Actions key 1 + rod grip: every rotation knob named flip / turn / roll', ['pitch', 'roll', 'yaw', 'ROD_TILT', 'ROD_TURN', 'ROD_ROLL'].every(k => ['flip', 'turn', 'roll'].includes(la[k])), JSON.stringify(Object.fromEntries(['pitch', 'roll', 'yaw', 'ROD_TILT', 'ROD_TURN', 'ROD_ROLL'].map(k => [k, la[k]]))))
await p.screenshot({ path: `${out}/actions-labels.jpg`, type: 'jpeg', quality: 80 })
await click('[data-preview="rest"]'); await sleep(300); await p.screenshot({ path: `${out}/rest-labels.jpg`, type: 'jpeg', quality: 80 })

check('no page errors', errs.length === 0, errs.join(' | '))
await p.evaluate(() => { localStorage.removeItem('open:hands-tune.v1'); localStorage.removeItem('open:hands-actions.v1') })
await br.close()
console.log(fails ? `FAILS ${fails}` : 'ALL PASS')
process.exit(fails ? 1 : 0)
