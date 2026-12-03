// M385 s1 (+ s2: the LOCKED front inset on the left, the model matched to it): Benji's turnaround sheet (front / 3-4 / side / back, a close-up of his face + Strixen, the colour strip) and a mock of
// the ATC counter with today's stand-in beside him. No server, no game: the keeper builder alone (benji-look.ts), merged the way
// the game merges a keeper (mergeKeeper), drawn with the keeper's own toon ramp + ink.
//   npx tsx scripts/benji-sheet.mts <out.jpg>     (run under `coord browser run`: it starts a headless chromium)
import puppeteer from 'puppeteer-core'
import { buildSync } from 'esbuild'
import { readFileSync } from 'node:fs'
import { BENJI_COLOR, BENJI } from '../src/app/shimmer/open/shared/benji-look'
const LOCKED = process.env.BENJI_LOCKED ?? '/root/athernyx/assets/concept-1672/benji/benji-1672-LOCKED.png'
const lockedUrl = 'data:image/png;base64,' + readFileSync(LOCKED).toString('base64')
const out = process.argv[2] ?? '/tmp/benji-sheet.jpg'
const js = buildSync({ stdin: { contents: `import * as THREE from 'three'
import { buildBenji } from './src/app/shimmer/open/shared/benji-look'
import { mergeKeeper } from './src/app/shimmer/open/shared/keeper-merge'
import { folkFigure } from './src/app/shimmer/open/shared/folk-figure'
import { folkLook } from './src/app/shimmer/open/shared/folk-model'
import { COUNTER, ATTENDANT_Z, BENJI_X, DAIS } from './src/app/shimmer/open/ather/lingston'
Object.assign(window, { THREE, buildBenji, mergeKeeper, folkFigure, folkLook, LING: { COUNTER, ATTENDANT_Z, BENJI_X, DAIS } })`, resolveDir: process.cwd(), loader: 'ts' },
  bundle: true, write: false, format: 'iife', define: { 'process.env.NODE_ENV': '"production"' }, loader: { '.json': 'json' } }).outputFiles[0].text
