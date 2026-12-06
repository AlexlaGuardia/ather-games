// Run: npx tsx src/app/shimmer/open/shared/gl-loss-guard.test.ts
// BETA M492: the context-loss guard's state walk (card only when a loss outlives the grace with no restore) and its wiring
// into the Ather page's <Canvas> (a textual reader: the page is a ~300 KB WebGL component with no headless frame loop).
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { lossStep, type LossState, LOSS_GRACE_MS } from './gl-loss-guard'
let pass = 0
const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }

const s0: LossState = { lost: false, card: false, losses: 0 }
const walk = (...es: Parameters<typeof lossStep>[1][]) => es.reduce(lossStep, s0)
ok(!walk('grace').card, 'a stray grace with no loss shows nothing')
ok(walk('lost').lost && !walk('lost').card, 'a loss alone does not show the card yet (the browser may restore)')
ok(walk('lost', 'grace').card, 'a loss that outlives the grace shows the card')
ok(!walk('lost', 'restored').lost && !walk('lost', 'restored', 'grace').card, 'a restore inside the grace: scene back, no card')
ok(!walk('lost', 'grace', 'restored').card, 'a late restore takes the card away')
ok(walk('lost', 'restored', 'lost').losses === 2 && !walk('lost', 'restored', 'lost').card, 'a second loss counts and waits again')
ok(LOSS_GRACE_MS >= 1000 && LOSS_GRACE_MS <= 10000, 'grace is between 1 s and 10 s')

const guard = readFileSync(join(process.cwd(), 'src/app/shimmer/open/shared/gl-loss-guard.tsx'), 'utf8')
ok(/const lost = \(ev: Event\) => \{\s*ev\.preventDefault\(\)/.test(guard), 'the lost handler preventDefaults first (else no restore can come)')
ok(guard.includes("addEventListener('webglcontextlost', lost") && guard.includes("addEventListener('webglcontextrestored', restored"), 'both events are listened')
ok(guard.includes("removeEventListener('webglcontextlost', lost") && guard.includes("removeEventListener('webglcontextrestored', restored"), 'both listeners come off on unmount')
const page = readFileSync(join(process.cwd(), 'src/app/shimmer/open/ather/page.tsx'), 'utf8')
const cv = page.indexOf('<Canvas'), end = page.indexOf('</Canvas>', cv), g = page.indexOf('<GlLossGuard />', cv)
ok(cv > 0 && (page.match(/<GlLossGuard \/>/g) || []).length === 1 && g > cv && g < end, 'the Ather page mounts the guard once, inside its <Canvas>')

console.log(`gl-loss-guard: ${pass} pass, ${fails.length} fail`)
for (const f of fails) console.log('  FAIL', f)
process.exit(fails.length ? 1 : 0)
