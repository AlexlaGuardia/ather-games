// M548 s1 look sheet renderer (headless; bundled to an IIFE by render.mts). Not part of the game: builds every Eyes x Mouth
// combo with the LIVE builder (buildKeeper), male + female, close and at game distance.
import * as THREE from 'three'
import { buildKeeper } from '../../../src/app/shimmer/open/shared/keeper-figure'
import { DEFAULT_LOOK, OPT, type Look } from '../../../src/app/shimmer/open/shared/keeper-look'
const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setPixelRatio(1)
const light = (s: THREE.Scene) => { s.add(new THREE.AmbientLight(0xffffff, 0.6)); const d = new THREE.DirectionalLight(0xffffff, 0.9); d.position.set(2, 3, 4); s.add(d) }
function shot(id: string, w: number, h: number, setup: (s: THREE.Scene) => THREE.Camera) {
  r.setSize(w, h); const s = new THREE.Scene(); s.background = new THREE.Color(0xefe4cc); light(s); const c = setup(s); s.updateMatrixWorld(true)
  r.render(s, c); r.render(s, c)   // twice: the eye boost (onBeforeRender) settles on the first frame
  const cv = document.getElementById(id) as HTMLCanvasElement; cv.width = w; cv.height = h; cv.getContext('2d')!.drawImage(r.domElement, 0, 0)
}
const cam = (fov: number, a: number, p: [number, number, number], t: [number, number, number]) => { const c = new THREE.PerspectiveCamera(fov, a, 0.02, 80); c.position.set(...p); c.lookAt(...t); return c }
const MALE: Look = { ...DEFAULT_LOOK }, FEMALE: Look = { ...DEFAULT_LOOK, torso: 1, hairStyle: 5, hair: 0, skin: 2, scarf: 1, topColor: 3 }
const headY = (g: THREE.Object3D) => { g.updateMatrixWorld(true); return g.getObjectByName('head')!.getWorldPosition(new THREE.Vector3()).y }
const ground = (s: THREE.Scene) => { s.background = new THREE.Color(0x9fc7e0); const gr = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshLambertMaterial({ color: 0x7da35a })); gr.rotation.x = -Math.PI / 2; s.add(gr) }
for (let e = 0; e < OPT.eyes.length; e++) {
  for (let m = 0; m < OPT.mouth.length; m++) for (const [sx, lk] of [['m', MALE], ['f', FEMALE]] as const)
    shot(`c-${e}-${m}-${sx}`, 150, 150, s => { const g = buildKeeper({ ...lk, eyes: e, mouth: m }).group; s.add(g); const hy = headY(g); return cam(18, 1, [0, hy - 0.02, 1.25], [0, hy - 0.03, 0]) })
  // game distance: the ten keepers of this eye row (each mouth, male then female) in a line, camera 5 m back like the follow cam
  shot(`g-${e}`, 1280, 300, s => {
    ground(s)
    for (let m = 0; m < OPT.mouth.length; m++) ([MALE, FEMALE] as const).forEach((lk, j) => { const g = buildKeeper({ ...lk, eyes: e, mouth: m }).group; g.position.x = (m * 2 + j - 4.5) * 0.62; s.add(g) })
    return cam(40, 1280 / 300, [0, 1.6, 5], [0, 1.15, 0])
  })
}
;(window as any).__done = true
