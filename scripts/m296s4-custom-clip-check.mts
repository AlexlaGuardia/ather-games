// BETA M296 s4: CUSTOM CLIPS in the animation editor (/shimmer/dev/anim). OWNER, phone 390x844.
// Proves: "New clip" validates the name (lowercase-dash, no built-in name); a Keeper clip made from a copy of run carries run's tracks
// and is saved at once as custom; a key + Save lands; a loop custom's seam is sealed; after a RELOAD it is listed under Custom, opens
// with its key and plays; built-ins show no Delete; Rename / Duplicate / Delete work (checked through the route's GET); the route
// refuses a custom clip on a built-in name (409); a spirit clip from the REST POSE has no base and no tracks, a bone key poses the
// bone from bind, and it survives a reload; 0 page errors.
// ★ anim-clips.json holds Alex's live saves: this check only ever writes keys named zz-check-*, removes every one of them at the end
// (read the route, remove its own), and asserts every other key is still there, unchanged.
//   OWNER_KEY=... npx tsx scripts/m296s4-custom-clip-check.mts [--url https://ather.games] [--file src/app/shimmer/open/shared/anim-clips.json] [--shots dir] [--spirit spirit:luminore-rigged]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync, readFileSync } from 'fs'
import { dismissStartCard } from './lib/start-card.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), shots = flag('--shots', ''), FILE = flag('--file', ''), SPIRIT = flag('--spirit', 'spirit:luminore-rigged'), KEY = process.env.OWNER_KEY
if (shots) mkdirSync(shots, { recursive: true })
if (!KEY) { console.error('no OWNER_KEY'); process.exit(2) }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms)); let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails++ }
const errs: string[] = []
const TAG = 'zz-check-', N1 = `${TAG}wave`, N1R = `${TAG}wave-r`, N2 = `${TAG}wave-dup`, NS = `${TAG}stretch`
type Clip = { dur: number; loop: boolean; base?: string; custom?: boolean; tracks: Record<string, { t: number; p?: number[]; r?: number[]; s?: number }[]> }
type St = { custom: boolean; customs: string[]; rig: string; clip: string; key: string; u: number; playing: boolean; loop: boolean; dirty: boolean; ready: boolean; data: Clip; rigs: number; track: string }

const br = await puppeteer.launch({ protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
let P0: Page | null = null, before: Record<string, Clip> | null = null
const getAll = (P: Page) => P.evaluate(async () => (await (await fetch('/shimmer/save-anim', { cache: 'no-store' })).json()).clips) as Promise<Record<string, Clip>>
const post = (P: Page, body: unknown) => P.evaluate(async (b: string) => (await fetch('/shimmer/save-anim', { method: 'POST', headers: { 'content-type': 'application/json' }, body: b })).status, JSON.stringify(body))
try {
const P = P0 = await (await br.createBrowserContext()).newPage(); await P.setViewport({ width: 390, height: 844, deviceScaleFactor: 1 })
P.on('pageerror', e => errs.push(String(e).slice(0, 300)))
await P.evaluateOnNewDocument('window.__name = (f) => f')
await P.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(() => {})
await sleep(1500)
await P.evaluateOnNewDocument(() => { const f = window.fetch.bind(window)
  window.fetch = (u, i) => ((i?.method ?? 'GET').toUpperCase() !== 'GET' && !String(u).includes('/shimmer/save-anim')) ? Promise.resolve(new Response('{}', { status: 200 })) : f(u, i)
  navigator.sendBeacon = () => true })
const st = () => P.evaluate(() => (window as unknown as { __anim?: { state: () => unknown } }).__anim?.state() ?? null) as Promise<St | null>
const seek = (u: number) => P.evaluate((u: number) => (window as unknown as { __anim: { seek: (u: number) => void } }).__anim.seek(u), u)
const quat = (n: string) => P.evaluate((n: string) => (window as unknown as { __anim: { quat: (n: string) => number[] | null } }).__anim.quat(n), n)
const setInput = (sel: string, v: string) => P.evaluate((sel: string, v: string) => {
  const el = document.querySelector(sel) as HTMLInputElement | null; if (!el) return false
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })); return true
}, sel, v)
// DOM clicks only (see m296-anim-editor-check: a puppeteer click stopped rAF on the box's swiftshader)
const tap = (sel: string) => P.evaluate((sel: string) => { const e = document.querySelector(sel) as HTMLElement | null; e?.click(); return !!e }, sel).then(f => { if (!f) ok(false, `tap ${sel}: missing`); return f })
const has = (sel: string) => P.evaluate((sel: string) => !!document.querySelector(sel), sel)
const text = (sel: string) => P.evaluate((sel: string) => document.querySelector(sel)?.textContent ?? '', sel)
const shot = (n: string) => shots ? P.screenshot({ path: `${shots}/${n}.png` }) : Promise.resolve()
const waitFor = async (f: () => Promise<boolean>, ms = 60000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await f().catch(() => false)) return true; await sleep(400) } return false }
const openEditor = async () => {
  await P.goto(`${url}/shimmer/dev/anim`, { waitUntil: 'domcontentloaded', timeout: 90000 }).catch(() => {})
  await dismissStartCard(P).catch(() => {})
  return waitFor(async () => !!(await st())?.ready && (await st())!.rigs > 0, 90000)
}
const customOpts = () => P.evaluate(() => [...document.querySelectorAll('[data-pick=clip] optgroup[label=Custom] option')].map(o => (o as HTMLOptionElement).value))

