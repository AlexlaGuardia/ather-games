// BETA M538 — run: npx tsx src/app/shimmer/hud/phase-icon.test.tsx
// The clock's phase marks are SVG, never a font glyph (a glyph the font lacks drew as "▯ 18:20 · dusk").
import { renderToStaticMarkup } from 'react-dom/server'
import { readFileSync } from 'node:fs'
import { PhaseIcon } from './phase-icon'

let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails++ }
const PHASES = ['dawn', 'day', 'dusk', 'night'] as const
const html = PHASES.map(p => renderToStaticMarkup(<PhaseIcon phase={p} />))
PHASES.forEach((p, i) => {
  ok(html[i].startsWith('<svg') && html[i].includes(`data-phase-icon="${p}"`), `${p}: an <svg> tagged data-phase-icon`)
  ok(/<(path|circle|line)\b/.test(html[i]), `${p}: draws a shape`)
  ok(!/>[^<]+</.test(html[i]), `${p}: no text inside (nothing for a font to miss)`)
})
ok(new Set(html.map(h => h.replace(/data-phase-icon="\w+"/, ''))).size === 4, 'the four phases draw four different marks')
ok(!html[3].includes('<circle'), 'night is no disc (the Ather has no moon)')

// both clocks draw the mark through PhaseIcon, with no phase glyph left as text
for (const f of ['../ui/hearth-hud.tsx', './clock.tsx']) {
  const src = readFileSync(new URL(f, import.meta.url), 'utf8')
  ok(/<PhaseIcon phase=\{phase\}/.test(src), `${f} renders <PhaseIcon phase={phase}>`)
  ok(!/phase === 'dawn' \? '[^']*'/.test(src) && !/['"](🌅|🌇|☀)['"]/.test(src), `${f} keeps no text phase glyph`)
}
if (fails) { console.log(`${fails} FAIL`); process.exit(1) }
console.log('ALL PASS')
