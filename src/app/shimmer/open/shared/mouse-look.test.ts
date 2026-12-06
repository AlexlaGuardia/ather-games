// mouse-look.ts + the M459 s1 settings (BETA M459 s1 advanced mouse). Run: npx tsx src/app/shimmer/open/shared/mouse-look.test.ts
// Proves: with every new lever at its default the turn per pixel is TODAY's (the pre-M459 inline formula, kept here as the
// oracle), at the hip and in the sights; H / V / ADS / the 2-decimal sens each scale it; settings hold 2 decimals; the lock
// asks for unadjustedMovement and falls back to a plain lock when the browser refuses it.
import { readFileSync } from 'fs'
;(globalThis as unknown as { window: object }).window = {}   // settings.ts reads its store only in a browser
let pass = 0
const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }

async function main() {
  const { mouseLook, lockPointer, lockLog } = await import('./mouse-look')
  const { SETTINGS_DEFAULTS, setSettings, getSettings, MOUSE_SENS_RANGE, fromStored } = await import('./settings')
  const { adsLookScale, OPTICS } = await import('./optics')

  const SENS = 0.0022   // walker.tsx / continent page.tsx
  // TODAY (before M459): k = SENS * mouseSens * zoom; yaw -= dx*k; pitch -= dy*k*(invert ? -1 : 1)
  const today = (dx: number, dy: number, zoom: number, sens: number, inv: boolean): [number, number] => {
    const k = SENS * sens * zoom
    return [dx * k, dy * k * (inv ? -1 : 1)]
  }
  const D = SETTINGS_DEFAULTS
  ok(D.mouseSensX === 1 && D.mouseSensY === 1 && D.adsMouseSens === 1 && D.mouseSens === 1, 'the new levers default to 1')
  ok(D.rawMouse === false, 'raw input defaults OFF (M459 s4, Alex 12-06: opt-in)')

  const zooms: [string, number][] = [['hip', 1], ['range sights (gun-range adsFov 45 of 75)', 45 / 75]]
  for (const id of Object.keys(OPTICS) as (keyof typeof OPTICS)[]) for (const t of [0.3, 1]) zooms.push([`${id} t${t}`, adsLookScale(75, OPTICS[id], t)])
  ok(zooms.some(([, z]) => z < 0.9), 'the fixture has a real zoom in it')
  for (const [name, z] of zooms) for (const sens of [1, 0.37, 2.4]) for (const inv of [false, true]) for (const [dx, dy] of [[1, 1], [-13, 7], [240, -31]]) {
    const a = mouseLook(dx, dy, SENS, z, { ...D, mouseSens: sens, invertY: inv }), b = today(dx, dy, z, sens, inv)
    ok(a[0] === b[0] && a[1] === b[1], `defaults = today bit for bit (${name}, sens ${sens}, inv ${inv}, ${dx},${dy}): ${a} vs ${b}`)
  }

  // each lever scales the right axis, and only there
  const z = adsLookScale(75, OPTICS.scope3, 1)
  const base = mouseLook(10, 10, SENS, 1, D), ads = mouseLook(10, 10, SENS, z, D)
  const near = (a: number, b: number) => Math.abs(a - b) < 1e-12
  const hx = mouseLook(10, 10, SENS, 1, { ...D, mouseSensX: 1.5 })
  ok(near(hx[0], base[0] * 1.5) && hx[1] === base[1], 'H scales yaw only')
  const hy = mouseLook(10, 10, SENS, 1, { ...D, mouseSensY: 0.5 })
  ok(near(hy[1], base[1] * 0.5) && hy[0] === base[0], 'V scales pitch only')
  const am = mouseLook(10, 10, SENS, 1, { ...D, adsMouseSens: 2 })
  ok(am[0] === base[0] && am[1] === base[1], 'the ADS multiplier leaves the hip alone')
  const aa = mouseLook(10, 10, SENS, z, { ...D, adsMouseSens: 2 })
  ok(near(aa[0], ads[0] * 2) && near(aa[1], ads[1] * 2), 'the ADS multiplier scales the sights')
  ok(near(ads[0], base[0] * z), 'ADS default = the zoom-matched 1/zoom slow-down')
  const s2 = mouseLook(10, 10, SENS, 1, { ...D, mouseSens: 1.37 })
  ok(near(s2[0], base[0] * 1.37), 'a 2-decimal sens (1.37) scales the turn')
  const inv = mouseLook(10, 10, SENS, 1, { ...D, invertY: true, mouseSensY: 2 })
  ok(near(inv[1], -base[1] * 2), 'invert still flips with the V split')

  // the store: 2 decimals, clamps, junk falls back
  setSettings({ mouseSens: 0.837, mouseSensX: 1.234, mouseSensY: 0.555, adsMouseSens: 1.005 })
  const s = getSettings()
  ok(s.mouseSens === 0.84 && s.mouseSensX === 1.23 && s.mouseSensY === 0.56, `held to 2 decimals: ${s.mouseSens} ${s.mouseSensX} ${s.mouseSensY}`)
  ok(Math.round(s.adsMouseSens * 100) === s.adsMouseSens * 100, 'ADS held to 2 decimals')
  setSettings({ mouseSens: 99, mouseSensX: -3, adsMouseSens: NaN })
  ok(getSettings().mouseSens === MOUSE_SENS_RANGE[1] && getSettings().mouseSensX === 0.25 && getSettings().adsMouseSens === 1, 'clamped; NaN = 1')
  setSettings({ rawMouse: false }); ok(getSettings().rawMouse === false, 'raw can be turned off')
  setSettings({ rawMouse: true }); ok(getSettings().rawMouse === true, 'raw can be turned on')
  setSettings({ rawMouse: undefined as unknown as boolean }); ok(getSettings().rawMouse === false, 'a save without the key = raw off')
  // M459 s4 migration: a pre-flip save (no mig) said rawMouse true only as the old default -> OFF once; a post-flip ON stays
  ok(fromStored({ v: 1, rawMouse: true, mouseSens: 1.5 })?.rawMouse === false, 'a pre-flip save with raw true reads raw OFF (reset once)')
  ok(fromStored({ v: 1, rawMouse: true, mouseSens: 1.5 })?.mouseSens === 1.5, 'the reset touches only raw (the rest of the save stays)')
  ok(fromStored({ v: 1, rawMouse: true, mig: 1 })?.rawMouse === true, 'a post-flip ON is kept across a reload')
  ok(fromStored({ v: 1, rawMouse: false, mig: 1 })?.rawMouse === false, 'a post-flip OFF is kept')
  ok(fromStored({ v: 1 })?.rawMouse === false && fromStored({ v: 1 })?.mig === 1, 'a save with neither = raw off, stamped mig 1')
  ok(fromStored({ v: 2, rawMouse: true, mig: 1 }) === null && fromStored(null) === null, 'not ours = null')
  setSettings({ rawMouse: true }); ok(getSettings().mig === 1 && fromStored(JSON.parse(JSON.stringify(getSettings())))?.rawMouse === true, 'a chosen ON round-trips the store (written with mig 1)')

  // the lock: raw asks with unadjustedMovement; NotSupportedError falls back to a plain lock; other refusals do not retry
  ;(globalThis as unknown as { document: object }).document = { pointerLockElement: null }
  const tick = () => new Promise(r => setTimeout(r, 0))
  const fake = (refuse: string | null) => {
    const calls: unknown[][] = []
    const el = { requestPointerLock: (...a: unknown[]) => { calls.push(a); const o = a[0] as { unadjustedMovement?: boolean } | undefined; return o?.unadjustedMovement && refuse ? Promise.reject(Object.assign(new Error(refuse), { name: refuse })) : Promise.resolve() } }
    return { el: el as unknown as HTMLElement, calls }
  }
  let f = fake(null); lockPointer(f.el, true); await tick()
  ok(f.calls.length === 1 && (f.calls[0][0] as { unadjustedMovement?: boolean })?.unadjustedMovement === true && !lockLog.fellBack, 'raw: one request carrying unadjustedMovement')
  f = fake('NotSupportedError'); lockPointer(f.el, true); await tick()
  ok(f.calls.length === 2 && f.calls[1].length === 0 && lockLog.fellBack, 'refused option -> a plain request at once')
  f = fake('NotAllowedError'); lockPointer(f.el, true); await tick()
  ok(f.calls.length === 1 && !lockLog.fellBack, 'no gesture -> no retry (click to resume)')
  f = fake(null); lockPointer(f.el, false); await tick()
  ok(f.calls.length === 1 && f.calls[0].length === 0, 'raw off -> plain request')

  // wiring: both pages turn the mouse through mouseLook, and lock through lockPointer
  const src = (p: string) => readFileSync(new URL(p, import.meta.url), 'utf8')
  ok(/mouseLook\(e\.movementX, e\.movementY, SENS, sightLook\(\)/.test(src('../ather/walker.tsx')), 'walker turns through mouseLook')
  ok(/mouseLook\(e\.movementX, e\.movementY, SENS, rangeLookScale\(st\.fov\)/.test(src('../continent/page.tsx')), 'continent turns through mouseLook')
  ok(/lockPointer\(e\.target/.test(src('../ather/page.tsx')) && /lockPointer\(gl\.domElement\)/.test(src('../continent/page.tsx')) && /lockPointer\(el\)/.test(src('./menu-lock.ts')), 'every open-world lock goes through lockPointer')

  console.log(`mouse-look: ${pass} passed, ${fails.length} failed`)
  if (fails.length) { for (const m of fails.slice(0, 20)) console.log('  FAIL', m); process.exit(1) }
}
main().catch(e => { console.error(e); process.exit(1) })