ok(await openEditor(), 'editor opens')
before = await getAll(P)
for (const k of Object.keys(before)) if (k.includes(`/${TAG}`)) { await post(P, { key: k, remove: true }); delete before[k] }   // a crashed earlier run's leftovers
console.log(`  (${Object.keys(before).length} saved clips before: ${Object.keys(before).join(', ')})`)

// ── A: New clip on the Keeper, from run ──
await tap('[data-act=new-clip]')
ok(await has('[data-clip-form=new]'), 'New clip form opens')
await setInput('[data-field=clip-name]', 'Happy Wave'); await sleep(200)
ok(/lowercase/.test(await text('[data-form-err]')) && await P.$eval('[data-act=clip-form-ok]', e => (e as HTMLButtonElement).disabled), `bad name refused: "${await text('[data-form-err]')}"`)
await setInput('[data-field=clip-name]', 'run'); await sleep(200)
ok(/built-in/.test(await text('[data-form-err]')), `built-in name refused: "${await text('[data-form-err]')}"`)
await setInput('[data-field=clip-name]', N1); await sleep(200)
ok((await text('[data-form-err]')) === 'OK', 'good name accepted')
await P.select('[data-field=clip-from]', 'run'); await sleep(200)
ok(await P.$eval('[data-field=clip-loop]', e => (e as HTMLInputElement).checked), 'from run: loop on (run loops)')
await setInput('[data-field=clip-dur]', '0.8'); await sleep(200)
await shot('a-new-form')
await tap('[data-act=clip-form-ok]')
ok(await waitFor(async () => { const x = await st(); return !!x && x.clip === N1 && x.custom && !x.dirty }), `created + saved keeper/${N1} (${(await st())?.key})`)
let s = (await st())!
const runTracks = Object.keys(s.data.tracks)
ok(runTracks.length >= 3 && s.data.dur === 0.8 && s.data.loop && s.data.custom === true, `copy of run: tracks ${runTracks.join(',')}, dur ${s.data.dur}, custom ${s.data.custom}`)
ok((await customOpts()).includes(N1), 'listed under Custom')
ok(await has('[data-act=del-clip]') && await has('[data-act=rename-clip]') && await has('[data-act=dup-clip]'), 'custom clip: rename / duplicate / delete shown')

