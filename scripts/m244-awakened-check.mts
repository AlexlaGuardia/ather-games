// BETA M244 sheet 1 (sprites, 2026-11-27): THE FOUR AWAKENED VULNARA FORMS, OWNER PREVIEW. /shimmer/dev?mode=spirits rows #051-#054
// (Vulnarok / Vulnalys / Vulnavex / Vulnamyr). For each: her own glb is fetched (not Vulnara's), her body + her 'aura' part (echoes /
// spirals / halo) are mounted on her rig, the stage draws her, and her clips play (idle, walk, run, sit) with 0 errors. Then a
// NON-OWNER (fresh context, no owner cookie) gets no gallery at all.
// M244 sheet 2: + Vulnarc's four, rows #055-#058 (Vulnarkor / Vulnarcelle / Arcvex / Vulnarceth): the same, plus Vulnarkor upright on the
// biped rig, Arcvex's copies running, and every one of the four clear of the ground (body + aura) in idle / walk / run / sit / lie.
//   --only 55,56   checks just those rows
//   OWNER_KEY=... npx tsx scripts/m244-awakened-check.mts [--url https://ather.games] [--shots dir] [--w 1440 --h 900]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync } from 'fs'
import { GALLERY } from '../src/app/shimmer/dev/editors/spirit-gallery'
import { AWAKEN_GROW, formGrow } from '../src/app/shimmer/open/ather/spirit-models'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), shots = flag('--shots', ''), KEY = process.env.OWNER_KEY
const W = Number(flag('--w', '1440')), H = Number(flag('--h', '900'))   // desk default: the owner gallery is desktop-first (at 390 the model never mounts, every row reads 0 verts)
if (shots) mkdirSync(shots, { recursive: true })
if (!KEY) { console.error('no OWNER_KEY'); process.exit(2) }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms)); let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails++ }
const ONLY = flag('--only', '').split(',').filter(Boolean).map(Number)
const AW = GALLERY.filter(r => r.aw && (!ONLY.length || ONLY.includes(r.num)))
// PROP-STRIP 11-29 (Alex 11-28: nothing that is not part of her, so she moves normally): forms whose WHOLE aura was a ground prop now ship
// with no aura part at all (as the base forms). For them the assert flips: no aura mesh mounted. Add a look here only when its sculpt drops the part.
const NO_AURA = new Set(['cragkor', 'craglaya', 'craglix', 'marlothar', 'marnami', 'vulnitar', 'vulnixeth', 'noctithar', 'undelle', 'noctivex', 'aurlok', 'arcvik', 'oregrak', 'tidarok'])   // + echo-strip 11-29: the echo copies are moves, not her body (prop-library-2026-11-29); M314: vulnavex + arcvex + vulnoris + vulnisk OUT, croakavis OUT 12-12 (her one copy) (their copies are their idle_copies aura now)
/* +4 Noctix, sheet 26; +4 Tidari, sheet 24; +4 Lumebear, sheet 27; +4 Aurlotl, sheet 28; +4 Lepnix, sheet 29; +4 Leparc, sheet 30; +4 Tidebear, sheet 31; +4 Voltbear, sheet 33; +4 Cragowl, sheet 32; +4 Cragbear, sheet 34; +4 Lepaura, sheet 35; +4 Lepore, sheet 36 */ ok(GALLERY.filter(r => r.aw).length === 160, `160 awakened rows in the roster (${GALLERY.filter(r => r.aw).map(r => `#${r.num} ${r.name}`).join(', ')})`)
const br = await puppeteer.launch({ protocolTimeout: 900000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
try {
  const errs: string[] = []
  const p: Page = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: W, height: H })
  p.on('pageerror', e => errs.push(String(e).slice(0, 300)))
  p.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text().slice(0, 300)) })
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(() => {})
  await sleep(1500); errs.length = 0
  await p.evaluateOnNewDocument(() => { const f = window.fetch.bind(window); window.fetch = (u, i) => ((i?.method ?? 'GET').toUpperCase() !== 'GET') ? Promise.resolve(new Response('{}', { status: 200 })) : f(u, i); navigator.sendBeacon = () => true })
  for (const row of AW) {
    await p.goto(`${url}/shimmer/dev?mode=spirits&spirit=${row.num}`, { waitUntil: 'load', timeout: 240000 })
    await p.waitForSelector('[data-spirit-gallery]', { timeout: 120000 })
    const read = () => p.evaluate(() => {
      const P = (window as any).__spiritModel, r = P?.rigs?.get('gallery'), m = r?.body?.meshes ?? {}
      const n = (k: string) => { try { return m[k]?.geometry?.getAttribute('position')?.count ?? 0 } catch { return 0 } }
      return { st: document.querySelector('[data-gallery-state]')?.getAttribute('data-gallery-state') ?? '', title: document.querySelector('[data-gallery-title]')?.textContent ?? '',
        stage: document.querySelector('[data-spirit-stage]')?.getAttribute('data-spirit-stage') ?? '', urls: P ? Object.keys(P.urls ?? {}).filter((k: string) => P.urls[k]) : [],
        body: n('body'), aura: n('aura'), eyes: n('eyes'), clips: (r?.body?.mixer as any)?._actions?.length ?? 0 }
    })
    let s = await read(); const t0 = Date.now()
    const look = row.aw!.look, bare = NO_AURA.has(look)
    while (Date.now() - t0 < 60000 && !(s.body > 0 && s.eyes > 0 && (bare || s.aura > 0))) { await sleep(500); s = await read() }
    ok(s.st === 'model' && s.title.toLowerCase() === row.name.toLowerCase() && s.stage === look, `#${row.num} ${row.name}: stage ${s.stage}, title ${s.title}`)
    ok(s.urls.some(u => u.includes(`/${look}-rigged.glb`)) && !s.urls.some(u => u.includes('/vulnara-rigged.glb')), `#${row.num} her own glb (${s.urls.filter(u => u.includes('rigged')).join(', ')})`)
    ok(s.body > 2000 && s.eyes > 0 && (bare ? s.aura === 0 : s.aura > 0), `#${row.num} body ${s.body} verts, eyes ${s.eyes}, aura ${s.aura} ${bare ? '(none: her ground prop was stripped 11-29)' : '(echoes / spirals / halo)'}`)
    for (const c of ['walk', 'run', 'sit', 'idle']) {
      await p.click(`[data-gallery-clip="${c}"]`).catch(() => {}); await sleep(1600)
      const on = await p.$eval(`[data-gallery-clip="${c}"]`, e => e.getAttribute('aria-pressed')).catch(() => null)
      if (shots && (c === 'idle' || c === 'walk')) await p.screenshot({ path: `${shots}/${row.num}-${look}-${c}.png` })
      ok(on === 'true' && errs.length === 0, `#${row.num} ${c} plays (errors so far ${errs.length})`)
    }
    // M244 feet fix (Alex 11-28 "the luminara line in the gallery look like they are in the ground"): in the idle her lowest point (body +
    // aura) sits ON the stage floor (world y 0), in metres as drawn, the stage's idle bob taken out; lowest over 12 samples (a hoverer's dip)
    const floorLow = await p.click('[data-gallery-clip="idle"]').then(() => sleep(1200)).then(() => p.evaluate(async () => {
      const r = (window as any).__spiritModel?.rigs?.get('gallery')?.body; if (!r) return null
      let g = r.root; while (g && !/^spirit-model-/.test(g.name ?? '')) g = g.parent
      let low = 9; const v = new (r.root.position.constructor)(), sc = new (r.root.position.constructor)()
      for (let k = 0; k < 12; k++) {
        await new Promise(res => setTimeout(res, 250)); r.root.updateMatrixWorld(true)
        const bob = g?.parent ? g.position.y * g.parent.getWorldScale(sc).y : 0
        for (const part of ['body', 'aura']) { const m = r.meshes[part]; if (!m) continue; const c = m.geometry.getAttribute('position').count; for (let i = 0; i < c; i++) { r.at(part, i, v); if (v.y - bob < low) low = v.y - bob } }
      }
      // M244 sheet 11: a line that CARRIES ITS OWN WATER (spirit-water WATER_FORMS: Tidemere's) stands on her sheet, not on the floor: her
      // plastron rides SHEET_CLEAR glb over it by design (the glide block below asserts that ride), so what meets the floor is the sheet
      const w = (window as any).__spiritModel?.waters?.get('gallery')
      if (w?.sheet) { const sv = new (r.root.position.constructor)(); w.sheet.updateMatrixWorld(true); w.sheet.getWorldPosition(sv); const bob = g?.parent ? g.position.y * g.parent.getWorldScale(sc).y : 0; if (sv.y - bob < low) low = sv.y - bob }
      return low
    }))
    // NAMED hoverers (not a skip: asserted from both sides at her own height). Noctaralys: art #146 draws her floating, legs tucked, over a
    // ground shadow; rig_noctaw.py HOVER = .022 glb (her lowest point that far up in idle), ~9 cm as drawn (prod be8ffef3 read 9.1 cm)
    // Keravis: art #151 draws her in flight, legs hanging, over a ground shadow; rig_noctcaw.py HOVER = .07 glb (her lowest point, the lightning), ~12 cm (prod 48f3a65a read 12.1 cm)
    // Noctoris: art #155 draws her in flight, legs hanging, over a ground shadow; rig_noctoaw.py HOVER = .07 glb (her lowest point, the trail), ~15 cm (prod bd9fd93f read 15.3 cm)
    // Leparceth: art #128 draws her meditating, hovering over a ground glow; rig_leparcaw.py HOVER = .07 glb (her lowest point in idle), x h (rabbit .733 x dial 2.7) = 13.9 cm
    // Noctithar: art #157 draws him hovering over a splash; his wake (aura) used to sit on the floor under him, PROP-STRIP 11-29 took it away and
    // rig_noctxaw.py holds him at the height it gave him (FLOOR), so his own lowest point (hanging feet) is in the air: clip minimum .1107 glb x h 2.027 = 22 cm, the gallery's
    // 12 idle samples read higher (prod dfc0f2f3 read 25.3 cm)
    // Lepauris: art #099 draws her mid-LEAP; rig_lepauraw.py HOVER = .16 glb (body), her lowest point = the spark trail, .023 glb x h (rabbit .733 x dial 2.6) = 4.4 cm
    // Leporis: art #111 draws her mid-LEAP (rig_loreaw.py HOVER .15 glb); her lowest point = the soil clods, .028 glb x h (rabbit .733 x dial 2.8) = 5.7 cm
    // Aurun: art #100 sits her IN a crescent moon; the moon (aura) floats with her and its foot reaches the floor (0 cm), her body .07 glb up
    const OFF_FLOOR: Record<string, number> = { noctaralys: 0.09, keravis: 0.12, noctoris: 0.15, leparceth: 0.14, noctithar: 0.25, lepauris: 0.05, leporis: 0.06 }, off = OFF_FLOOR[look] ?? 0
    ok(floorLow !== null && Math.abs(floorLow - off) <= 0.03, `#${row.num} idle: her lowest point ${off ? `hovering ${(off * 100).toFixed(0)} cm (named: drawn airborne)` : 'on the gallery floor'} (${floorLow === null ? 'no rig' : `${(floorLow * 100).toFixed(1)} cm`}, within 3 cm)`)
    // M244 s1b: the biped (Vulnarok), the running copies (Vulnavex), the sit clearance (Vulnamyr), read off the live rig in the page
    const sample = (clip: string, n: number, gap: number, cycles = 0) => p.click(`[data-gallery-clip="${clip}"]`).then(() => sleep(1800)).then(() => p.evaluate(async (n: number, gap: number, cycles: number) => {
      const r = (window as any).__spiritModel?.rigs?.get('gallery')?.body; if (!r) return null
      const names: string[] = r.bones.map((b: any) => b.name), out: { bones: Record<string, number[]>; low: number; blow: number }[] = []
      const T = (r.root.matrixWorld.clone ? r.root.matrixWorld.clone().invert() : null)
      // M346: with `cycles`, keep sampling until the walk clip's OWN phase (rig.state().phase, 0..1) has advanced that many full cycles
      // (n = the minimum samples, 12 s the cap): a slow machine drew only half a stride in 14 x 70 ms (12-01: #188/#189 flaked once)
      let acc = 0, prev: number | null = null; const t0 = Date.now(), bins = new Set<number>()   // + every 1/16 of the cycle seen (a hitch jumps the phase: its advance alone does not say it was covered)
      for (let k = 0; k < n || (cycles > 0 && (acc < cycles || bins.size < 16) && Date.now() - t0 < 15000); k++) {
        await new Promise(res => setTimeout(res, cycles > 0 ? gap * (0.6 + 0.8 * Math.random()) : gap))   // jittered: a fixed gap locked to the gait (12-01: ~2.3 cycles/s, the same few poses every time)
        if (cycles > 0) { const ph: number = r.state().phase; if (prev !== null) acc += ((ph - prev) % 1 + 1) % 1; prev = ph; bins.add(Math.min(15, Math.floor(ph * 16))) } r.root.updateMatrixWorld(true); const inv = r.root.matrixWorld.clone().invert(), bones: Record<string, number[]> = {}
        for (const b of r.bones) if (/^b_(leg_[lr]_paw|e0_head|head|lg_(fl|fr|hl|hr)_2)$/.test(b.name)) { const v = b.getWorldPosition(new (b.position.constructor)()).applyMatrix4(inv); bones[b.name] = [v.x, v.y, v.z] }
        let low = 9, blow = 9; const v = new (r.root.position.constructor)()
        for (const part of ['body', 'aura']) { const m = r.meshes[part]; if (!m) continue; const c = m.geometry.getAttribute('position').count; for (let i = 0; i < c; i++) { r.at(part, i, v); v.applyMatrix4(inv); if (v.y < low) low = v.y; if (part === 'body' && v.y < blow) blow = v.y } }
        out.push({ bones, low, blow })
      }
      void T; return { names, out, acc, ms: Date.now() - t0, n: out.length }
    }, n, gap, cycles))
    // her body without her tail(s), at rest in the idle, in her own glb units (root space)
    const measure = () => p.click('[data-gallery-clip="idle"]').catch(() => {}).then(() => sleep(800)).then(() => p.evaluate(() => {
      const r = (window as any).__spiritModel?.rigs?.get('gallery')?.body; if (!r?.meshes?.body) return null
      const m = r.meshes.body, si = m.geometry.getAttribute('skinIndex'), sw = m.geometry.getAttribute('skinWeight'), names: string[] = r.bones.map((b: any) => b.name)
      r.root.updateMatrixWorld(true); const inv = r.root.matrixWorld.clone().invert(), v = new (r.root.position.constructor)(); let z0 = 9, z1 = -9, y1 = -9, n = 0
      for (let i = 0; i < si.count; i++) {
        let tw = 0; for (let c = 0; c < 4; c++) if (names[si.getComponent(i, c)]?.startsWith('b_tail')) tw += sw.getComponent(i, c)
        if (tw >= 0.5) continue; r.at('body', i, v); v.applyMatrix4(inv); z0 = Math.min(z0, v.z); z1 = Math.max(z1, v.z); y1 = Math.max(y1, v.y); n++
      }
      return { len: z1 - z0, tall: y1, n }
    }))
    if (['vulnarkor', 'vulnarcelle', 'arcvex', 'vulnarceth', 'orethar', 'vulnoraya', 'vulnoris', 'vulnorun', 'vulnitar', 'marelle', 'vulnisk', 'vulnixeth'].includes(look)) {   // sheets 2 + 3 + 4: clear of the ground in every clip (body + aura)
      for (const c of ['idle', 'walk', 'run', 'sit', 'lie']) {
        const s1 = await sample(c, 6, 250), lo = Math.min(...(s1?.out ?? [{ low: -9 }]).map(o => o.low))
        ok(lo >= -0.0015, `#${row.num} ${c}: lowest body / aura vertex ${(lo * 1000).toFixed(1)} mm glb (>= 0)`)
      }
    }
    if (look === 'vulnarkor' || look === 'orethar' || ['tidebrok', 'hibernyx', 'tidebvex'].includes(look)) {   // + M311 s2: the upright Tidebears
      const s1 = await sample('walk', 14, 70, 2)
      const legs = (s1?.names ?? []).filter(x => /^b_leg_[lr]_(up|lo|mt|paw)$/.test(x)), d = (s1?.out ?? []).map(o => (o.bones.b_leg_l_paw?.[2] ?? 0) - (o.bones.b_leg_r_paw?.[2] ?? 0))
      ok(legs.length === 8 && !(s1?.names ?? []).some(x => /^b_(fl|fr|hl|hr)_/.test(x)), `#${row.num} upright on the biped rig (${legs.length} leg bones), no quadruped legs`)
      ok(d.length > 0 && Math.max(...d) > 0.05 && Math.min(...d) < -0.05, `#${row.num} walks with feet alternating (${Math.min(...d).toFixed(3)} .. ${Math.max(...d).toFixed(3)} glb; ${(s1 as any)?.n} samples, ${((s1 as any)?.acc ?? 0).toFixed(2)} cycles, ${(s1 as any)?.ms} ms)`)
    }
    // M314: the echo-strip 'no echo copies' assert (last: vulnisk) MOVED to the copies block below: all four fox-rig forms have idle_copies now
    if (look === 'marelle') {   // sheet 4: her hanging jester ears hang (tip below the ear root) and SWING in the walk (the baked springs)
      await p.click('[data-gallery-clip="walk"]').catch(() => {}); await sleep(800)
      const ear = await p.evaluate(async () => {
        const r = (window as any).__spiritModel?.rigs?.get('gallery')?.body; if (!r) return null
        const by = (n: string) => r.bones.find((b: any) => b.name === n), E = by('b_ear_l'), H = by('b_head'), out: number[][] = []
        if (!E || !H) return null
        for (let k = 0; k < 16; k++) { await new Promise(z => setTimeout(z, 60)); r.root.updateMatrixWorld(true); const inv = H.matrixWorld.clone().invert()
          const tip = E.children[0] ?? null, v = (tip ?? E).getWorldPosition(new (E.position.constructor)()).applyMatrix4(inv); out.push([v.x, v.y, v.z]) }
        const e = E.getWorldPosition(new (E.position.constructor)()), h = H.getWorldPosition(new (H.position.constructor)()); return { out, below: e.y < h.y + 0.5 }
      })
      const pts = ear?.out ?? [], spread = pts.length ? Math.max(...pts.map(q => Math.hypot(q[0] - pts[0][0], q[1] - pts[0][1], q[2] - pts[0][2]))) : 0
      const quat = await p.evaluate(async () => { const r = (window as any).__spiritModel?.rigs?.get('gallery')?.body; const E = r?.bones?.find((b: any) => b.name === 'b_ear_l'); if (!E) return 0
        const q0 = E.quaternion.clone(); let mx = 0; for (let k = 0; k < 16; k++) { await new Promise(z => setTimeout(z, 60)); mx = Math.max(mx, 2 * Math.acos(Math.min(1, Math.abs(q0.dot(E.quaternion))))) } return mx })
      ok(quat > 0.15, `#${row.num} Marelle's ears swing in the walk (b_ear_l turns ${quat.toFixed(3)} rad over 1 s; spread ${spread.toFixed(3)})`)
    }
    if (look === 'vulnitar' || look === 'vulnixeth') {   // PROP-STRIP 11-29 (was sheet 4: 'the splash ring / still pool rides the cloud bone and stays on the ground in the lie'):
      const s1 = await sample('lie', 6, 250), lo = Math.min(...(s1?.out ?? [{ low: -9 }]).map(o => o.low))   // the ring / pool was a ground prop, now gone: no aura mesh, she lies on the ground
      const cl = await p.evaluate(() => { const r = (window as any).__spiritModel?.rigs?.get('gallery')?.body; return !!r && !r.meshes?.aura })
      ok(cl && lo >= -0.0015 && lo < 0.02, `#${row.num} no ${look === 'vulnitar' ? 'splash ring' : 'still pool'} on the ground any more (no aura mesh) and she lies on the ground (lowest ${(lo * 1000).toFixed(1)} mm glb)`)
    }
    if (['luminok', 'lumilys', 'lumivex', 'elhae', 'luminthar', 'lumicelle', 'arcet', 'lumiceth'].includes(look)) {   // sheets 5 + 6: Luminel's + Luminarc's four HOVER like them: the hover rig, every clip (body + aura) up in the air
      const s1 = await sample('idle', 2, 100), names = s1?.names ?? []
      ok(names.includes('b_hover') && names.includes('b_fw_l') && !names.some(x => /^b_(fl|fr|hl|hr|leg)_/.test(x)), `#${row.num} on the hover rig (${names.length} bones, b_hover + wing bones, no legs)`)
      for (const c of ['idle', 'walk', 'run', 'sit', 'lie']) {
        const s2 = await sample(c, 6, 250), lo = Math.min(...(s2?.out ?? [{ low: -9 }]).map(o => o.low))
        ok(lo > 1.0, `#${row.num} ${c}: in the air, lowest body / aura vertex ${lo.toFixed(3)} glb (> 1.0)`)
      }
    }
    if (['lumarkor', 'lumarelle', 'lumaris', 'sylun', 'voltarok', 'voltarelle', 'fulvex', 'voltareth', 'geothar', 'obsidaya', 'obsidis', 'obsidmyr', 'tidarok', 'nimbelle', 'tidarvex', 'tidareth'].includes(look)) {   // sheet 19 + 22 + 23 + 24: Lumari's + Voltari's + Obsidari's + Tidari's four HOVER like them: the Hovari line's hover rig, every clip (body + aura) up in the air
      const s1 = await sample('idle', 2, 100), names = s1?.names ?? []
      ok(['b_hover', 'b_arm_l', 'b_hand_r', 'b_tip_l', 'b_fan_l', 'b_lids'].every(x => names.includes(x)) && !names.some(x => /^b_(leg|shin|fl|fr|hl|hr)_/.test(x)), `#${row.num} on the Hovari hover rig (${names.length} bones, b_hover + wing chain, no walking legs)`)
      for (const c of ['idle', 'walk', 'run', 'sit', 'lie']) {
        const s2 = await sample(c, 6, 250), lo = Math.min(...(s2?.out ?? [{ low: -9 }]).map(o => o.low))
        ok(lo > 1.0, `#${row.num} ${c}: in the air, lowest body / aura vertex ${lo.toFixed(3)} glb (> 1.0)`)
      }
    }
    if (['orebrak', 'lumorun'].includes(look)) {   // M267 s2a: Orebrak + Lumorun rebuilt to the dino art: the QUADRUPED rig (four leg chains, no arms), on the ground in every clip
      const s1 = await sample('walk', 14, 70, 2), names = s1?.names ?? []
      const legs = ['fl', 'fr', 'hl', 'hr'].flatMap(f => ['up', 'lo', 'paw'].map(k => `b_${f}_${k}`)).filter(x => names.includes(x))
      ok(legs.length === 12 && !names.includes('b_hover') && !names.some(x => /^b_(arm|farm|leg|shin)_/.test(x)) && (look !== 'lumorun' || ['b_neck', 'b_neck2', 'b_neck3', 'b_head'].every(x => names.includes(x))), `#${row.num} on the quadruped rig: four legs (${legs.length} leg bones), no arms${look === 'lumorun' ? ', a 3-bone swan neck' : ''} (${names.length} bones)`)
      const BODY_UP: Record<string, number> = { idle: 0.02, walk: 0.03, run: 0.05, sit: 0.03, lie: 0.03 }
      for (const c of ['idle', 'walk', 'run', 'sit', 'lie']) {
        const s2 = await sample(c, 6, 250), o = s2?.out ?? [{ low: -9, blow: 9 }], lo = Math.min(...o.map(x => x.low)), bhi = Math.max(...o.map(x => x.blow))
        ok(lo >= -0.0015 && bhi < BODY_UP[c], `#${row.num} ${c}: nothing under the ground (lowest body / aura ${(lo * 1000).toFixed(1)} mm glb) and her feet on it (body lowest at most ${(bhi * 1000).toFixed(1)} mm)`)
      }
    }
    if (['lumoraya', 'lumorvex'].includes(look)) {   // M267 s2b: Lumoraya + Lumorvex rebuilt to the dino art: the TAILED BIPED (plans/tailbiped.py): two leg chains of four, arms, a tail; her frill + sail / his second neck bone; feet on the ground
      const s1 = await sample('walk', 14, 70, 2), names = s1?.names ?? []
      const legs = names.filter(x => /^b_leg_[lr]_(up|lo|mt|paw)$/.test(x)), d = (s1?.out ?? []).map(o => (o.bones.b_leg_l_paw?.[2] ?? 0) - (o.bones.b_leg_r_paw?.[2] ?? 0))
      const own = look === 'lumoraya' ? ['b_frill', 'b_sail'] : ['b_neck2']
      ok(legs.length === 8 && ['b_arm_l_up', 'b_arm_r_lo', 'b_tail4', ...own].every(x => names.includes(x)) && !names.includes('b_hover') && !names.some(x => /^b_(fl|fr|hl|hr|shin|farm)_/.test(x)), `#${row.num} on the tailed biped: ${legs.length} leg bones, arms, tail, ${own.join(' + ')} (${names.length} bones)`)
      ok(d.length > 0 && Math.max(...d) > 0.05 && Math.min(...d) < -0.05, `#${row.num} walks with feet alternating (left minus right lead ${Math.min(...d).toFixed(3)} .. ${Math.max(...d).toFixed(3)} glb)`)
      const BODY_UP: Record<string, number> = { idle: 0.02, walk: 0.03, run: 0.08, sit: 0.03, lie: 0.03 }   // the run has a flight phase (both feet up)
      for (const c of ['idle', 'walk', 'run', 'sit', 'lie']) {
        const s2 = await sample(c, 6, 250), o = s2?.out ?? [{ low: -9, blow: 9 }], lo = Math.min(...o.map(x => x.low)), bhi = Math.max(...o.map(x => x.blow))
        ok(lo >= -0.0015 && bhi < BODY_UP[c], `#${row.num} ${c}: nothing under the ground (lowest body / aura ${(lo * 1000).toFixed(1)} mm glb) and her feet on it (body lowest at most ${(bhi * 1000).toFixed(1)} mm)`)
      }
    }
    if (['lumixok', 'marisse', 'lumixis', 'lumixeth'].includes(look)) {   // + sheet 9: Luminix's four (the same break-out)   // sheet 7: Luminore's four BROKE OUT of the egg: on the ground (no hover), on two legs with two arms
      const s1 = await sample('walk', 14, 70, 2), names = s1?.names ?? []
      const BODY_UP: Record<string, number> = { idle: 0.02, walk: 0.03, run: 0.04, sit: 0.03, lie: 0.10 }   // the lie: a folded motif or a raised arm may hold her a little up
      const limbs = ['b_leg_l', 'b_shin_l', 'b_leg_r', 'b_shin_r', 'b_arm_l', 'b_farm_l', 'b_arm_r', 'b_farm_r'].filter(x => names.includes(x))
      ok(limbs.length === 8 && !names.includes('b_hover') && !names.some(x => /^b_(fw|hw)_/.test(x)), `#${row.num} the ground biped: legs + arms (${limbs.length} limb bones), no hover, no wings (${names.length} bones)`)
      for (const c of ['idle', 'walk', 'run', 'sit', 'lie']) {
        const s2 = await sample(c, 6, 250), o = s2?.out ?? [{ low: -9, blow: 9 }], lo = Math.min(...o.map(x => x.low)), bhi = Math.max(...o.map(x => x.blow))
        ok(lo >= -0.0015 && bhi < BODY_UP[c], `#${row.num} ${c}: nothing under the ground (lowest body / aura ${(lo * 1000).toFixed(1)} mm glb) and her body on it (body lowest at most ${(bhi * 1000).toFixed(1)} mm)`)
      }
    }
    if (['mystowk', 'mystowelle', 'mystowis', 'mysteth', 'tidowrok', 'tidelle', 'tidowsk', 'tidowmyr', 'voltowrak', 'voltowaya', 'voltwis', 'voltoweth', 'cragrend', 'cragowenne', 'cragowvex', 'cragowun'].includes(look)) {   // + sheet 32: Cragowl's four; + sheet 13: Tideowl's four, the same owl rig; + sheet 10: Voltowl's four   // sheet 8: Mystowl's four are OWLS on the live owl rig: on the ground in idle / walk / sit, the run is flight
      const s1 = await sample('idle', 2, 100), names = s1?.names ?? []
      ok(['b_tuft_l', 'b_wing4_r', 'b_foot_l', 'b_tail2', 'b_lids'].every(x => names.includes(x)) && !names.includes('b_hover'), `#${row.num} on the owl rig (${names.length} bones: tufts, four-joint wings, feet, no hover)`)
      for (const c of ['idle', 'walk', 'sit', 'lie']) {   // the walk is a two-footed HOP (up in the air between landings), so only idle / sit / lie must sit ON the ground
        const s2 = await sample(c, 6, 250), o = s2?.out ?? [{ low: -9, blow: 9 }], lo = Math.min(...o.map(x => x.low)), bhi = Math.max(...o.map(x => x.blow))
        ok(lo >= -0.0015 && (c === 'walk' || bhi < 0.03), `#${row.num} ${c}: nothing under the ground (lowest body / aura ${(lo * 1000).toFixed(1)} mm glb${c === 'walk' ? '' : `, body lowest at most ${(bhi * 1000).toFixed(1)} mm`})`)
      }
      const s3 = await sample('run', 6, 250), lr = Math.min(...(s3?.out ?? [{ low: -9 }]).map(o => o.low))
      ok(lr > 0.08, `#${row.num} run: she FLIES (lowest ${lr.toFixed(3)} glb up)`)
    }
    if (['tidemok', 'tidessa', 'tidemerk', 'tidemyr'].includes(look)) {   // sheet 11: Tidemere's four CARRY THEIR OWN WATER: her legless glide rig, her water sheet under her, the plastron riding it in every clip
      const s1 = await sample('idle', 2, 100), names = s1?.names ?? []
      ok(['b_shell', 'b_flip0_l', 'b_blade0_l', 'b_flip1_r', 'b_blade1_r', 'b_lids'].every(x => names.includes(x)) && !names.some(x => /leg|foot|paw/.test(x)), `#${row.num} on Tidemere's glide rig (${names.length} bones: flippers + blades, no legs)`)
      const w = await p.evaluate(() => { const W = (window as any).__spiritModel?.waters?.get('gallery'); return W ? W.stats() : null })
      ok(!!w?.sheet, `#${row.num} her water sheet is drawn under her (${JSON.stringify(w)?.slice(0, 120)})`)
      for (const c of ['idle', 'walk', 'run', 'sit', 'lie']) {
        const s2 = await sample(c, 6, 250), o = s2?.out ?? [{ low: -9, blow: 9 }], lo = Math.min(...o.map(x => x.low)), b0 = Math.min(...o.map(x => x.blow)), b1 = Math.max(...o.map(x => x.blow))
        ok(lo >= -0.0015 && b0 > 0.008 && b1 < 0.06, `#${row.num} ${c}: nothing under the ground (lowest ${(lo * 1000).toFixed(1)} mm glb) and she rides her sheet (body ${(b0 * 1000).toFixed(1)}..${(b1 * 1000).toFixed(1)} mm up)`)
      }
    }
    if (look === 'vulnarok') {
      const s1 = await sample('walk', 14, 70, 2)
      const legs = (s1?.names ?? []).filter(x => /^b_leg_[lr]_(up|lo|mt|paw)$/.test(x)), d = (s1?.out ?? []).map(o => (o.bones.b_leg_l_paw?.[2] ?? 0) - (o.bones.b_leg_r_paw?.[2] ?? 0))
      ok(legs.length === 8 && !(s1?.names ?? []).some(x => /^b_(fl|fr|hl|hr)_/.test(x)), `#${row.num} biped rig: two leg chains (${legs.length} leg bones), no quadruped legs`)
      ok(d.length > 0 && Math.max(...d) > 0.05 && Math.min(...d) < -0.05, `#${row.num} walks with feet alternating (left minus right lead ${Math.min(...d).toFixed(3)} .. ${Math.max(...d).toFixed(3)} glb)`)
      const e = (s1?.out ?? []).map(o => o.bones.b_e0_head ?? [0, 0, 0]), ex = Math.max(...e.map(q => Math.hypot(q[0] - e[0][0], q[1] - e[0][1], q[2] - e[0][2])))
      ok(ex > 0.005, `#${row.num} her echoes move with her (echo 0 head travels ${ex.toFixed(3)} glb in the walk)`)
    }
    if (['croakgulp', 'croakavis', 'araeth', 'oregrak', 'croakorelle', 'croakrillok', 'croakrillvex', 'croakrilleth'].includes(look)) {   // + sheet 12: Croakore's four, the same frog rig   // sheet 11: Croakara's three sitting frogs on the live Croakara rig (hops lift her): nothing under the ground in any clip, her body on it at rest
      const s1 = await sample('idle', 2, 100), names = s1?.names ?? []
      ok(['b_thigh_l', 'b_foot_r', 'b_paw_l', 'b_lure3', 'b_throat'].every(x => names.includes(x)) && !names.includes('b_tail4'), `#${row.num} on the live Croakara frog rig (${names.length} bones: thighs, paws, throat, the lure chain)`)
      if (look === 'croakorelle') ok(Array.from({ length: 12 }, (_, k) => [`b_hair${k}a`, `b_hair${k}b`]).flat().every(x => names.includes(x)), `#${row.num} M270: her hair, 12 lure strands on their own two-bone chains (${names.filter(x => x.startsWith('b_hair')).length} hair bones)`)
      for (const c of ['idle', 'walk', 'run', 'sit', 'lie']) {
        const s2 = await sample(c, 6, 250), o = s2?.out ?? [{ low: -9, blow: 9 }], lo = Math.min(...o.map(x => x.low)), bhi = Math.max(...o.map(x => x.blow))
        ok(lo >= -0.003 && (['walk', 'run'].includes(c) || bhi < 0.04), `#${row.num} ${c}: nothing under the ground (lowest body / aura ${(lo * 1000).toFixed(1)} mm glb)${['walk', 'run'].includes(c) ? '' : ` and her body on it (${(bhi * 1000).toFixed(1)} mm)`}`)
      }
    }
    if (['lepnithar', 'maraya', 'lepnivex', 'lepnixeth'].includes(look)) {   // M244 sheet 29: Lepnix's four on the live Lepnix's own foal rig (20 bones, four legs: arm_/paw_ forelegs, thigh_/foot_ hind legs), on the ground in every clip
      const s1 = await sample('idle', 2, 100), names = s1?.names ?? []
      ok(['b_hips', 'b_chest', 'b_head', 'b_nose', 'b_tail', 'b_arm_l', 'b_paw_r', 'b_thigh_l', 'b_foot_r'].every(x => names.includes(x)) && names.length === 20 && !names.includes('b_hover'), `#${row.num} on the Lepnix foal rig (${names.length} bones)`)
      for (const c of ['idle', 'walk', 'run', 'sit', 'lie']) {
        const s2 = await sample(c, 6, 250), o = s2?.out ?? [{ low: -9, blow: 9 }], lo = Math.min(...o.map(x => x.low)), bhi = Math.max(...o.map(x => x.blow))
        ok(lo >= -0.003 && bhi < 0.04, `#${row.num} ${c}: nothing under the ground (lowest body / aura ${(lo * 1000).toFixed(1)} mm glb) and her body on it (body lowest at most ${(bhi * 1000).toFixed(1)} mm)`)
      }
      if (look === 'maraya') {   // art #122: she REARS in her idle (rig_lepnixaw.py REAR): the head rises well over its standing height mid-cycle
        const s3 = await sample('idle', 16, 400), hy = (s3?.out ?? []).map(o => o.bones.b_head?.[1] ?? 0)
        ok(hy.length > 0 && Math.max(...hy) - Math.min(...hy) > 0.06, `#${row.num} rears in her idle (head ${Math.min(...hy).toFixed(3)} .. ${Math.max(...hy).toFixed(3)} glb)`)
      }
    }
    if (['leparkor', 'leparaya', 'brontis', 'leparceth', 'lepaurok', 'lepaurelle', 'lepauris', 'aurun', 'terrok', 'leporelle', 'leporis', 'lepormyr'].includes(look)) {   // + sheet 36: Lepore's four (Leporis LEAPS like Lepauris)   // + sheet 35: Lepaura's four on the same rig; Lepauris LEAPS in her idle (airborne), Aurun sits in her floating moon (body off the floor)   // M244 sheet 30: Leparc's four on the live Leparc's own rig (the base Lepara's 20 bones) + the glow bone (the aura); her idle = the art's pose: three stand UP, Leparceth sits up HOVERING
      const s1 = await sample('idle', 2, 100), names = s1?.names ?? []
      const biped = ['lepaurok', 'lepaurelle', 'terrok', 'leporelle'].includes(look)   // sheet 35 v2 + sheet 36 v2 (11-30): these four STAND on two-bone hind legs, + b_shin_l / b_shin_r (rig_lepauraw.py BIPFIX)
      ok(['b_hips', 'b_chest', 'b_head', 'b_nose', 'b_tail', 'b_arm_l', 'b_paw_r', 'b_thigh_l', 'b_foot_r', 'b_glow', ...(biped ? ['b_shin_l', 'b_shin_r'] : [])].every(x => names.includes(x)) && names.length === (biped ? 23 : 21) && !names.includes('b_hover'), `#${row.num} on the Lepara rig + glow bone${biped ? ' + two shins' : ''} (${names.length} bones)`)
      for (const c of ['idle', 'walk', 'run', 'sit', 'lie']) {
        const s2 = await sample(c, 6, 250), o = s2?.out ?? [{ low: -9, blow: 9 }], lo = Math.min(...o.map(x => x.low)), bhi = Math.max(...o.map(x => x.blow))
        if ((look === 'lepauris' || look === 'aurun' || look === 'leporis' || look === 'lepormyr') && c === 'idle') ok(lo >= -0.003 && Math.min(...o.map(x => x.blow)) > 0.05, `#${row.num} idle: her body OFF the ground (art #${look === 'aurun' ? '100 sat in her moon' : look === 'leporis' ? '111 mid-leap' : look === 'lepormyr' ? '112 sat cross-legged on her stump' : '099 mid-leap'}: body lowest ${(Math.min(...o.map(x => x.blow)) * 1000).toFixed(1)} mm glb), nothing under it (${(lo * 1000).toFixed(1)} mm)`)
        else if (look === 'leparceth' && c === 'idle') ok(lo > 0.05 && Math.min(...o.map(x => x.blow)) > 0.05, `#${row.num} idle: HOVERS (art #128: lowest body / aura ${(lo * 1000).toFixed(1)} mm glb off the ground)`)
        else if (c === 'walk' || c === 'run') {   // the live Leparc's hops + bounds: airborne between landings, so the body lands at least once in the samples (not on the ground in every one)
          const bmin = Math.min(...o.map(x => x.blow)); ok(lo >= -0.003 && bmin < 0.04, `#${row.num} ${c}: nothing under the ground (lowest body / aura ${(lo * 1000).toFixed(1)} mm glb) and she lands between hops (body lowest ${(bmin * 1000).toFixed(1)} .. ${(bhi * 1000).toFixed(1)} mm)`)
        } else ok(lo >= -0.003 && bhi < 0.04, `#${row.num} ${c}: nothing under the ground (lowest body / aura ${(lo * 1000).toFixed(1)} mm glb) and her body on it (body lowest at most ${(bhi * 1000).toFixed(1)} mm)`)
      }
      const s3 = await sample('idle', 8, 400), hy = (s3?.out ?? []).map(o => o.bones.b_head?.[1] ?? 0)   // up in her idle: the head joint well over the live rest head (.48 glb)
      ok(hy.length > 0 && Math.min(...hy) > 0.52, `#${row.num} stands / sits up in her idle (head ${Math.min(...hy).toFixed(3)} .. ${Math.max(...hy).toFixed(3)} glb)`)
    }
    if (look === 'croakormyr') {   // M270 (Alex 11-28, his own doodle, Magii #19480): she left the frog rig: a tangle hanging between FOUR curled lure legs (plans/lurewalker.py): four 5-bone leg chains + the body hang bone, no frog limbs; the legs walk her (diagonal pairs), nothing under the ground, her feet on it
      const s1 = await sample('walk', 16, 40, 2), names = s1?.names ?? []
      const legs = ['fl', 'fr', 'hl', 'hr'].flatMap(f => [0, 1, 2, 3, 4].map(k => `b_lg_${f}_${k}`)).filter(x => names.includes(x))
      ok(legs.length === 20 && names.includes('b_body') && names.includes('b_head') && !names.some(x => /^b_(thigh|foot|paw|leg|arm|fl|fr|hl|hr|hover|lure)/.test(x)), `#${row.num} on the lure-walker rig: four lure legs (${legs.length} leg bones), the hang bone, no frog limbs (${names.length} bones)`)
      const lead = (a: string, b: string) => (s1?.out ?? []).map(o => (o.bones[`b_lg_${a}_2`]?.[2] ?? 0) - (o.bones[`b_lg_${b}_2`]?.[2] ?? 0))
      const df = lead('fl', 'fr'), dh = lead('hl', 'hr')
      ok(df.length > 0 && Math.max(...df) > 0.05 && Math.min(...df) < -0.05 && Math.max(...dh) > 0.05 && Math.min(...dh) < -0.05, `#${row.num} walks on her four legs, feet alternating (front left minus right ${Math.min(...df).toFixed(3)} .. ${Math.max(...df).toFixed(3)}, hind ${Math.min(...dh).toFixed(3)} .. ${Math.max(...dh).toFixed(3)} glb)`)
      const BODY_UP: Record<string, number> = { idle: 0.02, walk: 0.03, run: 0.05, sit: 0.03, lie: 0.03 }
      for (const c of ['idle', 'walk', 'run', 'sit', 'lie']) {
        const s2 = await sample(c, 6, 250), o = s2?.out ?? [{ low: -9, blow: 9 }], lo = Math.min(...o.map(x => x.low)), bhi = Math.max(...o.map(x => x.blow))
        ok(lo >= -0.0015 && bhi < BODY_UP[c], `#${row.num} ${c}: nothing under the ground (lowest body / aura ${(lo * 1000).toFixed(1)} mm glb) and her feet on it (body lowest at most ${(bhi * 1000).toFixed(1)} mm)`)
      }
    }
    if (['croakarkor', 'croakarielle', 'arcvik', 'croakarcun', 'croakalys', 'rillesse', 'arclotar', 'arclelle', 'arcis', 'cragkor', 'croakoris', 'aurlok', 'aurlysse', 'aureth'].includes(look)) {   // + sheet 28: Aurlok / Aurlysse / Aureth stand up on the same biped   // + M270: Croakoris stands up on the same biped (+ two whip chains)   // + sheet 16: Cragkor stands up on the same biped   // + sheet 15: Arclotar / Arclelle / Arcis stand up on the same biped   // + sheet 11: Croakalys stands up on the same biped   // sheet 9b: Croakarc's four: three stand UP on the ground biped (legs + arms + a tail), Arcvik stays the skink; all on the ground, her motif drawn
      const s1 = await sample('walk', 14, 70, 2), names = s1?.names ?? [], up = look !== 'arcvik'
      const limbs = (up ? ['b_leg_l', 'b_shin_l', 'b_leg_r', 'b_shin_r', 'b_arm_l', 'b_farm_l', 'b_arm_r', 'b_farm_r'] : ['b_fl_up', 'b_fr_up', 'b_hl_up', 'b_hr_up']).filter(x => names.includes(x))
      ok(limbs.length === (up ? 8 : 4) && names.includes('b_tail4') && !names.includes('b_hover'), `#${row.num} ${up ? 'the upright biped: legs + arms' : 'the skink: four legs'} + a tail, no hover (${names.length} bones)`)
      if (look === 'croakoris') ok(['l', 'r'].every(s => [1, 2, 3, 4].every(i => names.includes(`b_whip_${s}${i}`))), `#${row.num} M270: her two whips, a four-bone chain each (${names.filter(x => x.startsWith('b_whip_')).length} whip bones)`)
      for (const c of ['idle', 'walk', 'run', 'sit', 'lie']) {
        const s2 = await sample(c, 6, 250), o = s2?.out ?? [{ low: -9, blow: 9 }], lo = Math.min(...o.map(x => x.low)), bhi = Math.max(...o.map(x => x.blow))
        ok(lo >= -0.003 && bhi < (c === 'lie' ? 0.10 : 0.04), `#${row.num} ${c}: nothing under the ground (lowest body / aura ${(lo * 1000).toFixed(1)} mm glb) and her body on it (body lowest at most ${(bhi * 1000).toFixed(1)} mm)`)
      }
    }
    if (['arclun', 'craglaya', 'craglix', 'craglomyr', 'marlothar', 'marnami', 'marlivex', 'marleth', 'aurlis'].includes(look)) {   // + sheet 28: Aurlis stays on four legs (rig_auraq.py = rig_cragq.py)   // + sheet 18: Marlotl's four, all on four legs (rig_marlq.py = rig_cragq.py + the halo bone)   // + sheet 16: Craglotl's three on four legs (her rig_lotl skeleton + the halo bone; Craglomyr's crystals ride her head)   // sheet 15: Arclun stays on four legs (the live Arclotl's rig_lotl skeleton) + a halo bone for her sound rings: on the ground in every clip
      const s1 = await sample('idle', 2, 100), names = s1?.names ?? []
      ok(['b_fl_up', 'b_hr_paw', 'b_ear_l', 'b_tail4', 'b_halo'].every(x => names.includes(x)) && !names.includes('b_hover') && !names.includes('b_arm_l'), `#${row.num} on the lotl quadruped rig + halo (${names.length} bones)`)
      for (const c of ['idle', 'walk', 'run', 'sit', 'lie']) {
        const s2 = await sample(c, 6, 250), o = s2?.out ?? [{ low: -9, blow: 9 }], lo = Math.min(...o.map(x => x.low)), bhi = Math.max(...o.map(x => x.blow))
        ok(lo >= -0.003 && bhi < 0.04, `#${row.num} ${c}: nothing under the ground (lowest body / aura ${(lo * 1000).toFixed(1)} mm glb) and her body on it (body lowest at most ${(bhi * 1000).toFixed(1)} mm)`)
      }
    }
    if (['voltmerkor', 'voltmeraya', 'voltvis', 'voltmeth', 'marlivex', 'marleth', 'aurlysse', 'aurlis', 'aureth', 'leparkor', 'leparaya', 'brontis', 'leparceth', 'lepaurok', 'lepaurelle', 'lepauris', 'aurun', 'terrok', 'leporelle', 'leporis', 'lepormyr'].includes(look)) {   // + sheet 36: Lepore's earth aura is energy   // + sheet 35: Lepaura's mana is energy   // PROP-STRIP 11-29: Marlothar + Marnami + Aurlok left this list (no aura part left to be energy)   // + sheet 30: Leparc's storm is energy   // + sheet 28: Aurlotl's mana is energy   // + sheet 18: Marlotl's water is energy too   // BETA M250 on sheet 17: her lightning / storm is ENERGY (see-through, additive, no outline hull) and it crackles
      const ops: number[] = []; let mat: { tr: boolean; bl: number; dw: boolean; hull: boolean } | null = null
      for (let i = 0; i < 12; i++) {
        const e = await p.evaluate(() => { const b = (window as any).__spiritModel?.rigs?.get('gallery')?.body, m = b?.meshes?.aura?.material; return m ? { tr: !!m.transparent, bl: m.blending, dw: !!m.depthWrite, hull: !!b.meshes.auraHull, op: m.opacity as number } : null })
        if (e) { mat = e; ops.push(e.op) }; await sleep(130)
      }
      ok(!!mat && mat.tr && mat.bl === 2 && !mat.dw && !mat.hull, `#${row.num} M250: her motif is energy, not a solid prop (transparent ${mat?.tr}, additive ${mat?.bl === 2}, depthWrite ${mat?.dw}, outline hull ${mat?.hull})`)
      ok(ops.length >= 10 && Math.max(...ops) < 0.9 && new Set(ops.map(o => o.toFixed(2))).size >= 3, `#${row.num} M250: it crackles (opacity ${ops.map(o => o.toFixed(2)).join(' ')})`)
    }
    if (['mesathar', 'mesamelle', 'mesamis', 'mesamun', 'aurmerok', 'aurmelys', 'aurmevex', 'aurhael', 'voltmerkor', 'voltmeraya', 'voltvis', 'voltmeth'].includes(look)) {   // + sheet 15b: Aurmere's four on the same legged rig; + sheet 17: Voltmere's four
      // sheet 14: Mesamere's four WALK on the Shellmere line's own legged rig (four legs + feet, no flippers): on the ground in every clip
      const s1 = await sample('idle', 2, 100), names = s1?.names ?? []
      ok(['b_shell', 'b_neck', 'b_head', 'b_leg0_l', 'b_foot1_r', 'b_tail'].every(x => names.includes(x)) && !names.some(x => /^b_(flip|blade)/.test(x)), `#${row.num} on the Shellmere legged rig (${names.length} bones: shell, four legs + feet, no flippers)`)
      for (const c of ['idle', 'walk', 'run', 'sit', 'lie']) {
        const s2 = await sample(c, 6, 250), o = s2?.out ?? [{ low: -9, blow: 9 }], lo = Math.min(...o.map(x => x.low)), bhi = Math.max(...o.map(x => x.blow))
        ok(lo >= -0.003 && bhi < 0.04, `#${row.num} ${c}: nothing under the ground (lowest body / aura ${(lo * 1000).toFixed(1)} mm glb) and his body on it (body lowest at most ${(bhi * 1000).toFixed(1)} mm)`)
      }
    }
    if (look === 'vulnavex' || look === 'arcvex' || look === 'vulnoris' || look === 'vulnisk' || look === 'croakavis' || look === 'arcet') {   // M314 12-12: + arcet (her own hover rig, TWO copies)   // M314: + arcvex, + vulnoris, + vulnisk (Alex 11-30 'one per agent'), + croakavis 12-12 (her own frog rig, ONE copy)   // echo-strip 11-29 (Alex: the copies are a move): MOVED M314 (Alex 11-30 'copies run beside, fade'): her two copies are
      // back as that move ONLY (idle_copies, every 3rd idle loop; spirit-idle-copies.test.ts): two copy skeletons, and in the RUN they stay away (rest 1e-3)
      const s1 = await sample('run', 4, 60), eb = (s1?.names ?? []).filter(x => /^b_e\d_root$/.test(x))
      const sc = await p.evaluate(() => { const r = (window as any).__spiritModel?.rigs?.get('gallery')?.body; if (!r) return 9; const v = new (r.root.position.constructor)(), rs = r.root.getWorldScale(v.clone()).y || 1
        return Math.max(...r.bones.filter((b: any) => /^b_e\d_root$/.test(b.name)).map((b: any) => b.getWorldScale(v).x / rs)) })
      const NCOP = look === 'croakavis' ? 1 : 2
      ok(!!s1 && eb.length === NCOP && sc < 0.01, `#${row.num} her ${NCOP} cop${NCOP > 1 ? 'ies are' : 'y is'} an idle move only: in the run they are away (copy roots ${eb.length}, scale ${sc.toFixed(4)})`)
      // M314 11-30b (Alex: 'her own colours, see-through'): the copies are a GHOST of her: see-through, NORMAL blending (additive washed them taupe), no outline
      const gm = await p.evaluate(() => { const b = (window as any).__spiritModel?.rigs?.get('gallery')?.body, m = b?.meshes?.aura?.material, k = b?.meshes?.body?.material
        return m ? { tr: !!m.transparent, bl: m.blending, op: m.opacity as number, vc: !!m.vertexColors, hull: !!b.meshes.auraHull, em: m.emissive?.getHexString?.(), bem: k?.emissive?.getHexString?.() } : null })
      ok(!!gm && gm.tr && gm.bl === 1 && gm.op > 0.3 && gm.op <= 0.8 && gm.vc && !gm.hull && gm.em === gm.bem, `#${row.num} her copies are a ghost of her: see-through ${gm?.tr} (opacity ${gm?.op}), normal blending ${gm?.bl === 1}, her own vertex colours ${gm?.vc}, her body's emissive (#${gm?.em} vs #${gm?.bem}), outline ${gm?.hull}`)
    }
    if (look === 'vulnamyr') {   // M244 s1c: EIGHT tails, each its own chain; every clip clears the ground; in the sit the tips stay below her head
      for (const c of ['idle', 'walk', 'run', 'sit', 'lie']) {
        const s1 = await sample(c, 6, 250), lo = Math.min(...(s1?.out ?? [{ low: -9 }]).map(o => o.low))
        if (c === 'idle') { const ch = new Set((s1?.names ?? []).filter(x => /^b_tail_\d_[123]$/.test(x)).map(x => x.split('_')[2])); ok(ch.size === 8 && (s1?.names ?? []).filter(x => /^b_tail_\d_[123]$/.test(x)).length === 24, `#${row.num} EIGHT tail chains on the live rig (${ch.size} chains)`) }
        ok(lo >= -0.0015, `#${row.num} ${c}: lowest body / tails / halo vertex ${(lo * 1000).toFixed(1)} mm glb (>= 0)`)
      }
      const tips = await p.click('[data-gallery-clip="sit"]').then(() => sleep(1500)).then(() => p.evaluate(async () => {
        const r = (window as any).__spiritModel?.rigs?.get('gallery')?.body; if (!r) return null
        const m = r.meshes.body, si = m.geometry.getAttribute('skinIndex'), sw = m.geometry.getAttribute('skinWeight'), names: string[] = r.bones.map((b: any) => b.name), out = []
        for (let k = 0; k < 6; k++) {
          await new Promise(res => setTimeout(res, 300)); r.root.updateMatrixWorld(true); const inv = r.root.matrixWorld.clone().invert(), v = new (r.root.position.constructor)()
          let head = -9, tip = -9
          for (let i = 0; i < si.count; i++) {
            let best = 0, bw = 0; for (let c = 0; c < 4; c++) { const w = sw.getComponent(i, c); if (w > bw) { bw = w; best = si.getComponent(i, c) } }
            const n = names[best]; if (n !== 'b_head' && !/^b_tail_\d_3$/.test(n)) continue
            r.at('body', i, v); v.applyMatrix4(inv); if (n === 'b_head') head = Math.max(head, v.y); else tip = Math.max(tip, v.y)
          }
          out.push({ head, tip })
        }
        return out
      }))
      const worst = Math.max(...(tips ?? [{ head: 0, tip: 9 }]).map(t => t.tip - t.head))
      ok(!!tips && worst < 0, `#${row.num} sit: the tails' tips stay below the top of her head (highest tip minus head top ${(worst * 1000).toFixed(0)} mm glb)`)
    }
    if (look === 'vulnalys') {   // M244 s1c: Vulnara's fox build, bigger like a dire wolf: four legs; body length + height vs Vulnara as drawn
      const names = await p.evaluate(() => ((window as any).__spiritModel?.rigs?.get('gallery')?.body?.bones ?? []).map((b: any) => b.name) as string[])
      ok(['fl', 'fr', 'hl', 'hr'].every(l => names.includes(`b_${l}_paw`)) && !names.some(x => /^b_leg_/.test(x)), `#${row.num} four-legged (fox rig: ${names.filter(x => /_paw$/.test(x)).join(' ')})`)
      const L = await measure(), vr = GALLERY.find(r => r.name === 'Vulnara')
      await p.goto(`${url}/shimmer/dev?mode=spirits&spirit=${vr!.num}`, { waitUntil: 'load', timeout: 240000 }); await p.waitForSelector('[data-spirit-gallery]', { timeout: 120000 })
      let V = await measure(); const t1 = Date.now(); while (Date.now() - t1 < 60000 && !(V && V.n > 2000)) { await sleep(500); V = await measure() }
      const k = AWAKEN_GROW.vulnalys / formGrow('vulnara'), rl = L && V ? L.len * k / V.len : 0, rh = L && V ? L.tall * k / V.tall : 0
      ok(rl >= 1.25 && rh >= 1.25, `#${row.num} dire-wolf size vs Vulnara (#${vr!.num}) as drawn: body length x${rl.toFixed(2)}, height x${rh.toFixed(2)} (>= 1.25)`)
    }
  }
  ok(errs.length === 0, `owner errors: ${errs.length} ${errs.slice(0, 4).join(' | ')}`)
  // the non-owner: a fresh context with no owner cookie sees no gallery
  const q = await (await br.createBrowserContext()).newPage(); await q.setViewport({ width: W, height: H })
  const res = await q.goto(`${url}/shimmer/dev?mode=spirits&spirit=51`, { waitUntil: 'load', timeout: 120000 }).catch(() => null); await sleep(2500)
  const g = await q.$('[data-spirit-gallery]')
  ok(!g, `non-owner: no gallery (status ${res?.status()}, url ${q.url().replace(url, '')})`)
} finally { await br.close() }
console.log(fails ? `${fails} FAIL` : 'ALL PASS'); process.exit(fails ? 1 : 0)