const OX = 330, W = 1280 + OX, H = 970
const br = await puppeteer.launch({ executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
try {
  const p = await br.newPage(); await p.setViewport({ width: W, height: H })
  p.on('pageerror', e => console.log('PAGEERROR', e.message)); p.on('console', m => { if (m.type() === 'error') console.log('CONSOLE', m.text()) })
  await p.setContent('<body style="margin:0;background:#efe6d2;font-family:system-ui"></body>'); await p.addScriptTag({ content: js }); await p.evaluate('window.__name = f => f')
  const info = await p.evaluate((W: number, H: number, OX: number, lockedUrl: string, COL: Record<string, string>, notes: string[]) => {
    const { THREE, buildBenji, mergeKeeper, folkFigure, folkLook, LING } = window as any
    const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setPixelRatio(1); r.setSize(W, H); r.setScissorTest(true); r.setClearColor('#efe6d2'); r.clear(); document.body.append(r.domElement)
    r.domElement.style.cssText = 'position:absolute;left:0;top:0'
    const light = (s: any) => { s.add(new THREE.HemisphereLight('#ffffff', '#6a5a48', 1.6)); const sun = new THREE.DirectionalLight('#fff4dd', 1.7); sun.position.set(2, 5, 4); s.add(sun) }
    const benji = () => { const k = buildBenji(); mergeKeeper(k); return k }
    const k0 = benji(); let draws = 0; k0.group.traverse((o: any) => { if (o.isMesh) draws++ })
    const label = (x: number, y: number, t: string, sub = '', size = 15, abs = false) => { const d = document.createElement('div'); d.style.cssText = `position:absolute;left:${abs ? x : x + OX}px;top:${y}px;font:700 ${size}px system-ui;color:#2a2018`; d.textContent = t; if (sub) { const u = document.createElement('div'); u.style.cssText = 'font:400 12px system-ui;color:#4a3a2a'; u.textContent = sub; d.append(u) } document.body.append(d) }
    const cell = (x: number, y: number, w: number, h: number, s: any, cam: any, bg = '#d9cdb3') => { s.background = new THREE.Color(bg); cam.aspect = w / h; cam.updateProjectionMatrix(); r.setViewport(x + OX, H - y - h, w, h); r.setScissor(x + OX, H - y - h, w, h); r.render(s, cam) }
    // ── row 1: the turnaround ──
    const hgt = k0.height, views: [string, number][] = [['Front', 0], ['3/4', -0.7], ['Side (his left, Strixen)', -Math.PI / 2], ['Back', Math.PI]]
    label(16, 10, 'BENJI, grown (M385 s2 + s4 arms): the keeper model matched to the LOCKED front', `left: the LOCKED art (Alex 12-03) · Strixen on his LEFT shoulder · keeper rig: buildKeeper + mergeKeeper, ${draws} meshes after merge · height ${hgt.toFixed(2)} m`, 18)
    views.forEach(([name, yaw], i) => {
      const s = new THREE.Scene(); light(s); const k = benji(); k.group.rotation.y = yaw; s.add(k.group)
      const gr = new THREE.Mesh(new THREE.CircleGeometry(0.6, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#c4b696' })); s.add(gr)
      const cam = new THREE.PerspectiveCamera(26, 1, 0.1, 50); cam.position.set(0, hgt * 0.55, 5.0); cam.lookAt(0, hgt * 0.5, 0)
      cell(i * 320 + 2, 56, 316, 470, s, cam); label(i * 320 + 12, 62, name)
    })
    // ── row 2: the ATC counter mock (stand-in at his spot, Benji beside it), the close-up, the colour strip ──
    const C = LING.COUNTER, s = new THREE.Scene(); light(s)
    s.add(new THREE.Mesh(new THREE.PlaneGeometry(20, 12).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#8a9a5a' })))
    const box = (w: number, h: number, d: number, c: string, x: number, y: number, z: number) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshLambertMaterial({ color: c })); m.position.set(x, y, z); s.add(m) }
    box(C.half * 2, C.h + 0.6, C.d, '#6b4a30', 0, C.h / 2 - 0.3, C.z); box(C.half * 2 + 0.3, 0.1, C.d + 0.3, '#8a6a46', 0, C.h + 0.05, C.z)
    box(C.half * 2, LING.DAIS.h, LING.DAIS.z0 - LING.DAIS.z1, '#9a8a70', 0, LING.DAIS.h / 2, (LING.DAIS.z0 + LING.DAIS.z1) / 2)
    // the stand-in: the folk builder under his id (lingston-hall.tsx today), drawn from its joints with the same ramp + ink
    const ramp = (() => { const t = new THREE.DataTexture(new Uint8Array([90, 170, 255]), 3, 1, THREE.RedFormat); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t })()
    const vt = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: ramp }), vi = new THREE.MeshBasicMaterial({ color: '#1c1712', side: THREE.BackSide }), vf = new THREE.MeshBasicMaterial({ vertexColors: true })
    const f = folkFigure(folkLook('benji')), sg = new THREE.Group()
    for (const j of Object.values(f.joints) as any[]) { const jg = new THREE.Group(); jg.position.set(...(j.at as [number, number, number])); jg.add(new THREE.Mesh(j.toon, vt), new THREE.Mesh(j.ink, vi)); sg.add(jg) }
    const hd = new THREE.Group(); hd.position.set(...(f.joints.head.at as [number, number, number])); hd.add(new THREE.Mesh(f.face, vf)); const ey = new THREE.Group(); ey.position.set(...(f.eyesAt as [number, number, number])); ey.add(new THREE.Mesh(f.eyes, vf)); hd.add(ey); sg.add(hd)
    sg.position.set(LING.BENJI_X, LING.DAIS.h, LING.ATTENDANT_Z); s.add(sg)
    const kb = benji(); kb.group.position.set(LING.BENJI_X + 1.5, LING.DAIS.h, LING.ATTENDANT_Z); s.add(kb.group)
    const cam = new THREE.PerspectiveCamera(36, 1, 0.1, 80); cam.position.set(1.3, 1.75, 2.6); cam.lookAt(1.25, 1.25, LING.ATTENDANT_Z)
    cell(2, 540, 636, 420, s, cam, '#b9d2e2'); label(12, 546, 'At the ATC counter (mock: the counter, dais + stand-in at their game sizes)', 'left: today\'s stand-in (folk body, his spot BENJI_X 0.55) · right: the model, 1.5 m along', 14)
    // the close-up: face + Strixen
    const s2 = new THREE.Scene(); light(s2); const kc = benji(); kc.group.rotation.y = 0.35; s2.add(kc.group)
    const c2 = new THREE.PerspectiveCamera(24, 1, 0.1, 50); c2.position.set(0.25, hgt * 0.86, 2.7); c2.lookAt(0.14, hgt * 0.8, 0)
    cell(642, 540, 316, 420, s2, c2); label(652, 546, 'Face + Strixen', 'never collared, perched by choice')
    // the colour strip + the brief's points
    const sw = document.createElement('div'); sw.style.cssText = `position:absolute;left:${964 + OX}px;top:540px;width:304px;font:12px system-ui;color:#2a2018`
    const keys = ['skin', 'hair', 'iris', 'scarf', 'shirt', 'vest', 'guard', 'trouser', 'glove', 'pouch', 'boot', 'belt', 'brass', 'owl', 'owlWing', 'owlEye']
    sw.innerHTML = '<div style="font:700 15px system-ui;margin-bottom:6px">Colour strip</div><div style="display:flex;flex-wrap:wrap;gap:4px">' + keys.map(k => `<div style="width:72px"><div style="height:22px;background:${COL[k]};border:1px solid #1c1712"></div>${k}</div>`).join('') + '</div>'
      + '<div style="font:700 15px system-ui;margin:10px 0 4px">Brief points carried</div>' + notes.map(n => `<div>· ${n}</div>`).join('')
    document.body.append(sw)
    // the LOCKED art, inset on the left (the reference the model was matched to)
    const im = document.createElement('img'); im.src = lockedUrl; im.style.cssText = 'position:absolute;left:4px;top:84px;width:322px;border:1px solid #1c1712;background:#fff'; document.body.append(im)
    label(6, 60, 'LOCKED (benji-1672-LOCKED.png)', '', 15, true)
    return { draws, height: hgt, strixen: !!k0.group.getObjectByName('strixen'), userData: k0.group.userData.benji }
  }, W, H, OX, lockedUrl, BENJI_COLOR as unknown as Record<string, string>, [...BENJI.notes])
  console.log(JSON.stringify(info))
  await p.waitForFunction(() => [...document.images].every(i => i.complete && i.naturalWidth > 0), { timeout: 10000 })
  await p.screenshot({ path: out as `${string}.jpg`, type: 'jpeg', quality: 90 })
  console.log('wrote', out)
} finally { await br.close() }
