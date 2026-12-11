// M544 Voranyx home CONCEPTS sheet (12-11, LOOK PROTO ONLY, nothing wired). Base = option D (diegetic) on layout A.
//   tools/coord.sh browser run "m544 concepts" -- node_modules/.bin/tsx docs/looks/m544-concepts-2026-12-11/render.mts
// Words: player-facing words are signed LINES values (src/app/voranyx/lib/lines.ts) unless tagged [lark].
import puppeteer from 'puppeteer-core'
import { execSync } from 'node:child_process'
import { line, shedsLine } from '../../../src/app/voranyx/lib/lines'
const dir = 'docs/looks/m544-concepts-2026-12-11'
const js = execSync(`node_modules/.bin/esbuild ${dir}/entry.ts --bundle --format=iife --log-level=error`, { maxBuffer: 1 << 26 }).toString()
const L = (s: string) => `${s}<sup class=lk>[lark]</sup>`
const STAGES = [1, 2, 3, 4, 5].map(n => line(`voranyx.shed.${n}` as 'voranyx.shed.1'))
if (STAGES.join() !== 'hatchling,ridged,marked,glowing,radiant') throw new Error('signed shed stage words drifted')

type Mood = 'T' | 'A' | 'B'
const UI: Record<Mood, string> = { T: '#9fe9ff', A: '#ffd29a', B: '#f2f9ff' }
const GLOW: Record<Mood, string> = { T: '#37e6ff', A: '#ff9d3a', B: '#9fd0ff' }
const MOODS: [Mood, string, string][] = [
  ['T', 'T1  DEEP TEAL-VIOLET', 'Cold and quiet. The far wall is the strata: fat fresh billows at the top, pressed into thinner, darker sheets going down. Faint shafts of light filter from the fresher layer far above; seeds glint in that bright seam at the top edge (where the matches are). The Dive well opens UP into it.'],
  ['A', 'T2  WARM AMBER (lit from below)', 'No sky light at all: the glow comes up out of the Silt itself, from dross in the seams and cracks of the floor. Closest to canon ("the lightless underlayer", voranyx.md). Cosy, hearth-like, a den. The fresher layer is only a dim warm haze overhead.'],
  ['B', 'T3  COLD BLUE-WHITE', 'High-key. The fresher layer is close and bright, the strata read as packed snow-cloud, strong white shafts. Crispest read on a phone in daylight, but the least "deep": it feels like just under the surface.'],
]
const overlay = (m: Mood) => `<div class=ov style="--u:${UI[m]};--g:${GLOW[m]}">
  <div class=nm>Ossel</div><div class=r1>water &middot; ${line('voranyx.shed.3')}</div>
  <div class=pips>${'<i class=on></i>'.repeat(3)}${'<i></i>'.repeat(2)}</div><div class=r2>${shedsLine(3)} &nbsp; ${line('voranyx.card.peak')} 412 &nbsp; ${line('voranyx.legacy.label')} 2</div>
  <div class=cav>Voranyx Caverns</div><div class=dive>${line('voranyx.life.dive')}</div><div class=hatch>+ ${line('voranyx.life.hatch')}</div>
  <div class=lab style="left:77px">${L('Wheel')}</div><div class=lab style="left:307px">${L('Memorial')}</div></div>`

