// M385 s3: WEND's turnaround sheet (front / 3-4 / side / back), a close-up of his face (spectacles, tufts, pencil), Wend beside a
// Glade Moglin (Hazel, LOCKED) for height, the colour strip, and a mock of the ATC counter with Benji (his keeper model) and Wend at
// their game spots (lingston.ts). No server, no game: the builders alone (wend-look.ts on the one Moglin body, benji-look.ts),
// posed the way the rig poses them (MoglinModel: holds, lean, tip, the bench's joint dials), drawn with a toon ramp + ink.
//   npx tsx scripts/wend-sheet.mts <out.jpg>     (run under `coord browser run`: it starts a headless chromium)
import puppeteer from 'puppeteer-core'
import { buildSync } from 'esbuild'
import { WEND_COLOR, WEND_NOTES } from '../src/app/shimmer/open/shared/wend-look'
const out = process.argv[2] ?? '/tmp/wend-sheet.jpg'
const js = buildSync({ stdin: { contents: `import * as THREE from 'three'
import { wendFigure, WEND_POSE } from './src/app/shimmer/open/shared/wend-look'
import { moglinFigure } from './src/app/shimmer/open/shared/moglin-figure'
import { moglinDials, legLift, earTurn } from './src/app/shimmer/open/shared/moglin-dials'
import { buildBenji } from './src/app/shimmer/open/shared/benji-look'
import { mergeKeeper, KEEPER_MOVERS } from './src/app/shimmer/open/shared/keeper-merge'
import { skinMergedKeeper } from './src/app/shimmer/open/shared/figure-skin'
import { poseKeeper } from './src/app/shimmer/open/shared/keeper-figure'
import { COUNTER, ATTENDANT_Z, BENJI_X, DAIS, WEND_X, WEND_Z } from './src/app/shimmer/open/ather/lingston'
Object.assign(window, { THREE, wendFigure, WEND_POSE, moglinFigure, moglinDials, legLift, earTurn, buildBenji, mergeKeeper, poseKeeper, skinMergedKeeper, KEEPER_MOVERS, LING: { COUNTER, ATTENDANT_Z, BENJI_X, DAIS, WEND_X, WEND_Z } })`, resolveDir: process.cwd(), loader: 'ts' },
  bundle: true, write: false, format: 'iife', define: { 'process.env.NODE_ENV': '"production"' }, loader: { '.json': 'json' } }).outputFiles[0].text
