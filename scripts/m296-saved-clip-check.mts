// BETA M296 s2 (world, 2026-11-29): A SAVED SPIRIT / MANA'MAL CLIP PLAYS IN THE GAME. The editor saves a spirit / Mana'mal clip as
// per-bone offsets on its glb clip (anim-clips.json, owner route /shimmer/save-anim); the game layers them on the mixer
// (shared/anim-offsets.ts, window.__animOffsets probe: per bone the angle off the mixer's own pose).
//   --save    OWNER: save a TEST offset (b_tail1 turn x +0.4 rad, whole clip) on spirit:vulnyx-rigged/idle + manamal:drifthorn-rigged/idle
//             through the route the editor's Save calls. REFUSES if either key is already saved (never overwrites Alex's clip); the
//             route merges into whatever is in the file. Then commit anim-clips.json + build.
//   (default) verify, owner, 0 page errors (the /dev gallery at 1440x900: desktop-first; the companion preview at 390x844):
//             spirit  /shimmer/dev?mode=spirits&spirit=1 (Vulnyx, the gallery's SpiritModel -> makeRigBody, the garden's body):
//                     idle -> b_tail1 sits 0.40 rad off the glb pose; walk (no offset saved) -> 0
//             manamal same page ?manamal=drifthorn: idle -> 0.40, walk -> 0; and the companions preview (the keeper's Follower path):
//                     the model's b_tail1 reaches 0.40 while she stands
//   --gone    verify the test keys are OUT of the build: no offset layer for either rig
//   --hop     OWNER: the hub's /shimmer/dev?mode=anim forwards to the full-screen editor /shimmer/dev/anim
//   --remove  OWNER: remove both test keys (only those keys; the rest of the file is untouched)
//   OWNER_KEY=... npx tsx scripts/m296-saved-clip-check.mts [--save|--remove|--gone] [--url https://ather.games]
import puppeteer, { type Page } from 'puppeteer-core'
import { dismissStartCard } from './lib/start-card.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), KEY = process.env.OWNER_KEY
let MODE = process.argv.includes('--hop') ? 'hop' : process.argv.includes('--save') ? 'save' : process.argv.includes('--remove') ? 'remove' : process.argv.includes('--gone') ? 'gone' : 'verify'
if (!KEY) { console.error('no OWNER_KEY'); process.exit(2) }
const SP = 'spirit:vulnyx-rigged', MM = 'manamal:drifthorn-rigged', BONE = 'b_tail1', R = 0.4
const KEYS = [`${SP}/idle`, `${MM}/idle`]
const TEST = { dur: 1, loop: true, base: 'idle', tracks: { [BONE]: [{ t: 0, r: [R, 0, 0] }, { t: 1, r: [R, 0, 0] }] } }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms)); let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails++ }
const br = await puppeteer.launch({ protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
async function page(desk = false) {   // the /dev gallery is desktop-first (m274's gallery case runs 1440 too): its stage only draws there
  const ctx = await br.createBrowserContext(), p = await ctx.newPage(); await p.setViewport(desk ? { width: 1440, height: 900 } : { width: 1280, height: 800 })
  const errs: string[] = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.goto(`${url}/owner?key=${encodeURIComponent(KEY!)}`, { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(() => {}); await sleep(1500)
  await p.goto(`${url}/api/owner`, { waitUntil: 'load', timeout: 60000 })
  const owner = await p.evaluate(() => fetch('/api/owner', { cache: 'no-store' }).then(r => r.json()).then(d => !!d.owner))
  ok(owner, 'profile is the owner'); if (!owner) process.exit(2)
  errs.length = 0
  return { ctx, p, errs }
}
type Off = { rig: string; bones: Record<string, { angle: number; dist: number }> }
const offs = (p: Page) => p.evaluate(() => ((window as any).__animOffsets?.list?.() ?? []) as Off[])
/** the largest b_tail1 angle seen on a rig over n samples (0 = no layer) */
async function angle(p: Page, rig: string, n = 6) {
  let best = 0, layer = false
  for (let i = 0; i < n; i++) { for (const o of await offs(p)) if (o.rig === rig) { layer = true; best = Math.max(best, o.bones[BONE]?.angle ?? 0) }; await sleep(300) }
  return { best, layer }
}
try {
  if (MODE === 'hop') {
    const { ctx, p, errs } = await page()
    await p.goto(`${url}/shimmer/dev?mode=anim`, { waitUntil: 'load', timeout: 120000 })
    const ed = await p.waitForSelector('[data-anim-editor]', { timeout: 120000 }).catch(() => null)
    const path = await p.evaluate(() => location.pathname)
    ok(!!ed && path === '/shimmer/dev/anim', `?mode=anim lands on the editor (path ${path}, editor ${!!ed})`)
    ok(errs.length === 0, `hop: 0 page errors${errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''}`)
    await ctx.close()
  } else if (MODE === 'save' || MODE === 'remove') {
    const { ctx, p } = await page()
    const cur = await p.evaluate(() => fetch('/shimmer/save-anim', { cache: 'no-store' }).then(r => r.json())) as { clips: Record<string, unknown> }
    console.log(`file has ${Object.keys(cur.clips ?? {}).length} clips: ${Object.keys(cur.clips ?? {}).join(', ')}`)
    for (const k of KEYS) {
      if (MODE === 'save') {
        if (cur.clips?.[k]) { ok(false, `${k} is ALREADY saved (Alex's?): refusing to overwrite it`); continue }
        const r = await p.evaluate((k: string, clip: unknown) => fetch('/shimmer/save-anim', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ key: k, clip }) }).then(r => r.json()), k, TEST) as { ok?: boolean; clip?: { tracks?: Record<string, unknown> } }
        ok(!!r.ok && !!r.clip?.tracks?.[BONE], `saved test offset ${k}`)
      } else {
        const r = await p.evaluate((k: string) => fetch('/shimmer/save-anim', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ key: k, remove: true }) }).then(r => r.json()), k) as { ok?: boolean; clip?: unknown }
        ok(!!r.ok && r.clip === null, `removed ${k}`)
      }
    }
    const after = await p.evaluate(() => fetch('/shimmer/save-anim', { cache: 'no-store' }).then(r => r.json())) as { clips: Record<string, unknown> }
    const others = Object.keys(cur.clips ?? {}).filter(k => !KEYS.includes(k))
    ok(others.every(k => JSON.stringify(after.clips[k]) === JSON.stringify(cur.clips[k])), `every other clip untouched (${others.length})`)
    await ctx.close()
  } else {
    // the verify leg needs the TEMP test keys IN THE BUILD (--save + build; c37d76fa removed them after the 11-29 prod PASS). The served
    // file (the save route's GET) says whether they are there: without them the verify asserts cannot apply, so the right check is --gone
    // (11-30 sweep: a bare run read 0.000 rad and was filed as "a saved clip does not play"; it was this missing precondition).
    if (MODE === 'verify') {
      const { ctx, p } = await page()
      const cur = await p.evaluate(() => fetch('/shimmer/save-anim', { cache: 'no-store' }).then(r => r.json())) as { clips: Record<string, unknown> }
      await ctx.close()
      const have = KEYS.filter(k => cur.clips?.[k])
      if (have.length === 0) { console.log(`NOTE the test keys are not saved (${KEYS.join(', ')}): verify cannot apply; running --gone. To prove the play path: --save, build, verify, --remove, build`); MODE = 'gone' }
      else if (have.length < KEYS.length) { ok(false, `only ${have.join(', ')} saved: run --save for the rest first`); throw new Error('partial test keys') }
    }
    const STUB = () => { const f = window.fetch.bind(window); window.fetch = (u, i) => ((i?.method ?? 'GET').toUpperCase() !== 'GET') ? Promise.resolve(new Response('{}', { status: 200 })) : f(u, i); navigator.sendBeacon = () => true }
    // the gallery stage shows ONE model at a time (M277): the spirit page, then the Mana'mal page
    async function stage(q: string, ready: string, rig: string, clipSel: string, label: string) {
      const { ctx, p, errs } = await page(true)
      await p.evaluateOnNewDocument(STUB)
      await p.goto(`${url}/shimmer/dev?mode=spirits&${q}`, { waitUntil: 'load', timeout: 240000 })
      await p.waitForSelector('[data-spirit-gallery]', { timeout: 120000 }).catch(() => {})
      await p.waitForFunction(ready, { timeout: 120000, polling: 1000 }).catch(() => {})
      await sleep(1500)
      const idle = await angle(p, rig)
      if (MODE === 'gone') ok(!idle.layer, `${label}: test key gone from the build, no offset layer for ${rig} (layer ${idle.layer})`)
      else {
        ok(idle.layer && Math.abs(idle.best - R) < 0.02, `${label} idle (layer ${idle.layer}): ${BONE} ${idle.best.toFixed(3)} rad off the glb pose (saved ${R})`)
        await p.evaluate((sel: string) => (document.querySelector(sel) as HTMLElement | null)?.click(), clipSel)
        await sleep(1500)   // past the cross-fade
        const walk = await angle(p, rig, 4)
        ok(walk.best < 0.01, `${label} walk (nothing saved for it): no offset (${walk.best.toFixed(3)})`)
      }
      ok(errs.length === 0, `${label} gallery: 0 page errors${errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''}`)
      await ctx.close()
    }
    await stage('spirit=1', "!!window.__spiritModel?.rigs?.get('gallery')", SP, '[data-gallery-clip="walk"]', 'spirit Vulnyx')
    await stage('manamal=drifthorn', "(window.__manamalModel?.mounted?.['gallery-drifthorn'] ?? 0) > 0", MM, '[data-manamal-clip="walk"]', "Mana'mal Drifthorn")
    if (MODE === 'verify') {
      // the game's own Follower path: the companions preview (owner sees the model)
      const q = await page()
      await q.p.evaluateOnNewDocument(() => { const f = window.fetch.bind(window); window.fetch = (u, i) => ((i?.method ?? 'GET').toUpperCase() !== 'GET') ? Promise.resolve(new Response('{}', { status: 200 })) : f(u, i); navigator.sendBeacon = () => true
        localStorage.setItem('open.companion.v1', JSON.stringify({ active: 'drifthorn', met: ['drifthorn'], sentHome: false })) })
      await q.p.goto(`${url}/shimmer/open/preview/companions?id=drifthorn`, { waitUntil: 'load', timeout: 240000 }); await sleep(5000)
      await dismissStartCard(q.p).catch(() => {}); await sleep(500)
      await q.p.waitForFunction(() => ((window as any).__manamalModel?.mounted?.drifthorn ?? 0) > 0, { timeout: 90000 }).catch(() => {})
      const fol = await angle(q.p, MM, 30)
      ok(fol.layer && Math.abs(fol.best - R) < 0.02, `companion Drifthorn (the Follower): ${BONE} reaches ${fol.best.toFixed(3)} rad while she stands (saved ${R})`)
      ok(q.errs.length === 0, `companions preview: 0 page errors${q.errs.length ? ': ' + q.errs.slice(0, 3).join(' | ') : ''}`)
      await q.ctx.close()
    }
  }
} finally { await br.close() }
console.log(fails ? `${fails} FAIL` : 'ALL PASS'); process.exit(fails ? 1 : 0)
