// BETA M512 s2: the two border pitches (?shine=a1 / a2). Run: npx tsx src/app/magii/lib/shine-frames.test.ts
import { parseShine, shineBase } from './shine'
import { frameSvg, frameSvgBody, frameUrls, FRAME_CSS, PITCHES, motif } from './shine-frames'
import { ELEMENTS, type Element } from './data'
let pass = 0, fail = 0
const ok = (c: boolean, m: string) => { if (c) pass++; else { fail++; console.error('FAIL', m) } }
const ELS = Object.keys(ELEMENTS) as Element[]
const count = (s: string) => (s.match(/<(path|circle|rect|polyline)\b/g) ?? []).length

ok(parseShine('?shine=a1') === 'a1' && parseShine('?shine=A2') === 'a2', 'a1 / a2 parse')
ok(parseShine('?shine=a') === 'a' && parseShine('?shine=b') === 'b' && parseShine('') === null && parseShine('?shine=a3') === null, 'a / b / default unchanged')
ok(JSON.stringify(shineBase('a1')) === '{"where":"a","pitch":1}' && JSON.stringify(shineBase('a2')) === '{"where":"a","pitch":2}', 'a1/a2 = variant A + a pitch')
ok(shineBase('a').pitch === null && shineBase('b').where === 'b' && shineBase('b').pitch === null, 'a / b carry no pitch')

for (const p of [1, 2] as const) {
  for (const el of ELS) {
    const sh = frameSvgBody(p, 'shimmer', el), gl = frameSvgBody(p, 'gleam', el)
    ok(count(gl) > count(sh) * 1.5, `pitch ${p} ${el}: gleam is the fuller pattern (${count(gl)} vs ${count(sh)} marks)`)
    ok(!/NaN|undefined|Infinity/.test(gl + sh), `pitch ${p} ${el}: no bad numbers`)
  }
  // gleam's frame differs per element (the element motif is in the border); shimmer is the simple, element-free pattern
  ok(new Set(ELS.map(el => frameSvgBody(p, 'gleam', el))).size === ELS.length, `pitch ${p}: each element's gleam frame differs`)
  ok(new Set(ELS.map(el => frameSvgBody(p, 'shimmer', el))).size === 1, `pitch ${p}: shimmer frame is the same simple pattern for every element (its tint carries the element)`)
  ok(PITCHES[p].name.startsWith(`Pitch ${p}: `), `pitch ${p} named plainly`)
}
ok(frameSvgBody(1, 'gleam', 'Mana') !== frameSvgBody(2, 'gleam', 'Mana'), 'the two pitches are different borders')
ok(new Set(ELS.map(motif)).size === ELS.length, 'one distinct motif per element')
const svg = frameSvg(1, 'gleam', 'Storm', '#000')
ok(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"') && svg.includes('preserveAspectRatio="none"'), 'a standalone svg that stretches to its box')
const u = frameUrls(2, 'gleam', 'Water')
ok(u.lit.startsWith('url("data:image/svg+xml,') && u.groove !== u.lit && frameUrls(2, 'gleam', 'Water') === u, 'data-URLs, groove != lit, cached')
ok(FRAME_CSS.includes('ms-glint') && FRAME_CSS.includes('var(--per') && FRAME_CSS.includes('var(--mf-lit)'), 'the sweep that catches the ornament is the card\'s own glint, through the lit mask')
ok(FRAME_CSS.includes('prefers-reduced-motion'), 'reduced motion stops the ornament sweep')

console.log(`shine-frames.test: ${pass} pass, ${fail} fail`)
if (fail) process.exit(1)
