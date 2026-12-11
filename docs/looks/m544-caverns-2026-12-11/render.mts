// M544 Voranyx in-run arena = the Voranyx Caverns (12-11, LOOK PROTO ONLY, nothing wired). 3 floor takes + the edge.
//   tools/coord.sh browser run "m544 caverns" -- node_modules/.bin/tsx docs/looks/m544-caverns-2026-12-11/render.mts
// No new player words: the only words drawn are drawSilt's signed hazard names (lark 12-11d E). Sheet captions are dev notes.
import puppeteer from 'puppeteer-core'
import { execSync } from 'node:child_process'
const dir = 'docs/looks/m544-caverns-2026-12-11'
const EDGE = process.env.EDGE_PAL ?? 'C'
const js = execSync(`node_modules/.bin/esbuild ${dir}/entry.ts --bundle --format=iife --log-level=error`, { maxBuffer: 1 << 26 }).toString()
const TAKES: [string, string, string][] = [
  ['A', 'TAKE A · FRESH CLOUD', 'Pale cloud-blue: the hollow is lit from its own heart (no sky), soft masses of packed mana cloud, and the floor scored in sweeping sets of parallel graze grooves (a body-width apart, a dark cut with a faint lit lip): this is where they fed the cavern out. Coolest, cleanest; reads furthest from the nest, i.e. "up".'],
  ['B', 'TAKE B · DUSK STRATA', 'Violet-teal: long cloud strata drift across the hollow (they would slide slowly in play), grooves fainter under them. Moodiest; the violet is close to the giant\'s breath glow, so the giants sit a little quieter.'],
  ['C', 'TAKE C · AMBER, HIGHER', 'Brighter amber-gold: the nest palette carried upward, grooves lit with dross light caught in their bottoms. Most continuous with the home screen; warmest, and the storm (gold) seeds and the dross light share a hue.'],
]
const css = `body{margin:0;background:#07080c;color:#d8dce6;font:13px ui-monospace,Menlo,monospace;width:1720px}h1{font:bold 22px sans-serif;margin:14px 16px 2px;color:#fff}h2{font:bold 17px sans-serif;color:#fff;margin:22px 16px 4px}
.note{margin:3px 16px;color:#9aa3b5;font-size:12px;max-width:1680px}.row{display:flex;gap:16px;margin:6px 16px;align-items:flex-start}.row canvas{display:block;border:1px solid #2a2f3c;border-radius:6px}
.pt{border-radius:18px!important}.cd{font-size:12px;color:#aab3c4;margin:0 16px 4px;max-width:1680px}table{border-collapse:collapse;margin:6px 16px}td,th{border:1px solid #2a2f3c;padding:3px 9px;text-align:right}th{color:#fff}td.l{text-align:left}.lo{color:#ff8a7a}`
const html = `<html><head><style>${css}</style></head><body>
<h1>M544 VORANYX · IN-RUN ARENA = THE VORANYX CAVERNS (12-11) · 3 floor takes + the sleeping-giant edge · LOOK PROTO, not wired</h1>
<div class=note>Canon (world/voranyx.md Habitat, e31d110 / f203378 / dca7de4 / e61eb3c): matches are in the hollow UPPER Silt (compacted mana cloud) behind the sealed Silt door, hollowed by the Voranyx themselves (carved / grazed, not rock); seeds fresher up here than in the deep amber nest; the arena edge is a sleeping giant. No sky light anywhere: each take lights the hollow from its own heart.</div>
<div class=note>Play zoom = the game's zoomFor(mass 70) = 0.64 (a mid life). Every gameplay thing is the game's own draw code, unchanged: grey patch + sleeping giant (lib/silt-draw.ts on silt.ts giantCoil), serpents (serpent-draw.ts; yours = water, stage 4 glowing via previewLook; rivals storm + earth on the arcade look), seeds + dross as page.tsx draws them, at the in-run density. Only the FLOOR is new. Left 1280x800 desktop; right a 390x844 portrait of the same moment.</div>
<h2>0 · TODAY (reference): black + violet specks</h2>
<div class=row><canvas data-arena=today data-w=1280 data-h=800 data-dw=640></canvas><canvas class=pt data-arena=today data-w=390 data-h=844 data-dw=195></canvas></div>
${TAKES.map(([id, t, d]) => `<h2>${t}</h2><div class=cd>${d}</div><div class=row><canvas data-arena=${id} data-w=1280 data-h=800></canvas><canvas class=pt data-arena=${id} data-w=390 data-h=844></canvas></div>`).join('')}
<h2>EDGE · THE RIM IS ONE ANCIENT ASLEEP (on take ${EDGE})</h2>
<div class=cd>Replaces the violet void line. The whole cavern rim is one sleeping Ancient coiled round the hollow: two turns, the outer one half sunk in the packed cloud wall, the inner one is the line you strike (its inner flank sits where the ring is). Same body language as a sleeping giant in the open (stone-dark body, paler ridge, banding, a slow violet breath, eyes shut), but ~2.6x as thick, its head resting on its own inner turn. The wall beyond is unhollowed cloud, lit faintly on its carved face. The existing edge cue (dashed arc toward the rim) kept, retinted to the giant's breath. Shrinking ring: the body slides inward with it (the Ancient tightening in its sleep) rather than a line moving.</div>
<div class=row><canvas data-edge=${EDGE} data-w=1280 data-h=800></canvas><canvas class=pt data-edge=${EDGE} data-w=390 data-h=844></canvas></div>
<div class=cd><b>Lean: TAKE C (amber, higher)</b> with the edge on it. Hue does the work: the violet giant and the cool grey patch are the only cool masses on a warm floor, so both hazards read at a glance (B's violet floor swallows the giant; A puts the grey patch at 3.5:1 and water seeds at 3.9:1, the weakest reads on the sheet). It also carries the locked nest palette up the tunnel. Cost: storm seeds share the gold of the dross-lit grooves (still 9.7:1), and C is less obviously "fresher" than the nest: if that matters more, A with brighter grooves is second.</div>
<h2>READ CHECK · contrast of what must read vs the mean floor (WCAG ratio; 3+ is a clear read for a glowing mark)</h2>
<div id=ct></div>
<div style="height:20px"></div>
<script>${js}</script>
<script>const C=window.__contrast,K=Object.keys(C.today);document.getElementById('ct').innerHTML='<table><tr><th class=l>floor</th>'+K.map(k=>'<th>'+k+'</th>').join('')+'</tr>'+Object.entries(C).map(([p,v])=>'<tr><td class=l>'+p+'</td>'+K.map(k=>'<td class='+(k!=='giant'&&v[k]<3?'lo':'')+'>'+v[k]+'</td>').join('')+'</tr>').join('')+'</table><div class=cd>grey = the grey patch core tone; giant = its body (a DARK mark: a low ratio means it sinks into the floor, its violet glow + ridge carry it).</div>'</script>
</body></html>`
const b = await puppeteer.launch({ executablePath: '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage'] })
const p = await b.newPage(); await p.setViewport({ width: 1720, height: 1000 })
const errs: string[] = []; p.on('pageerror', (e) => errs.push(String(e))); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()) })
await p.setContent(html); await p.waitForFunction('window.__done', { timeout: 120000 }).catch(() => errs.push('timeout'))
console.log('errors', errs.slice(0, 5))
console.log(JSON.stringify(await p.evaluate('window.__contrast')))
await p.screenshot({ path: `${dir}/sheet.jpg`, type: 'jpeg', quality: 84, fullPage: true })
const cvs = await p.$$('canvas')
const names = ['today-1280', 'today-390', 'a-1280', 'a-390', 'b-1280', 'b-390', 'c-1280', 'c-390', 'edge-1280', 'edge-390']
for (let i = 0; i < cvs.length; i++) if (!names[i].startsWith('today')) await cvs[i].screenshot({ path: `${dir}/${names[i]}.jpg`, type: 'jpeg', quality: 88 })
await b.close()
process.exit(errs.length ? 1 : 0)