const PAIRS: [string, string, string, string][] = [
  ['dive', 'Dive pool', 'v1 a well opening UP into the hollow Caverns: a hole through the silt, the Caverns\' light pouring back down it, a beam climbing out', 'v2 a pool of fresh unpressed cloud welling up through the floor, ripples, a seed of each colour rising off it'],
  ['wheel', `${L('Wheel')} cut`, 'v1 a groove cut into the floor, element light pooled in each spoke', 'v2 a ring of four grazed hollows joined by trails, the blank start at the centre'],
  ['memorial', `${L('Memorial')} stones`, 'v1 five stones of pressed silt (layers show), each lit at its seam in its serpent\'s colour', 'v2 a cairn: the five stacked, best peak at the bottom'],
  ['hatch', `hatch spot (${line('voranyx.life.hatch')})`, 'v1 an empty cup with a seed of each colour settled in it', 'v2 the blank thread curled pale in the cup'],
  ['settings', `${L('settings')} (gear as object)`, 'v1 a flat silt pebble with a cog pressed into it', 'v2 six dross pebbles in a ring round a lit mote'],
  ['points', `${L('points')} diamond`, 'v1 a faceted seed crystal (the seed diamond, cut)', 'v2 a mote pressed into a diamond of layered silt'],
]
const tileC = (k: string, v: number, mood: Mood = 'T') => `<canvas data-k="${k}" data-v="${v}" data-mood="${mood}"></canvas>`
const pair = (k: string, name: string, a: string, b: string) => `<div class=pair><div class=pn>${name}</div><div class=tiles>${tileC(k, 1)}${tileC(k, 2)}</div><div class=pd>${a}</div><div class=pd>${b}</div></div>`
const EL = ['mana', 'storm', 'earth', 'water']
const elRow = EL.map(e => `<div class=pair><div class=pn>${e}</div><div class=tiles>${tileC('el:' + e, 1)}${tileC('el:' + e, 2)}</div><div class=pd>v1 light glyph in a seed diamond</div><div class=pd>v2 cut into a silt disc, colour glows from the cut</div></div>`).join('')
const shedRow = STAGES.map((s, i) => `<div class="pair sm"><div class=pn>${i + 1} &middot; ${s}</div><div class=tiles>${tileC('shed:' + (i + 1), 1)}${tileC('shed:' + (i + 1), 2)}</div></div>`).join('')
const moodStrip = (k: string, v: number) => (['T', 'A', 'B'] as Mood[]).map(m => tileC(k, v, m)).join('')

const css = `body{margin:0;background:#07070d;color:#cfe9ef;font:13px ui-monospace,Menlo,monospace;width:1260px}h1{font:bold 22px sans-serif;margin:14px 16px 2px;color:#e8feff}h2{font:bold 17px sans-serif;color:#e8feff;margin:22px 16px 6px}
.note{margin:3px 16px;color:#8fb8c4;font-size:12px;max-width:1220px}.flag{color:#ffb38a}.lk{color:#ff9b5a;font:8px ui-monospace,monospace;margin-left:1px;text-shadow:none;letter-spacing:0}
.frs{display:flex;gap:18px;margin:8px 16px}.col{width:390px}.cap{font:bold 13px sans-serif;color:#e8feff;margin:0 0 3px}.cd{font-size:11px;color:#8fb8c4;margin:0 0 6px;height:64px}
.fr{position:relative;width:390px;height:844px;overflow:hidden;border-radius:22px;border:1px solid #2a3340}.fr canvas{position:absolute;inset:0}
.ov{position:absolute;inset:0;font-family:Georgia,serif;color:var(--u);pointer-events:none}
.ov .nm{position:absolute;top:92px;left:0;right:0;text-align:center;font:600 34px Georgia,serif;letter-spacing:7px;text-shadow:0 0 6px var(--g),0 0 18px var(--g),0 0 40px var(--g)}
.ov .r1{position:absolute;top:140px;left:0;right:0;text-align:center;font-size:12px;letter-spacing:2px;opacity:.85;text-shadow:0 0 6px var(--g)}
.ov .pips{position:absolute;top:162px;left:0;right:0;display:flex;justify-content:center;gap:9px}.ov .pips i{width:9px;height:9px;transform:rotate(45deg);border:1px solid var(--g);display:inline-block}.ov .pips i.on{background:var(--u);box-shadow:0 0 8px var(--g)}
.ov .r2{position:absolute;top:182px;left:0;right:0;text-align:center;font:10px ui-monospace,monospace;opacity:.7;text-shadow:0 0 4px #000}
.ov .cav{position:absolute;top:44px;left:0;right:0;text-align:center;font-size:10px;letter-spacing:4px;opacity:.55;text-transform:uppercase;text-shadow:0 0 6px var(--g)}
.ov .dive{position:absolute;left:195px;top:598px;transform:translateX(-50%);font:600 22px Georgia,serif;letter-spacing:8px;color:#fff;text-shadow:0 0 8px var(--g),0 0 20px var(--g),0 0 2px #000}
.ov .hatch{position:absolute;left:90px;top:590px;transform:translateX(-50%);font-size:12px;letter-spacing:2px;text-shadow:0 0 8px var(--g),0 0 2px #000}
.ov .lab{position:absolute;top:772px;transform:translateX(-50%);font-size:12px;letter-spacing:2px;white-space:nowrap;text-shadow:0 0 6px var(--g),0 0 2px #000}
.grid{display:flex;flex-wrap:wrap;gap:12px;margin:8px 16px}.pair{width:290px;background:#0d0f18;border:1px solid #1f2735;border-radius:10px;padding:8px}.pair.sm{width:280px}
.pn{font:bold 13px sans-serif;color:#e8feff;margin-bottom:6px}.tiles{display:flex;gap:8px}.tiles canvas{border-radius:8px;border:1px solid #273042}.pd{font-size:10px;color:#8fb8c4;margin-top:4px;line-height:1.35}
.strip{display:flex;gap:6px;align-items:center}.strip .t{width:150px;font-size:11px;color:#8fb8c4}`

