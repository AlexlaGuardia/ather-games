// BETA M513 s3: the modelled mitts' per-gun grip, shot on the gun bench (owner, 1280x800, ?hands=model, hip preview). Fails if the
// bench never draws a gun, the mitts are not the model hands, or a page error lands. Every gun's shot to --out (open them).
//   OWNER_KEY=... npx tsx scripts/m513-grip-shots.mts [--url https://ather.games] [--out docs/looks/m513-s3-2026-12-09] [--guns repeater,spitter,...] [--preview hip|aim]
import puppeteer from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', 'docs/looks/m513-s3-2026-12-09'), preview = flag('--preview', 'hip')
const GUNS = flag('--guns', 'repeater,spitter,backbone,roar,charred-rifle,lance').split(',')
const extra = flag('--q', '')
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
let bad = 0; const errs: string[] = []
const say = (ok: boolean, m: string) => { if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', m) }
try {
  const p = await br.newPage(); await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  const KEY = process.env.OWNER_KEY; if (!KEY) throw new Error('OWNER_KEY not set')
  await p.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'load', timeout: 120000 })
  for (const g of GUNS) {
    await p.goto(`${url}/shimmer/dev/guns?gun=${g}&preview=${preview}&hands=model${extra}`, { waitUntil: 'load', timeout: 240000 })
    await p.waitForFunction(() => !!(window as any).__fpGun?.key() && !!(window as any).__gunBench, { timeout: 240000 })
    await sleep(2500)
    const r = await p.evaluate(() => ({ id: (window as any).__gunBench.id as string, hands: ((window as any).__handsModel?.hands() ?? []) as { where: string; pose: string; shown: boolean }[],
      vm: (window as any).__gunBench.vm as Record<string, number>, knobs: [...document.querySelectorAll('[data-knob]')].map(e => e.getAttribute('data-knob')!), mitts: (window as any).__fpGun.mitts?.() as { model: boolean; R: number[]; L: number[]; grip: number[]; fore: number[] } | null }))
    console.log('     mitts', JSON.stringify(r.mitts))
    const grip = r.hands.filter(h => h.where === 'fp' && (h.pose === 'grip' || h.pose === 'cradle') && h.shown)   // s7: the Backbone's support mitt cradles
    say(r.id === g && grip.length === 2, `${g}: on the bench, ${grip.length} model grip mitts shown (MH ${r.vm.MH}, MR ${[r.vm.MR_DX, r.vm.MR_DY, r.vm.MR_DZ, r.vm.MR_PITCH, r.vm.MR_YAW, r.vm.MR_ROLL].join('/')})`)
    say(['MH', 'MR_DX', 'ML_ROLL'].every(k => r.knobs.includes(k)), `${g}: the bench shows the model mitt dials`)
    // the support mitt is ON SCREEN and on the handguard (its group within 0.25 NDC of the foregrip point); the trigger mitt on its grip
    const on = (v?: number[]) => !!v && Math.abs(v[0]) < 0.95 && Math.abs(v[1]) < 0.95, d = (a?: number[], b?: number[]) => (a && b ? Math.hypot(a[0] - b[0], a[1] - b[1]) : 9)
    const mm = r.mitts
    // M513 s10: a CRADLE support mitt (Backbone s7, Spitter + Repeater s10) sits forward of the foregrip anchor ON PURPOSE (the Repeater's
    //   anchor is its magazine well), so its screen distance to that point no longer says 'on the handguard': the gun-frame probe does
    //   (__fpGun.cradle: the gun overhead a share of its leather, all of it in frame). The side grip keeps the 0.25 NDC distance.
    const cr = mm?.lPose === 'cradle' ? await p.evaluate(() => (window as any).__fpGun.cradle?.() ?? null) as { under: number; onScreen: number; fwd: number } | null : null
    say(!!mm?.model && on(mm.L) && (cr ? cr.under >= 0.3 && cr.onScreen >= 0.9 && cr.fwd > 0 : d(mm.L, mm.fore) < 0.25), `${g}: the support mitt on screen, on the handguard (L ${mm?.L}, fore ${mm?.fore}${cr ? `, cradle under ${cr.under} onScreen ${cr.onScreen} fwd ${cr.fwd}` : ''})`)
    // M513 s10 (stale since s5, red in s7's run): s5 (review: a knuckle peeked over the bottom edge) dropped the Spitter's trigger fist
    //   down + back (MR_DY -0.07, MR_DZ 0.03) OUT of view at the hip, so its group is 0.5 NDC under the grip point, below the frame.
    //   That is the fix, not a miss: for a fist below the frame, it must sit straight under its grip (x within 0.3), off screen.
    const below = !!mm && mm.R[1] < -1 && Math.abs(mm.R[0] - mm.grip[0]) < 0.3
    say(!!mm && (d(mm.R, mm.grip) < 0.3 || (g === 'spitter' && below)), `${g}: the trigger mitt on the grip (R ${mm?.R}, grip ${mm?.grip}${on(mm?.R) ? ', on screen' : ', below the frame at the hip'})`)
    await p.screenshot({ path: `${out}/bench-${preview}-${g}.jpg`, type: 'jpeg', quality: 85 })
  }
} catch (e) { say(false, 'run: ' + String(e).slice(0, 300)) }
say(errs.length === 0, `page errors: ${errs.length} ${errs.slice(0, 3).join(' | ')}`)
await br.close()
console.log(bad ? `FAIL ${bad}` : 'ALL PASS'); process.exit(bad ? 1 : 0)
