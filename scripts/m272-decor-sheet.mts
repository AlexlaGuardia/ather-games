// BETA M272: a decor tree's look sheet: the locked art beside the code-built model from three sides, a 1.8 m figure for scale, and its
//   triangle count. No server, no game: the shape alone (swiftshader).
//   npx tsx scripts/m272-decor-sheet.mts <id> <out.jpg> [locked.png]
import puppeteer from 'puppeteer-core'
import { buildSync } from 'esbuild'
import { readFileSync } from 'fs'
const [id, out = `/tmp/${process.argv[2]}-sheet.jpg`, art = `/root/athernyx/assets/decor-trees/locked/${process.argv[2]}.png`] = process.argv.slice(2)
const js = buildSync({ stdin: { contents: `import * as THREE from 'three'; import { decorTreeGeometry } from './src/app/shimmer/open/ather/decor-trees'; import { fillerMaterial } from './src/app/shimmer/open/ather/scenery-filler'; Object.assign(window, { THREE, decorTreeGeometry, fillerMaterial })`, resolveDir: process.cwd(), loader: 'ts' }, bundle: true, write: false, format: 'iife' }).outputFiles[0].text
let img = ''; try { img = 'data:image/png;base64,' + readFileSync(art).toString('base64') } catch { console.log(`(no art at ${art})`) }
const br = await puppeteer.launch({ executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
try {
  const p = await br.newPage(); await p.setViewport({ width: 2000, height: 520 }); await p.setContent('<body style="margin:0;background:#20262b"></body>'); await p.addScriptTag({ content: js }); await p.evaluate('window.__name = f => f')
  await p.evaluate((id: string, img: string) => {
    const { THREE, decorTreeGeometry, fillerMaterial } = window as any, W = 500, H = 520, r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setSize(2000, 520); r.setScissorTest(true); r.domElement.style.cssText = 'position:absolute;left:0;top:0'; document.body.append(r.domElement)
    const g = decorTreeGeometry(id); g.computeBoundingBox(); const b = g.boundingBox, h = b.max.y, wd = Math.max(b.max.x - b.min.x, b.max.z - b.min.z)
    if (img) { const i = document.createElement('img'); i.src = img; i.style.cssText = `position:absolute;left:0;top:10px;width:${W}px;height:${W}px;object-fit:contain`; document.body.append(i) }
    ;[0, 1.6, 3.4].forEach((yaw, n) => {
      const x = (n + 1) * W, s = new THREE.Scene(); s.background = new THREE.Color('#9fc4dd'); s.add(new THREE.HemisphereLight('#ffffff', '#5a6b4a', 1.5)); const sun = new THREE.DirectionalLight('#fff4dd', 1.9); sun.position.set(3, 6, 4); s.add(sun)
      s.add(new THREE.Mesh(new THREE.CircleGeometry(40, 32).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#d9c89a' })))
      const m = new THREE.Mesh(g, fillerMaterial()); m.rotation.y = yaw; s.add(m)
      const fig = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 1.36, 4, 12), new THREE.MeshLambertMaterial({ color: '#4f6f9c' })); fig.position.set(-wd / 2 - 0.6, 0.9, 0.4); s.add(fig)
      const dist = Math.max(h, wd) * 1.75 + 2, cam = new THREE.PerspectiveCamera(40, W / H, 0.1, 200); cam.position.set(-0.3, h * 0.5 + dist * 0.18, dist); cam.lookAt(-0.3, h * 0.47, 0)
      r.setViewport(x, 0, W, H); r.setScissor(x, 0, W - 2, H); r.render(s, cam)
    })
    const t = document.createElement('div'); t.style.cssText = `position:absolute;left:${W + 10}px;top:8px;font:700 16px system-ui;color:#152028`; t.textContent = `${id}: ${g.getAttribute('position').count / 3} tris, ${wd.toFixed(2)} x ${h.toFixed(2)} m (figure 1.8 m)`; document.body.append(t)
  }, id, img)
  await p.screenshot({ path: out as `${string}.jpg`, type: 'jpeg', quality: 88 })
} finally { await br.close() }
