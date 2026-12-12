// BETA M314 11-30b (Alex on Vulnavex's gold / taupe copies: "her own colours, see-through"): a PIXEL check of a copy spirit's idle_copies in the
// owner gallery (/shimmer/dev?mode=spirits&spirit=<row>). Waits for the variant, waits until a copy is out at full size, freezes her mixer, projects
// copy + body vertices through the stage camera and samples the screenshot there: the copies' hue sits in HER body's hue band (her colours, not
// gold / taupe), they are see-through (the floor shows through: a copy pixel is not her body's opaque colour), and 0 page errors.
//   OWNER_KEY=... npx tsx scripts/m314-copy-hue.mts [--url https://ather.games] [--row 53] [--out docs/looks/idle-props-2026-11-30/prod-hue]
//   12-12 Croakavis leg (her own frog rig, ONE copy hopping round her, 8 s idle loop): --row 93
//   12-12 Arcet leg (her own hover rig, TWO copies flying round her; her lamp shares the aura AFTER the copies: --lamp 282): --row 73
//   M314 s2 12-12: 'not grey' is RELATIVE to her own body (she is pale: body median sat 0.12): copy median sat / body median sat in [0.65, 1.33]
//   (derived: a ghost pixel = 0.7 x her + 0.3 x the floor, a grey floor adds no chroma: ~0.7 of her saturation, less a little noise: 0.65;
//   measured 0.77 on prod 12-12. Above 1.33 the copy is a colour she is not. A GREY copy still reads ~0.57 (the rim light is gold): --mutate-grey
//   proves it fails. Her body's pixels are only those no copy covers (a copy in front of her would grey her own reading). --mutate-grey paints the copies grey
//   in the page before the shot: that run MUST fail. Arcet also: her lamp is SOLID (its own mesh, not see-through), and the bounds leg: every
//   copy vertex inside her culling box + ball over a sampled loop (s1: the copies flew out of it and popped at a screen edge).
import puppeteer from 'puppeteer-core'
import sharp from 'sharp'
import { mkdirSync } from 'fs'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const LAMP: Record<string, string> = { '73': '282' }   // the aura's lamp vertices after the copies (arcet-idle-copies.json lamp_verts)
const MUT_GREY = process.argv.includes('--mutate-grey')
// M314 12-12: Croakavis's copy also carries her LURE (the last 686 vertices of the copy, croakavis-idle-copies.json lure_verts, taken from her EYES
// mesh, not her body): the hue band is HER BODY's, so it reads only the copy's body vertices; the lure has its own leg (row 93) below. With the lure
// counted (23% of the copy's vertices on a thin stalk: most samples land on the backdrop) the band read 70% on prod.
const LURE: Record<string, number> = { '93': 686 }
// M314 s3 12-12: Arcet's copies are an afterimage TRAIL (each copy fainter than the one before: vertex alpha 1, 0.6). The frozen frame is her trail's
// PEAK (clip t 2.0 s: both copies strung out behind her), and the saturation ratio reads the FIRST copy (the full ghost share the bound was derived
// for); the second copy is in the hue band leg (its own share is 0.6 x that: a fainter copy, by design, not a grey one).
const FREEZE: Record<string, number> = { '73': 2.0 }
// and SIDE-ON (canon 'seen side-on'; her root turned a quarter): from the front her trail hides BEHIND her and a copy vertex samples HER opaque body
// (12-12 first run: 0.62x). A first-copy pixel counts only where her body does not cover it (the mirror of the body rule below).
const SIDE: Record<string, number> = { '73': Math.PI / 2 }
const url = flag('--url', 'https://ather.games'), row = flag('--row', '53'), lamp = +flag('--lamp', LAMP[flag('--row', '53')] ?? '0'), out = flag('--out', 'docs/looks/idle-props-2026-11-30/prod-hue'), KEY = process.env.OWNER_KEY
if (!KEY) { console.error('no OWNER_KEY'); process.exit(2) }
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms)); let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails++ }
const hsv = (r: number, g: number, b: number) => { const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn
  let h = 0; if (d > 0) h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4
  return { h: (h * 60 + 360) % 360, s: mx ? d / mx : 0, v: mx / 255 } }
