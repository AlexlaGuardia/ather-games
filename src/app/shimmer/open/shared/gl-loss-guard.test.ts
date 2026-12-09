// Run: npx tsx src/app/shimmer/open/shared/gl-loss-guard.test.ts
// BETA M492: the context-loss guard's state walk (card only when a loss outlives the grace with no restore) and its wiring
// into the Ather page's <Canvas> (a textual reader: the page is a ~300 KB WebGL component with no headless frame loop).
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { lossStep, restoreDrew, type LossState, LOSS_GRACE_MS, RESTORE_CHECK_MS, LOSS_CARD_TITLE, LOSS_CARD_BODY } from './gl-loss-guard'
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
// BETA M508: a restore that never draws must bring the card back (Alex 12-08: card, then a stuck white canvas)
ok(walk('lost', 'restored').verifying === true, 'a restore is checked, not trusted')
ok(walk('lost', 'restored', 'dead').card, 'a restore that draws nothing shows the card')
ok(walk('lost', 'grace', 'restored', 'dead').card, 'a late restore that draws nothing shows the card again')
ok(!walk('lost', 'restored', 'drawn').card && !walk('lost', 'restored', 'drawn', 'dead').card, 'a restore that draws: no card, and a stale dead check after it shows nothing')
ok(!walk('dead').card && !walk('lost', 'restored', 'lost', 'dead').card, 'a dead check with no restore pending shows nothing (a new loss waits its grace)')
ok(restoreDrew(10, 12, 40, false) && !restoreDrew(10, 10, 40, false) && !restoreDrew(10, 12, 0, false) && !restoreDrew(10, 12, 40, true), 'drew = frames moved, calls > 0, context alive')
ok(RESTORE_CHECK_MS >= 1000 && RESTORE_CHECK_MS <= 10000, 'restore check between 1 s and 10 s')

const guard = readFileSync(join(process.cwd(), 'src/app/shimmer/open/shared/gl-loss-guard.tsx'), 'utf8')
ok(/function freePointer\(\)[^\n]*exitPointerLock/.test(guard) && /const lost = [\s\S]{0,300}freePointer\(\)/.test(guard), 'a loss frees the pointer lock (else the card cannot be clicked)')
ok(/style\.cssText = 'position:fixed;inset:0/.test(guard), 'the card is a full-screen backdrop')
ok(/const lost = \(ev: Event\) => \{\s*ev\.preventDefault\(\)/.test(guard), 'the lost handler preventDefaults first (else no restore can come)')
ok(guard.includes("addEventListener('webglcontextlost', lost") && guard.includes("addEventListener('webglcontextrestored', restored"), 'both events are listened')
ok(guard.includes("removeEventListener('webglcontextlost', lost") && guard.includes("removeEventListener('webglcontextrestored', restored"), 'both listeners come off on unmount')
const page = readFileSync(join(process.cwd(), 'src/app/shimmer/open/ather/page.tsx'), 'utf8')
const cv = page.indexOf('<Canvas'), end = page.indexOf('</Canvas>', cv), g = page.indexOf('<GlLossGuard />', cv)
ok(cv > 0 && (page.match(/<GlLossGuard \/>/g) || []).length === 1 && g > cv && g < end, 'the Ather page mounts the guard once, inside its <Canvas>')

// lark 12-06c (signed by Alex 12-09, all MAIN): the two card strings are the canon MAIN column word for word
{
  const canon = readFileSync('/root/athernyx/CANON/game/shimmer-lines-batch-2026-12-06c.md', 'utf8')
  const main = (key: string) => (canon.split('\n').find(l => l.startsWith(`| \`${key}\``))?.split('|').map(c => c.trim())[4] ?? '<missing>').replace(/ \(keep\)$/, '').replace(/`/g, '')
  ok(main('LOSS_CARD_TITLE') === LOSS_CARD_TITLE && LOSS_CARD_TITLE === 'Graphics reset', `★ card title = canon 12-06c MAIN (got "${main('LOSS_CARD_TITLE')}" / "${LOSS_CARD_TITLE}")`)
  ok(main('LOSS_CARD_BODY') === LOSS_CARD_BODY && LOSS_CARD_BODY === 'Click to reload', `★ card body = canon 12-06c MAIN (got "${main('LOSS_CARD_BODY')}" / "${LOSS_CARD_BODY}")`)
}

console.log(`gl-loss-guard: ${pass} pass, ${fails.length} fail`)
for (const f of fails) console.log('  FAIL', f)
process.exit(fails.length ? 1 : 0)
