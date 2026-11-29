// sky-wisps.ts (BETA M288). Run: npx tsx src/app/shimmer/open/shared/sky-wisps.test.ts
import { readFileSync } from 'fs'
import { WISP, wispBand, parseWisps } from './sky-wisps'
let pass = 0
const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }

// ── canon: the form is ruled, and only this form (read from the canon file, word for word) ──
const canon = readFileSync('/root/athernyx/CANON/world/ather.md', 'utf8').replace(/\s+/g, ' ')
ok(canon.includes('thin low cloud wisps kept near the horizon walls, never overhead'), 'canon ather.md no longer rules the low horizon wisps')
ok(canon.includes('the open sky stays empty'), 'canon ather.md: "the open sky stays empty" missing')

// ── never overhead: exactly 0 from WISP.top up, and top is well below the zenith ──
const deg = (up: number) => (Math.asin(up) * 180) / Math.PI
ok(deg(WISP.top) <= 20, `wisps reach ${deg(WISP.top).toFixed(1)} deg: not "low near the horizon"`)
for (let up = WISP.top; up <= 1.0001; up += 0.01) ok(wispBand(up) === 0, `wisp band ${wispBand(up)} at up=${up.toFixed(2)} (overhead must be empty)`)
ok(wispBand(1) === 0 && wispBand(0.5) === 0, 'zenith / mid-sky not empty')
// below the horizon walls: nothing (the ring and fog own it)
for (const up of [-1, -0.2, 0, WISP.bottom]) ok(wispBand(up) === 0, `wisp band ${wispBand(up)} at up=${up} (below the band)`)
// and they ARE there in the band
ok(wispBand((WISP.bottom + WISP.rise + WISP.peak) / 2) > 0.99, 'band not at full strength between rise and peak')
ok(WISP.bottom + WISP.rise <= WISP.peak && WISP.peak < WISP.top, 'band order broken')
ok(WISP.alpha > 0 && WISP.alpha < 0.8, 'wisps must stay thin (alpha < 0.8)')
ok(WISP.driftS >= 600, 'drift faster than a slow even turn')

// ── the knob ──
ok(parseWisps(null) === 1 && parseWisps('') === 1, 'default density 1')
ok(parseWisps('off') === 0 && parseWisps('0') === 0 && parseWisps('none') === 0, 'off')
ok(parseWisps('5') === 2 && parseWisps('-1') === 0 && parseWisps('0.5') === 0.5 && parseWisps('x') === 1, 'clamp/parse')

// ── the dome builds its mask from WISP (no hand-kept GLSL copy) and skips it at uCloud 0 ──
const src = readFileSync(new URL('./day-night.tsx', import.meta.url), 'utf8')
for (const k of ['bottom', 'rise', 'peak', 'top', 'alpha']) ok(src.includes('${WISP.' + k), `SKY_FRAG does not read WISP.${k}`)
ok(/if \(uCloud > 0\.0\)\s*\{\s*float w = wisps\(d, up\)/.test(src), 'wisps not gated by uCloud > 0')
ok(src.includes('uCloud: { value: wispDensity() }'), 'uCloud not seeded from the ?wisps= knob')

if (fails.length) { console.error(`✗ ${fails.length} fail(s):\n  ` + fails.slice(0, 12).join('\n  ')); process.exit(1) }
console.log(`✓ sky-wisps: ${pass} pass`)
