// BETA M512: the Filigree border (Pitch 1, the default since s3). Run: npx tsx src/app/magii/lib/shine-frames.test.ts
import { frameSvg, filigreeSvgBody, frameUrls, FRAME_CSS, motif } from './shine-frames'
import { ELEMENTS, type Element } from './data'
let pass = 0, fail = 0
const ok = (c: boolean, m: string) => { if (c) pass++; else { fail++; console.error('FAIL', m) } }
const ELS = Object.keys(ELEMENTS) as Element[]
const count = (s: string) => (s.match(/<(path|circle|rect|polyline)\b/g) ?? []).length

for (const el of ELS) {
  const sh = filigreeSvgBody('shimmer', el), gl = filigreeSvgBody('gleam', el)
  ok(count(gl) > count(sh) * 1.5, `${el}: gleam is the fuller pattern (${count(gl)} vs ${count(sh)} marks)`)
  ok(!/NaN|undefined|Infinity/.test(gl + sh), `${el}: no bad numbers`)
}
// gleam's frame differs per element (the element medallion is in the border); shimmer is the simple, element-free pattern
ok(new Set(ELS.map(el => filigreeSvgBody('gleam', el))).size === ELS.length, 'each element\'s gleam frame differs')
ok(new Set(ELS.map(el => filigreeSvgBody('shimmer', el))).size === 1, 'shimmer frame is the same simple pattern for every element (its tint carries the element)')
ok(new Set(ELS.map(motif)).size === ELS.length, 'one distinct motif per element')
const svg = frameSvg('gleam', 'Storm', '#000')
ok(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"') && svg.includes('preserveAspectRatio="none"'), 'a standalone svg that stretches to its box')
const u = frameUrls('gleam', 'Water')
ok(u.lit.startsWith('url("data:image/svg+xml,') && u.groove !== u.lit && frameUrls('gleam', 'Water') === u, 'data-URLs, groove != lit, cached')
ok(frameUrls('shimmer', 'Water') !== u, 'cache keyed by tier')
ok(FRAME_CSS.includes('ms-glint') && FRAME_CSS.includes('var(--per') && FRAME_CSS.includes('var(--mf-lit)'), 'the sweep that catches the ornament is the card\'s own glint, through the lit mask')
ok(!FRAME_CSS.includes('data-pitch'), 'no pitch selectors left (one border)')
ok(FRAME_CSS.includes('prefers-reduced-motion'), 'reduced motion stops the ornament sweep')

console.log(`shine-frames.test: ${pass} pass, ${fail} fail`)
if (fail) process.exit(1)