const html = `<html><head><style>${css}</style></head><body>
<h1>M544 VORANYX HOME &middot; CONCEPTS (12-11) &middot; option D (diegetic) on layout A &middot; 390x844 portrait &middot; LOOK PROTO, not wired</h1>
<div class=note>Canon (Magii ruled 12-11, athernyx e31d110 + f203378): the Silt = compacted mana cloud; nests lie deep THROUGHOUT the Silt (not in caverns). The match map above is the VORANYX CAVERNS, the hollow upper Silt behind the sealed Silt door. So the home screen is a nest hollow in packed cloud strata: fresh billows high on the far wall, pressed thinner and darker going down; the Caverns hinted at the top edge (seeds glinting); coils asleep in hollows of the floor. Dive = the way UP into the Caverns.</div>
<div class=note><span class=flag>Canon flag left for Magii:</span> voranyx.md calls the Silt "the lightless underlayer": light filtering down from the Caverns (T1, T3) leans on that; T2 (lit from the dross itself) is the canon-safe take. "Voranyx Caverns" is printable per the ruling (shown faint at the top seam).</div>
<div class=note>Serpents = the game's serpent-draw.ts (default skin): Ossel water awake, Tamsk storm asleep (light-cracks = near a shed), Vell earth asleep, plus the hatch spot (3 live slots). Words: signed LINES only (dive, hatch, sheds n / 5, peak length, legacy, the 5 stage words, element names) except <span class=lk style="font-size:11px">[lark]</span>: Wheel, Memorial, settings, points. Element glyphs are placeholders, NOT canon sigils.</div>
<h2>1 &middot; MOOD: the nest deep in the Silt (three palettes / lights, same layout)</h2>
<div class=frs>${MOODS.map(([m, t, d]) => `<div class=col><div class=cap>${t}</div><div class=cd>${d}</div><div class=fr><canvas data-mood-frame="${m}"></canvas>${overlay(m)}</div></div>`).join('')}</div>
<h2>2 &middot; ICONS + BUTTONS as objects of the Silt (v1 = used in the frames above, v2 = alternative; shown on the teal floor)</h2>
<div class=grid>${PAIRS.map(p => pair(...p)).join('')}</div>
<h2>Element marks (colours = serpent.ts ELEM_COLOR)</h2><div class=grid>${elRow}</div>
<h2>Shed stages (signed: ${STAGES.join(' / ')}) &middot; badge v1 plate gains a layer per shed / v2 curled segment bulks + lights</h2><div class=grid>${shedRow}</div>
<h2>Same objects across the three moods (Dive v1, Memorial v1, points v1)</h2>
<div class=grid><div class=strip><div class=t>Dive v1 &middot; T1 / T2 / T3</div>${moodStrip('dive', 1)}</div><div class=strip><div class=t>Memorial v1</div>${moodStrip('memorial', 1)}</div><div class=strip><div class=t>points v1</div>${moodStrip('points', 1)}</div></div>
<div style="height:20px"></div>
<script>${js}</script></body></html>`
const b = await puppeteer.launch({ executablePath: '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage'] })
const p = await b.newPage(); await p.setViewport({ width: 1260, height: 1000 })
const errs: string[] = []; p.on('pageerror', e => errs.push(String(e))); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()) })
await p.setContent(html); await p.waitForFunction('window.__done', { timeout: 120000 }).catch(() => errs.push('timeout'))
console.log('errors', errs.slice(0, 5))
await p.screenshot({ path: `${dir}/sheet.jpg`, type: 'jpeg', quality: 86, fullPage: true })
const frs = await p.$$('.fr'); for (let i = 0; i < frs.length; i++) await frs[i].screenshot({ path: `${dir}/mood-${MOODS[i][0]}.jpg`, type: 'jpeg', quality: 88 })
await b.close()
process.exit(errs.length ? 1 : 0)