// key it: a hand key mid-clip, save
ok((await st())!.track === 'hand-r', `posing track hand-r (${(await st())!.track})`)
await seek(0.37); await sleep(200)
await setInput('[data-chan=p1]', '0.31'); await sleep(400)
s = (await st())!
ok(!!s.data.tracks['hand-r']?.some(k => Math.abs(k.t - 0.3667) < 0.005 && k.p?.[1] === 0.31) && s.dirty, `hand-r key at u 0.367 (${s.data.tracks['hand-r']?.length} keys)`)
const tl = s.data.tracks['hand-r'], first = tl[0], last = tl[tl.length - 1]
ok(last.t === 1 && JSON.stringify(first.p) === JSON.stringify(last.p), 'loop custom: end key = start key (seam sealed)')
await tap('[data-act=save]')
ok(await waitFor(async () => !(await st())!.dirty && /saved/.test(await text('[data-status]'))), `saved: ${await text('[data-status]')}`)
if (FILE) { const j = JSON.parse(readFileSync(FILE, 'utf-8')); ok(j[`keeper/${N1}`]?.custom === true && j[`keeper/${N1}`].tracks['hand-r'].some((k: { p?: number[] }) => k.p?.[1] === 0.31), `in ${FILE} with custom: true`) }
const srv = await getAll(P)
ok(srv[`keeper/${N1}`]?.custom === true && srv[`keeper/${N1}`].tracks['hand-r'].some(k => k.p?.[1] === 0.31), 'route GET: custom + the key')
ok(await post(P, { key: 'keeper/walk', clip: { dur: 1, loop: true, tracks: {}, custom: true } }) === 409, 'route refuses a custom clip on a built-in name (409)')
ok(await post(P, { key: `keeper/${N1}`, clip: { dur: 1, loop: true, tracks: {} } }) === 409, 'route refuses a built-in save over a custom clip (409)')

// ── B: reload -> listed under Custom, opens with its key, plays ──
ok(await openEditor(), 'reload')
ok((await customOpts()).includes(N1), `after reload: under Custom (${(await customOpts()).join(',')})`)
await P.select('[data-pick=clip]', N1)
ok(await waitFor(async () => { const x = await st(); return !!x && x.clip === N1 && x.custom && !!x.data.tracks['hand-r']?.some(k => k.p?.[1] === 0.31) }), 'opens with its key')
const u0 = (await st())!.u; await sleep(300); const u1 = (await st())!.u
ok((await st())!.playing && Math.abs(u1 - u0) > 0.02, `plays in the editor (u ${u0.toFixed(3)} -> ${u1.toFixed(3)})`)
await shot('b-custom-reloaded')

// ── C: built-ins can't be deleted ──
await P.select('[data-pick=clip]', 'run'); await sleep(400)
ok((await st())!.clip === 'run' && !(await has('[data-act=del-clip]')) && !(await has('[data-act=rename-clip]')), 'built-in run: no Delete / Rename')
await P.select('[data-pick=clip]', N1); await sleep(400)

// ── D: rename / duplicate / delete ──
await tap('[data-act=rename-clip]'); await setInput('[data-field=clip-name]', N1R); await sleep(200); await tap('[data-act=clip-form-ok]')
ok(await waitFor(async () => (await st())!.clip === N1R), `renamed -> ${(await st())?.clip}`)
let all = await getAll(P)
ok(!!all[`keeper/${N1R}`]?.custom && !all[`keeper/${N1}`] && all[`keeper/${N1R}`].tracks['hand-r'].some(k => k.p?.[1] === 0.31), 'route: new key holds the clip, old key gone')
await tap('[data-act=dup-clip]'); await setInput('[data-field=clip-name]', N2); await sleep(200); await tap('[data-act=clip-form-ok]')
ok(await waitFor(async () => (await st())!.clip === N2), `duplicated -> ${(await st())?.clip}`)
all = await getAll(P)
ok(!!all[`keeper/${N2}`]?.custom && !!all[`keeper/${N1R}`] && JSON.stringify(all[`keeper/${N2}`].tracks) === JSON.stringify(all[`keeper/${N1R}`].tracks), 'route: duplicate = same tracks, both listed')
await tap('[data-act=del-clip]'); await sleep(200)
ok(/Really/.test(await text('[data-act=del-clip]')), 'delete asks once more')
await tap('[data-act=del-clip]')
ok(await waitFor(async () => (await st())!.clip !== N2), `deleted, editor back on ${(await st())?.clip}`)
all = await getAll(P)
ok(!all[`keeper/${N2}`] && !!all[`keeper/${N1R}`], 'route: duplicate gone, the other stays')