const br = await puppeteer.launch({ protocolTimeout: 900000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
try {
  const errs: string[] = [], p = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', e => errs.push(String(e).slice(0, 300))); p.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text().slice(0, 300)) })
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(() => {})
  await sleep(1500); errs.length = 0
  await p.evaluateOnNewDocument(() => { const f = window.fetch.bind(window); window.fetch = (u, i) => ((i?.method ?? 'GET').toUpperCase() !== 'GET') ? Promise.resolve(new Response('{}', { status: 200 })) : f(u, i); navigator.sendBeacon = () => true })
  await p.goto(`${url}/shimmer/dev?mode=spirits&spirit=${row}`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForSelector('[data-spirit-gallery]', { timeout: 120000 })
  const st = () => p.evaluate(() => { const r = (window as any).__spiritModel?.rigs?.get('gallery')?.body; if (!r) return null
    const v = new (r.root.position.constructor)(), rs = r.root.getWorldScale(v.clone()).y || 1
    return { idle: r.state().idle as string, sc: Math.max(0, ...r.bones.filter((b: any) => /^b_e\d_root$/.test(b.name)).map((b: any) => b.getWorldScale(v).x / rs)), title: document.querySelector('[data-gallery-title]')?.textContent ?? '' } })
  let s = await st(); const t0 = Date.now()
  while (Date.now() - t0 < 60000 && !s) { await sleep(500); s = await st() }
  await p.click('[data-gallery-clip="idle"]').catch(() => {})
  const box = await p.evaluate(() => { const cs = [...document.querySelectorAll('[data-spirit-gallery] canvas')] as HTMLCanvasElement[]; const c = cs.sort((a, b) => b.clientWidth * b.clientHeight - a.clientWidth * a.clientHeight)[0]
    if (!c) return null; c.scrollIntoView({ block: 'center' }); const r = c.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height } })
  // the stage camera: caught off her aura mesh's own render call
  await p.evaluate(() => { const r = (window as any).__spiritModel?.rigs?.get('gallery')?.body; const m = r?.meshes?.aura; if (m) m.onBeforeRender = (rd: any, _s: unknown, cam: any) => { if (!cam.isPerspectiveCamera) return; const w = window as any, q = rd.domElement.getBoundingClientRect(); w.__copyCam = cam; w.__copyBox = { x: q.x + scrollX, y: q.y + scrollY, w: q.width, h: q.height } } })
  ok(!!s && !!box, `${s?.title}: rig body up, stage ${JSON.stringify(box)}`)
  while (Date.now() - t0 < 180000 && (s = await st()) && !(s.idle === 'idle_copies' && s.sc > 0.8)) await sleep(60)
  ok(s?.idle === 'idle_copies' && (s?.sc ?? 0) > 0.8, `idle_copies playing with a copy out at full size (scale ${s?.sc.toFixed(2)}) after ${((Date.now() - t0) / 1000).toFixed(0)} s`)
  if (MUT_GREY) await p.evaluate(() => { const m = (window as any).__spiritModel?.rigs?.get('gallery')?.body?.meshes?.aura?.material; if (m) { m.vertexColors = false; m.color.set('#8a8a8a'); m.emissive.set('#3a3a3a'); m.needsUpdate = true } })   // the mutation: grey copies
  // freeze her, then project: copy vertices (only the copy that is out) + body vertices, in canvas pixels
  const pts = await p.evaluate(async (lamp: number, ft: number, sy: number, lure: number) => { const w = window as any, r = w.__spiritModel?.rigs?.get('gallery')?.body; if (!r) return null
    if (sy) r.root.rotation.y += sy
    r.mixer.timeScale = 0; if (ft >= 0) { const a = (r.mixer as any)._actions.find((x: any) => x.getClip().name === 'idle_copies'); if (a) { a.time = ft; r.mixer.update(0) } }
    await new Promise(res => requestAnimationFrame(() => requestAnimationFrame(res))); await new Promise(res => setTimeout(res, 400))
    const cam = w.__copyCam; if (!cam) return null; r.root.updateMatrixWorld(true)
    const V = r.root.position.constructor, v = new V(), rs = r.root.getWorldScale(new V()).y || 1
    const out = r.bones.filter((b: any) => /^b_e\d_root$/.test(b.name)).map((b: any) => b.getWorldScale(new V()).x / rs > 0.5)
    const proj = (part: string, step: number, keep: (i: number) => boolean) => { const m = r.meshes[part], n = m.geometry.getAttribute('position').count, res: number[][] = []
      for (let i = 0; i < n; i += step) { if (!keep(i)) continue; r.at(part, i, v); v.project(cam); if (Math.abs(v.x) < 1 && Math.abs(v.y) < 1) res.push([v.x, v.y]) }; return res }
    const nA = (r.meshes.aura.geometry.getAttribute('position').count - lamp) / Math.max(1, out.length)   // 12-12: per copy (Croakavis #93 has ONE copy; the foxes two; Arcet's lamp after hers)
    const bodyV = (i: number) => i % nA < nA - lure   // the copy's own body (not her lure, which comes from her eyes mesh)
    return { copy: proj('aura', 3, i => i < nA * out.length && out[Math.floor(i / nA)] && bodyV(i)), copy0: proj('aura', 3, i => i < nA && out[0] && bodyV(i)), body: proj('body', 7, () => true), out, box: w.__copyBox as { x: number; y: number; w: number; h: number } }
  }, lamp, FREEZE[row] ?? -1, SIDE[row] ?? 0, LURE[row] ?? 0)
  await sleep(300)
  const cb = pts?.box ?? box!; console.log('render canvas', JSON.stringify(cb), 'copy pts', pts?.copy.length, 'body pts', pts?.body.length)
  const png = await p.screenshot({ type: 'png', clip: { x: cb.x, y: cb.y, width: Math.min(cb.w, 1280 - cb.x), height: cb.h } }) as Buffer
  await sharp(png).jpeg({ quality: 85 }).toFile(`${out}/${row}-copies-frozen.jpg`)
  const { data, info } = await sharp(png).raw().toBuffer({ resolveWithObject: true })
  const px = (q: number[]) => { const x = Math.min(info.width - 1, Math.round((q[0] + 1) / 2 * (cb.w - 1))), y = Math.min(info.height - 1, Math.round((1 - q[1]) / 2 * (cb.h - 1))), o = (y * info.width + x) * info.channels; return [data[o], data[o + 1], data[o + 2]] }
  const toPx = (q: number[]) => [(q[0] + 1) / 2 * cb.w, (1 - q[1]) / 2 * cb.h], cP = (pts?.copy ?? []).map(toPx)   // M314 s2: her body = only where no copy covers her (8 px)
  const bodyFree = (pts?.body ?? []).filter(q => { const [x, y] = toPx(q); return !cP.some(([a, b]) => Math.abs(a - x) < 8 && Math.abs(b - y) < 8) })
  const cs = (pts?.copy ?? []).map(px).map(c => hsv(c[0], c[1], c[2])), bs = bodyFree.map(px).map(c => hsv(c[0], c[1], c[2]))
  const coloured = (a: { s: number; v: number }[]) => a.filter(x => x.s > 0.12 && x.v > 0.12)
  const cc = coloured(cs), bc = coloured(bs), hist = (a: { h: number }[]) => { const h = new Array(12).fill(0); for (const x of a) h[Math.floor(x.h / 30) % 12]++; return h.map(n => +(n / Math.max(1, a.length)).toFixed(2)) }
  const hb = hist(bc), hc = hist(cc), band = new Set(hb.map((f, i) => [f, i]).filter(([f]) => f >= 0.05).map(([, i]) => i))
  const inBand = cc.filter(x => band.has(Math.floor(x.h / 30) % 12)).length / Math.max(1, cc.length)
  console.log('body hue hist (30 deg bins)', JSON.stringify(hb)); console.log('copy hue hist', JSON.stringify(hc))
  ok(cc.length > 40 && inBand > 0.8, `the copies are HER colours: ${(inBand * 100).toFixed(0)}% of ${cc.length} coloured copy pixels in her body's hue band (bins ${[...band].map(i => i * 30)} deg)`)
  const med = (a: number[]) => [...a].sort((x, y) => x - y)[a.length >> 1] ?? 0
  const bP = (pts?.body ?? []).map(toPx), c0 = FREEZE[row] !== undefined ? (pts?.copy0 ?? []).filter(q => { const [x, y] = toPx(q); return !bP.some(([a, b]) => Math.abs(a - x) < 8 && Math.abs(b - y) < 8) }).map(px).map(c => hsv(c[0], c[1], c[2])) : cs
  let cm = med(c0.map(x => x.s)), bm = med(bs.map(x => x.s)), ratio = cm / Math.max(1e-6, bm), REF = 'her body'
  if (FREEZE[row] !== undefined) { // M314 s3: side-on, a copy's backdrop is the warm wall, not the grey floor the 0.7-share derivation assumed (it adds the
    // OPPOSITE hue: 12-12 run 2 read 0.56x her body). So measure the backdrop: the same frame with the copies hidden, and the reference = what a ghost
    // of her at the aura's opacity over THAT backdrop is (op x her median body colour + (1 - op) x the backdrop pixel). The bound stays [0.65, 1.33].
    const bgPng = await p.evaluate(async () => { const b = (window as any).__spiritModel?.rigs?.get('gallery')?.body; for (const k of ['aura', 'auraDepth']) if (b?.meshes?.[k]) b.meshes[k].visible = false
      await new Promise(res => requestAnimationFrame(() => requestAnimationFrame(res))); await new Promise(res => setTimeout(res, 300)); return (b?.meshes?.aura?.material?.opacity ?? 0.7) as number })
      .then(async op => ({ op, png: await p.screenshot({ type: 'png', clip: { x: cb.x, y: cb.y, width: Math.min(cb.w, 1280 - cb.x), height: cb.h } }) as Buffer }))
    await p.evaluate(() => { const b = (window as any).__spiritModel?.rigs?.get('gallery')?.body; for (const k of ['aura', 'auraDepth']) if (b?.meshes?.[k]) b.meshes[k].visible = true })
    const bg = await sharp(bgPng.png).raw().toBuffer({ resolveWithObject: true }), herRgb = [0, 1, 2].map(ch => med(bodyFree.map(px).map(c => c[ch])))
    const c0p = (pts?.copy0 ?? []).filter(q => { const [x, y] = toPx(q); return !bP.some(([a, b]) => Math.abs(a - x) < 8 && Math.abs(b - y) < 8) })
    const pred = c0p.map(q => { const x = Math.min(bg.info.width - 1, Math.round((q[0] + 1) / 2 * (cb.w - 1))), y = Math.min(bg.info.height - 1, Math.round((1 - q[1]) / 2 * (cb.h - 1))), o = (y * bg.info.width + x) * bg.info.channels
      const g = [bg.data[o], bg.data[o + 1], bg.data[o + 2]], c = [0, 1, 2].map(ch => bgPng.op * herRgb[ch] + (1 - bgPng.op) * g[ch]); return hsv(c[0], c[1], c[2]).s })
    console.log(`(info) vs her body alone: ${ratio.toFixed(2)}x; her median rgb ${herRgb}, ghost opacity ${bgPng.op}`)
    bm = med(pred); ratio = cm / Math.max(1e-6, bm); REF = `a ghost of her over its own backdrop (${pred.length} px)`
  }
  ok(bm > 0.05 && ratio >= 0.65 && ratio <= 1.33, `the copies are not grey / taupe, nor a colour she is not: median ${FREEZE[row] !== undefined ? `first-copy (side-on, ${c0.length} px clear of her) ` : 'copy '}saturation ${cm.toFixed(3)} = ${ratio.toFixed(2)} x ${REF}'s ${bm.toFixed(3)} (in [0.65, 1.33])${MUT_GREY ? ' [MUTATION grey copies: must FAIL]' : ''}`)
  await p.evaluate(() => { const r = (window as any).__spiritModel?.rigs?.get('gallery')?.body; if (r) r.mixer.timeScale = 1 })
  if (row === '73') { // M314 s2: her lamp SOLID, the copies the ghost; bounds: every copy vertex inside her culling box + ball, sampled over the loop
    const lm = await p.evaluate(() => { const b = (window as any).__spiritModel?.rigs?.get('gallery')?.body, l = b?.meshes?.lamp?.material, a = b?.meshes?.aura?.material
      return { lamp: l ? { tr: !!l.transparent, op: l.opacity as number, dw: !!l.depthWrite, vis: !!b.meshes.lamp.visible, tris: (b.meshes.lamp.geometry.getIndex()?.count ?? 0) / 3, hull: !!b.meshes.lampHull } : null, aura: a ? { tr: !!a.transparent, op: a.opacity as number, front: !!b.meshes.auraDepth && b.meshes.auraDepth.material.colorWrite === false } : null } })
    ok(!!lm.lamp && !lm.lamp.tr && lm.lamp.op === 1 && lm.lamp.dw && lm.lamp.vis && lm.lamp.tris > 100 && lm.lamp.hull, `her LAMP is solid, not see-through: transparent ${lm.lamp?.tr}, opacity ${lm.lamp?.op}, depth write ${lm.lamp?.dw}, ${lm.lamp?.tris} tris, outlined ${lm.lamp?.hull}`)
    ok(!!lm.aura && lm.aura.tr && lm.aura.op < 0.9 && lm.aura.front, `only the copies are the ghost: aura transparent ${lm.aura?.tr} opacity ${lm.aura?.op}, front surface only (depth pre-pass) ${lm.aura?.front}`)
    const bd = await p.evaluate(async () => { const b = (window as any).__spiritModel?.rigs?.get('gallery')?.body, m = b?.meshes?.aura; if (!m) return null
      const V = b.root.position.constructor, v = new V(), inv = m.matrixWorld.clone(), n = m.geometry.getAttribute('position').count; let out = 0, tot = 0, far = 0, frames = 0
      for (let f = 0; f < 300 && frames < 24; f++) { await new Promise(res => setTimeout(res, 120)); if (b.state().idle !== 'idle_copies') continue; frames++; m.updateMatrixWorld(true); inv.copy(m.matrixWorld).invert()
        for (let i = 0; i < n; i += 5) { b.at('aura', i, v); v.applyMatrix4(inv); tot++; far = Math.max(far, v.distanceTo(m.boundingSphere.center)); if (!m.boundingBox.containsPoint(v) || !m.boundingSphere.containsPoint(v)) out++ } }
      return { out, tot, frames, far, r: m.boundingSphere.radius as number } })
    ok(!!bd && bd.frames >= 5 && bd.out === 0, `bounds: every copy vertex inside her culling box + ball (${bd?.out} of ${bd?.tot} outside over ${bd?.frames} frames; farthest ${bd?.far.toFixed(2)} vs r ${bd?.r})`)
  }
  { // M314 12-12 (Alex: the front pass on ALL ghosts, fox line + Croakavis): every ghost aura draws only its front surface (depth-only pre-pass after her body)
    const fr = await p.evaluate(() => { const b = (window as any).__spiritModel?.rigs?.get('gallery')?.body, a = b?.meshes?.aura, d = b?.meshes?.auraDepth
      return { tr: !!a?.material?.transparent, op: a?.material?.opacity as number, depth: !!d && d.material.colorWrite === false && d.renderOrder === 1 && d.geometry === a.geometry && d.visible } })
    ok(fr.tr && fr.op < 0.9 && fr.depth, `the copies are a ghost that shows only its FRONT surface: aura transparent ${fr.tr} opacity ${fr.op}, depth-only pre-pass (renderOrder 1, same geometry) ${fr.depth}`)
  }
  if (row === '93') { // M314 12-12 (Alex: Croakavis keeps ONE copy and the copy carries her LURE): the copy holds every lure vertex of her eyes mesh, on its own lure bones
    const lu = await p.evaluate(() => { const b = (window as any).__spiritModel?.rigs?.get('gallery')?.body; if (!b) return null
      const cnt = (part: string, re: RegExp) => { const m = b.meshes[part], g = m.geometry, sj = g.getAttribute('skinIndex'), sw = g.getAttribute('skinWeight'), names = m.skeleton.bones.map((x: any) => x.name); let n = 0
        for (let i = 0; i < g.getAttribute('position').count; i++) { let w = 0; for (let c = 0; c < 4; c++) if (re.test(names[sj.getComponent(i, c)] ?? '')) w += sw.getComponent(i, c); if (w > 0.5) n++ } return n }
      const copies = b.bones.filter((x: any) => /^b_e\d_root$/.test(x.name)).length
      return { eyes: cnt('eyes', /^b_lure\d?$/), copy: cnt('aura', /^b_e0_lure\d?$/), copies } })
    ok(!!lu && lu.copies === 1 && lu.eyes > 300 && lu.copy === lu.eyes, `ONE copy (${lu?.copies}) and it carries her LURE: ${lu?.copy} copy vertices on b_e0_lure* = her own ${lu?.eyes} lure vertices`)
  }
  ok(errs.length === 0, `0 page errors (${errs.slice(0, 3).join(' | ')})`)
} finally { await br.close() }
console.log(fails ? `FAILED ${fails}` : 'ALL PASS'); process.exit(fails ? 1 : 0)