const W = 1280, H = 970
const br = await puppeteer.launch({ executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
try {
  const p = await br.newPage(); await p.setViewport({ width: W, height: H })
  p.on('pageerror', e => console.log('PAGEERROR', e.message)); p.on('console', m => { if (m.type() === 'error') console.log('CONSOLE', m.text()) })
  await p.setContent('<body style="margin:0;background:#efe6d2;font-family:system-ui"></body>'); await p.addScriptTag({ content: js }); await p.evaluate('window.__name = f => f')
  const info = await p.evaluate((W: number, H: number, COL: Record<string, string>, notes: string[]) => {
    const { THREE, wendFigure, WEND_POSE, moglinFigure, moglinDials, legLift, earTurn, buildBenji, mergeKeeper, poseKeeper, skinMergedKeeper, KEEPER_MOVERS, LING } = window as any
    const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setPixelRatio(1); r.setSize(W, H); r.setScissorTest(true); r.setClearColor('#efe6d2'); r.clear(); document.body.append(r.domElement)
    r.domElement.style.cssText = 'position:absolute;left:0;top:0'
    const light = (s: any) => { s.add(new THREE.HemisphereLight('#ffffff', '#6a5a48', 1.6)); const sun = new THREE.DirectionalLight('#fff4dd', 1.7); sun.position.set(2, 5, 4); s.add(sun) }
    const ramp = (() => { const t = new THREE.DataTexture(new Uint8Array([90, 170, 255]), 3, 1, THREE.RedFormat); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t })()
    const vt = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: ramp }), vi = new THREE.MeshBasicMaterial({ color: '#1c1712', side: THREE.BackSide }), vf = new THREE.MeshBasicMaterial({ vertexColors: true })
    // a Moglin posed the rig's way (moglin-model.tsx): the idle arms at t 0 unless it holds; lean + tip; the bench's joint dials
    const moglin = (f: any, pose: { lean: number; tip: number; scale: number }) => {
      const D = moglinDials(), J: Record<string, any> = {}
      const mk = (n: string) => { const g = new THREE.Group(); g.position.set(...f.joints[n].at); g.add(new THREE.Mesh(f.joints[n].toon, vt), new THREE.Mesh(f.joints[n].ink, vi)); J[n] = g; return g }
      const body = mk('body'), head = mk('head'); body.add(mk('legL'), mk('legR'), mk('armL'), mk('armR'), head); head.add(mk('earL'), mk('earR'))
      head.add(new THREE.Mesh(f.face, vf)); const ey = new THREE.Group(); ey.position.set(...f.eyesAt); ey.add(new THREE.Mesh(f.eyes, vf)); head.add(ey)
      const aL = f.holds ? [f.holds.pitch, -f.holds.roll] : [-1.15, -0.55], aR = f.holds ? [f.holds.pitch, f.holds.roll] : [-1.15, 0.55]
      body.rotation.x = pose.lean; body.position.y = legLift(D)
      head.rotation.z = pose.tip; head.position.y = f.joints.head.at[1] + D.headLift; head.scale.setScalar(D.head)
      J.earL.rotation.z = earTurn(D, -1, 0); J.earR.rotation.z = earTurn(D, 1, 0); J.earL.scale.setScalar(D.ear); J.earR.scale.setScalar(D.ear)
      J.armL.rotation.set(aL[0], 0, -aL[1]); J.armR.rotation.set(aR[0], 0, -aR[1]); for (const a of [J.armL, J.armR]) a.scale.set(D.armW, D.armLen, D.armW)
      for (const l of [J.legL, J.legR]) l.scale.set(D.legW, D.legLen, D.legW)
      const g = new THREE.Group(); g.add(body); g.scale.setScalar(pose.scale); return { g, J }
    }
    const wend = () => moglin(wendFigure(), WEND_POSE)
    const label = (x: number, y: number, t: string, sub = '', size = 15) => { const d = document.createElement('div'); d.style.cssText = `position:absolute;left:${x}px;top:${y}px;font:700 ${size}px system-ui;color:#2a2018`; d.textContent = t; if (sub) { const u = document.createElement('div'); u.style.cssText = 'font:400 12px system-ui;color:#4a3a2a'; u.textContent = sub; d.append(u) } document.body.append(d) }
    const cell = (x: number, y: number, w: number, h: number, s: any, cam: any, bg = '#d9cdb3') => { s.background = new THREE.Color(bg); cam.aspect = w / h; cam.updateProjectionMatrix(); r.setViewport(x, H - y - h, w, h); r.setScissor(x, H - y - h, w, h); r.render(s, cam) }
    const ground = (s: any) => s.add(new THREE.Mesh(new THREE.CircleGeometry(0.45, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#c4b696' })))
    const w0 = wend(); const bb = new THREE.Box3().setFromObject(w0.g), hgt = bb.max.y
    let tris = 0; Object.values(wendFigure().joints).forEach((j: any) => { tris += j.toon.index.count / 3 })
    // ── row 1: the turnaround ──
    label(16, 10, 'WEND (M385 s3): the old Moglin trader, the one Moglin body in his own dress', `design-briefs/wend.md (Magii, lock-for-AFK) · the counter pose (paws forward + down, lean ${WEND_POSE.lean}, head tip ${WEND_POSE.tip}) · x${WEND_POSE.scale} · height ${hgt.toFixed(2)} m · ${Math.round(tris)} body tris · 3 skinned draws in game`, 18)
    const views: [string, number][] = [['Front', 0], ['3/4', -0.7], ['Side (his left)', -Math.PI / 2], ['Back', Math.PI]]
    views.forEach(([name, yaw], i) => {
      const s = new THREE.Scene(); light(s); const k = wend(); k.g.rotation.y = yaw; s.add(k.g); ground(s)
      const cam = new THREE.PerspectiveCamera(26, 1, 0.1, 50); cam.position.set(0, hgt * 0.55, 3.5); cam.lookAt(0, hgt * 0.5, 0)
      cell(i * 256 + 2, 56, 252, 440, s, cam); label(i * 256 + 12, 62, name)
    })
    // beside a Glade Moglin (Hazel, LOCKED) for height + style
    { const s = new THREE.Scene(); light(s); const k = wend(); k.g.position.x = 0.32; s.add(k.g); const hz = moglin(moglinFigure('hazel'), { lean: 0, tip: 0, scale: 1 }); hz.g.position.x = -0.32; s.add(hz.g)
      const cam = new THREE.PerspectiveCamera(26, 1, 0.1, 50); cam.position.set(0, 0.55, 3.8); cam.lookAt(0, 0.5, 0); cell(1026, 56, 252, 440, s, cam); label(1036, 62, 'Beside Hazel', 'a Glade Moglin (LOCKED), for height') }
    // ── row 2: the ATC counter mock (Benji + Wend at their game spots), the close-up, the colour strip ──
    const C = LING.COUNTER, s = new THREE.Scene(); light(s)
    s.add(new THREE.Mesh(new THREE.PlaneGeometry(20, 12).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#8a9a5a' })))
    const box = (w: number, h: number, d: number, c: string, x: number, y: number, z: number) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshLambertMaterial({ color: c })); m.position.set(x, y, z); s.add(m) }
    box(C.half * 2, C.h + 0.6, C.d, '#6b4a30', 0, C.h / 2 - 0.3, C.z); box(C.half * 2 + 0.3, 0.1, C.d + 0.3, '#8a6a46', 0, C.h + 0.05, C.z)
    box(C.half * 2, LING.DAIS.h, LING.DAIS.z0 - LING.DAIS.z1, '#9a8a70', 0, LING.DAIS.h / 2, (LING.DAIS.z0 + LING.DAIS.z1) / 2)
    const kb = buildBenji(); mergeKeeper(kb); skinMergedKeeper(kb.group, KEEPER_MOVERS); poseKeeper(kb, 0); kb.group.position.set(LING.BENJI_X, LING.DAIS.h, LING.ATTENDANT_Z); s.add(kb.group)
    const wc = wend(); wc.g.position.set(LING.WEND_X, LING.DAIS.h, LING.WEND_Z); s.add(wc.g); s.updateMatrixWorld(true)
    // where his paws are against the counter's top (the slab top = C.h + 0.1)
    const paw = (a: any) => new THREE.Vector3(0, -0.17, 0).applyMatrix4(a.matrixWorld)
    const pL = paw(wc.J.armL), pR = paw(wc.J.armR), top = C.h + 0.1, back = C.z - (C.d + 0.3) / 2
    const cam = new THREE.PerspectiveCamera(36, 1, 0.1, 80); cam.position.set(1.3, 1.65, 2.2); cam.lookAt(1.15, 1.0, LING.ATTENDANT_Z + 0.4)
    cell(2, 510, 636, 450, s, cam, '#b9d2e2'); label(12, 516, 'At the ATC counter (mock: counter, dais, Benji + Wend at their game spots)', `Wend at x ${LING.WEND_X}, z ${LING.WEND_Z} · paws ${(pL.y - top).toFixed(3)} m over the top · Benji's sleeves are missing (gloves float) in game too: a separate Benji defect`, 14)
    // the close-up: spectacles, tufts, pencil
    const s2 = new THREE.Scene(); light(s2); const kc = wend(); kc.g.rotation.y = 0.55; s2.add(kc.g); s2.updateMatrixWorld(true)
    const hc = new THREE.Vector3(0, 0.2, 0).applyMatrix4(kc.J.head.matrixWorld)
    const c2 = new THREE.PerspectiveCamera(24, 1, 0.1, 50); c2.position.set(hc.x, hc.y + 0.05, hc.z + 1.9); c2.lookAt(hc.x, hc.y - 0.05, hc.z)
    cell(642, 510, 316, 450, s2, c2); label(652, 516, 'Face', 'spectacles on a cord · tufts · pencil')
    const sw = document.createElement('div'); sw.style.cssText = 'position:absolute;left:964px;top:510px;width:304px;font:12px system-ui;color:#2a2018'
    sw.innerHTML = '<div style="font:700 15px system-ui;margin-bottom:6px">Colour strip</div><div style="display:flex;flex-wrap:wrap;gap:4px">' + Object.keys(COL).map(k => `<div style="width:72px"><div style="height:22px;background:${COL[k]};border:1px solid #1c1712"></div>${k}</div>`).join('') + '</div>'
      + '<div style="font:700 15px system-ui;margin:10px 0 4px">Brief points carried</div>' + notes.map(n => `<div>· ${n}</div>`).join('')
    document.body.append(sw)
    return { height: hgt, tris: Math.round(tris), pawL: pL.toArray().map((v: number) => +v.toFixed(3)), pawR: pR.toArray().map((v: number) => +v.toFixed(3)), top, back }
  }, W, H, WEND_COLOR as unknown as Record<string, string>, [...WEND_NOTES])
  console.log(JSON.stringify(info))
  await p.screenshot({ path: out as `${string}.jpg`, type: 'jpeg', quality: 90 })
  console.log('wrote', out)
} finally { await br.close() }