// ── E: a spirit clip from the REST POSE ──
await P.select('[data-pick=rig]', SPIRIT)
ok(await waitFor(async () => { const x = await st(); return !!x && x.rig === SPIRIT && x.ready && !!x.data.base }, 90000), `${SPIRIT} opens`)
await tap('[data-act=new-clip]'); await setInput('[data-field=clip-name]', NS); await sleep(200)
await tap('[data-field=clip-loop]'); await sleep(100)   // one-shot
await setInput('[data-field=clip-dur]', '1.5'); await sleep(200)
ok(await P.$eval('[data-field=clip-from]', e => (e as HTMLSelectElement).value) === '', 'start from: rest pose')
await tap('[data-act=clip-form-ok]')
ok(await waitFor(async () => { const x = await st(); return !!x && x.clip === NS && x.custom }), `created ${SPIRIT}/${NS}`)
s = (await st())!
ok(!s.data.base && Object.keys(s.data.tracks).length === 0 && !s.data.loop && s.data.dur === 1.5, `rest pose: no base, no tracks, one-shot, 1.5 s (base ${s.data.base})`)
const bones = await P.evaluate(() => [...document.querySelectorAll('[data-pick=track] option')].map(o => (o as HTMLOptionElement).value))
const bone = bones[Math.min(3, bones.length - 1)]
await P.select('[data-pick=track]', bone); await sleep(200)
await seek(0); await sleep(200); await tap('[data-act=add-key]'); await sleep(200)
await seek(0.5); await sleep(200); await setInput('[data-chan=r0]', '0.6'); await sleep(400)
await tap('[data-act=save]')
ok(await waitFor(async () => !(await st())!.dirty), 'spirit custom saved')
await seek(0); await sleep(400); const q0 = await quat(bone)
await seek(0.5); await sleep(400); const q1 = await quat(bone)
const ang = q0 && q1 ? 2 * Math.acos(Math.min(1, Math.abs(q0[0] * q1[0] + q0[1] * q1[1] + q0[2] * q1[2] + q0[3] * q1[3]))) : -1
ok(Math.abs(ang - 0.6) < 0.05, `${bone} posed from bind: ${ang.toFixed(3)} rad between u 0 and u 0.5 (keyed 0 -> 0.6)`)
await shot('e-spirit-rest')
ok(await openEditor(), 'reload')
await P.select('[data-pick=rig]', SPIRIT)
ok(await waitFor(async () => { const x = await st(); return !!x && x.rig === SPIRIT && x.ready }, 90000), 'spirit again')
await sleep(500)
ok((await customOpts()).includes(NS), 'spirit custom listed under Custom after reload')
await P.select('[data-pick=clip]', NS)
ok(await waitFor(async () => { const x = await st(); return !!x && x.clip === NS && !x.data.base && !!x.data.tracks[bone]?.some(k => Math.abs((k.r?.[0] ?? 0) - 0.6) < 0.01) }), 'opens with its bone key, still no base')
} catch (e) { ok(false, `threw: ${e}`) }
finally {
  if (P0) {
    const now = await getAll(P0).catch(() => ({} as Record<string, Clip>))
    for (const k of Object.keys(now)) if (k.includes(`/${TAG}`)) await post(P0, { key: k, remove: true })
    const after = await getAll(P0).catch(() => null)
    ok(!!after && !Object.keys(after).some(k => k.includes(`/${TAG}`)), 'every zz-check-* key removed')
    if (after && before) {
      // Alex may save while this runs: every key he had before is still there, and only our keys were ever touched
      const lost = Object.keys(before).filter(k => !(k in after))
      ok(lost.length === 0, `no saved clip lost (${Object.keys(after).length} now${lost.length ? ', LOST ' + lost.join(',') : ''})`)
    }
    if (FILE) ok(!Object.keys(JSON.parse(readFileSync(FILE, 'utf-8'))).some(k => k.includes(`/${TAG}`)), 'file clean again')
  }
  ok(errs.length === 0, `0 page errors${errs.length ? ': ' + errs.join(' | ') : ''}`)
  await br.close()
}
console.log(fails ? `FAILED ${fails}` : 'ALL PASS')
process.exit(fails ? 1 : 0)
