// M544 Voranyx home FINAL frames (12-11, LOOK PROTO ONLY, nothing wired). Alex's picks: mood T2 amber, Memorial v1 five
// stones, element marks v1 (light glyph in a seed diamond), shed badges v2 (curled segment). NEW: Dive = a cloud tunnel.
//   tools/coord.sh browser run "m544 final" -- node_modules/.bin/tsx docs/looks/m544-final-2026-12-11/render.mts
// Words: player-facing words are signed LINES values (src/app/voranyx/lib/lines.ts) unless tagged [lark].
import puppeteer from 'puppeteer-core'
import { execSync } from 'node:child_process'
import { line, shedsLine } from '../../../src/app/voranyx/lib/lines'
const dir = 'docs/looks/m544-final-2026-12-11'
const js = execSync(`node_modules/.bin/esbuild ${dir}/entry.ts --bundle --format=iife --log-level=error`, { maxBuffer: 1 << 26 }).toString()
const L = (s: string) => `${s}<sup class=lk>[lark]</sup>`
const STAGES = [1, 2, 3, 4, 5].map(n => line(`voranyx.shed.${n}` as 'voranyx.shed.1'))
if (STAGES.join() !== 'hatchling,ridged,marked,glowing,radiant') throw new Error('signed shed stage words drifted')
if (line('voranyx.life.dive') !== 'dive' || line('voranyx.life.hatch') !== 'hatch') throw new Error('signed life words drifted')
const C: Record<string, string> = { mana: '#37e6ff', storm: '#ffd54a', earth: '#54ffae', water: '#5d9eff' }

// the fallen, ranked by peak length, then sheds (Fenn and Ithe tie at 512, sheds breaks it)
const FALLEN = [
  { n: 'Ithe', el: 'earth', peak: 512, sh: 2, cause: 'coil' },
  { n: 'Coss', el: 'water', peak: 301, sh: 1, cause: 'rival' },
  { n: 'Maro', el: 'storm', peak: 640, sh: 4, cause: 'rival' },
  { n: 'Ulka', el: 'mana', peak: 188, sh: 0, cause: 'coil' },
  { n: 'Fenn', el: 'mana', peak: 512, sh: 3, cause: 'giant' },
].sort((a, b) => b.peak - a.peak || b.sh - a.sh)
if (FALLEN.map(f => f.n).join() !== 'Maro,Fenn,Ithe,Coss,Ulka') throw new Error('rank order drifted')
const OPEN = 1
const ROW_Y = [150, 262, 470, 568, 664]
const stage = (sh: number) => sh >= 1 ? line(`voranyx.shed.${sh}` as 'voranyx.shed.1') : ''
const cause = (c: string) => line(`voranyx.card.cause.${c}` as 'voranyx.card.cause.rival')

const TUN: [string, string][] = [
  ['TUNNEL 1 · BORE', 'A round mouth bored straight down into the packed cloud floor. The far inner wall shows the strata ringing away into the dark, with spiral carve grooves winding down it, and the same spiral scored into the floor round the lip (the boring\'s tool marks). A faint warm glint far down: it goes somewhere. Biggest, plainest tap target.'],
  ['TUNNEL 2 · GAZE', 'A smaller bore; the awake serpent does the pointing. Its neck has slid out of the coil along the floor and its head rests at the lip, nose into the dark. Reads as "she wants to go": the serpent IS the arrow. Costs: the awake coil loses its upright pose, and the head covers part of the mouth.'],
  ['TUNNEL 3 · DRAUGHT', 'A bore with air moving up it: a draught pulls seed motes (four colours + dross sparks) off the den floor in a slow spiral and carries them down the throat, shrinking with depth. Motion is the strongest "go here" on a phone (it would animate). Busiest of the three.'],
]
const homeUI = (v: number) => `<div class=ov>
  <div class=cav>Voranyx Caverns</div>
  <div class=r1><span style="color:${C.water}">water</span> &middot; ${line('voranyx.shed.3')}</div>
  <div class=pips>${'<i class=on></i>'.repeat(3)}${'<i></i>'.repeat(2)}</div>
  <div class=r2>${shedsLine(3)} &nbsp; ${line('voranyx.card.peak')} 412 &nbsp; ${line('voranyx.legacy.label')} 2</div>
  <div class=hatch>+ ${line('voranyx.life.hatch')}</div>
  <div class="dive t${v}">${line('voranyx.life.dive')}</div>
  <div class=lab style="left:66px">${L('Wheel')}</div><div class=lab style="left:322px">${L('Memorial')}</div></div>`
const card = (f: typeof FALLEN[number]) => `<div class=card>
  <div><span class=chip>${stage(f.sh)}</span></div>
  <div><span class=dim>${line('voranyx.card.cause')}</span> <span class=cause>${cause(f.cause)}</span></div>
  <div>${line('voranyx.card.time')} 14m &nbsp; ${line('voranyx.card.runs')} 6</div>
  <div class=dim>${line('voranyx.card.dates')} 12-04 / 12-09</div></div>`
const memUI = `<div class=ov><div class=dhead>${L('Memorial')}<span class=seg><b>${L('yours')}</b> &middot; <i>${L('all')}</i></span></div>
  ${FALLEN.map((f, i) => `<div class="drow ${i === OPEN ? 'open' : ''}" style="top:${ROW_Y[i] - 22}px;--el:${C[f.el]}"><div class=rk>${i + 1}</div>
    <div class=nm>${f.n}</div><div class=st>${line('voranyx.card.peak')} ${f.peak} &nbsp; <span>${shedsLine(f.sh)}</span></div>${i === OPEN ? card(f) : ''}</div>`).join('')}
  <div class=dback>&larr; ${L('Nest')}</div></div>`

const css = `body{margin:0;background:#0a0604;color:#f0dcc4;font:13px ui-monospace,Menlo,monospace;width:1260px}h1{font:bold 22px sans-serif;margin:14px 16px 2px;color:#fff1de}h2{font:bold 17px sans-serif;color:#fff1de;margin:22px 16px 6px}
.note{margin:3px 16px;color:#c8a888;font-size:12px;max-width:1220px}.flag{color:#ffb38a}.lk{color:#ff9b5a;font:8px ui-monospace,monospace;margin-left:1px;text-shadow:none;letter-spacing:0}
.frs{display:flex;gap:18px;margin:8px 16px}.col{width:390px}.cap{font:bold 13px sans-serif;color:#fff1de;margin:0 0 3px}.cd{font-size:11px;color:#c8a888;margin:0 0 6px;height:78px}
.fr{position:relative;width:390px;height:844px;overflow:hidden;border-radius:22px;border:1px solid #3a2a20}.fr canvas{position:absolute;inset:0}.tile{border-radius:12px;border:1px solid #3a2a20;display:block;margin-bottom:6px}
.ov{position:absolute;inset:0;font-family:Georgia,serif;color:#ffd29a;pointer-events:none}
.ov .cav{position:absolute;top:30px;left:0;right:0;text-align:center;font-size:10px;letter-spacing:4px;opacity:.5;text-transform:uppercase;text-shadow:0 0 6px #ff9d3a}
.ov .r1{position:absolute;top:276px;left:0;right:0;text-align:center;font-size:12px;letter-spacing:2px;opacity:.9;text-shadow:0 0 6px #ff9d3a,0 0 2px #000}
.ov .pips{position:absolute;top:298px;left:0;right:0;display:flex;justify-content:center;gap:9px}.ov .pips i{width:9px;height:9px;transform:rotate(45deg);border:1px solid #ff9d3a;display:inline-block}.ov .pips i.on{background:#ffd29a;box-shadow:0 0 8px #ff9d3a}
.ov .r2{position:absolute;top:318px;left:0;right:0;text-align:center;font:10px ui-monospace,monospace;opacity:.75;text-shadow:0 0 4px #000}
.ov .hatch{position:absolute;left:300px;top:440px;transform:translateX(-50%);font-size:12px;letter-spacing:2px;text-shadow:0 0 8px #ff9d3a,0 0 2px #000}
.ov .dive{position:absolute;left:195px;top:640px;transform:translateX(-50%);font:600 23px Georgia,serif;letter-spacing:8px;color:#fff4e2;text-shadow:0 0 8px #ff9d3a,0 0 22px #ff9d3a,0 0 3px #000}
.ov .dive.t2{top:706px}
.ov .lab{position:absolute;top:810px;transform:translateX(-50%);font-size:12px;letter-spacing:2px;white-space:nowrap;text-shadow:0 0 6px #ff9d3a,0 0 2px #000}
.dhead{position:absolute;left:0;right:0;top:34px;text-align:center;font:600 24px Georgia,serif;letter-spacing:6px;color:#ffe2b8;text-shadow:0 0 10px #ff9d3a,0 0 26px #ff9d3a88}
.dhead .seg{display:block;margin-top:6px;font:11px Georgia,serif;letter-spacing:2px}.dhead .seg b{font-weight:normal;color:#ffd29a}.dhead .seg i{font-style:normal;color:#ffffff40}
.drow{position:absolute;left:130px;right:58px;font-family:Georgia,serif}
.drow .rk{position:absolute;left:-58px;width:20px;top:-14px;text-align:center;font-size:12px;color:#ffd29a90}
.drow .nm{font-size:21px;letter-spacing:3px;color:color-mix(in srgb,var(--el) 50%,white);text-shadow:0 0 8px var(--el),0 0 18px color-mix(in srgb,var(--el) 50%,transparent);opacity:.9}
.drow .st{margin-top:3px;font:11px ui-monospace,monospace;color:#f0dcc4b0}.drow .st span{color:#f0dcc480}
.drow:first-of-type .nm{font-size:24px}.drow.open .nm{opacity:1;text-shadow:0 0 8px var(--el),0 0 20px var(--el),0 0 36px var(--el)}
.card{margin-top:8px;padding:6px 0 0 10px;border-left:1px solid #ff9d3a88;color:#f0dcc4c8;font-size:12px;line-height:1.7;text-shadow:0 0 6px #ff9d3a55}.card .chip{font:12px Georgia,serif;letter-spacing:2px;color:#fff1de}.card .dim{opacity:.6}
.dback{position:absolute;left:18px;top:790px;font:13px Georgia,serif;letter-spacing:2px;color:#ffd29ac0;text-shadow:0 0 8px #ff9d3a}`

const html = `<html><head><style>${css}</style></head><body>
<h1>M544 VORANYX HOME &middot; FINAL FRAMES (12-11) &middot; T2 amber den &middot; Dive = a cloud tunnel &middot; 390x844 portrait &middot; LOOK PROTO, not wired</h1>
<div class=note>Alex's picks folded in: mood T2 warm amber (lit only from the dross in the seams and floor cracks, no sky light: "the lightless underlayer"), Memorial v1 five pressed-silt stones, element marks v1 (light glyph in a seed diamond), shed badges v2 (curled segment that bulks + lights per stage), gear = the pressed-silt pebble. NEW: Dive is a tunnel the Voranyx bored through the packed cloud themselves (they travel the Silt by their own tunnels). Tunnel lore is with Magii: this sheet only draws it, no new words.</div>
<div class=note>Every frame: the name written in light on the floor (Ossel, flanked by her water mark + coil badge at stage 3), status line, Tamsk (storm, asleep, near a shed: light-cracks; mark + stage-4 coil at the rim), the hatch spot in the third slot (3 live slots: awake + asleep + one empty), five memorial stones low right, the Wheel cut low left, gear pebble on a ledge top right. "Tap to go" cue on all three: the breathing halo round the lip + "dive" written in light, at thumb height.</div>
<div class=note>Words: signed LINES only (dive, hatch, sheds n / 5, peak length, legacy, stage words, element names, card labels, "Voranyx Caverns" per ruling f203378) except <span class=lk style="font-size:11px">[lark]</span>: Wheel, Memorial, Nest, yours, all. Element glyphs are placeholders, NOT canon sigils.</div>
<h2>1 &middot; THE DIVE TUNNEL: three ways to bore it (close-up, then the full home screen)</h2>
<div class=frs>${TUN.map(([t, d], i) => `<div class=col><div class=cap>${t}</div><div class=cd>${d}</div><canvas class=tile data-tun="${i + 1}"></canvas><div class=fr><canvas data-home="${i + 1}"></canvas>${homeUI(i + 1)}</div></div>`).join('')}</div>
<h2>2 &middot; MEMORIAL (leaderboard of your fallen), same amber den</h2>
<div class=frs><div class=col><div class=cd>Camera turns to the five stones and comes close. Ranked by peak length, then sheds (Fenn and Ithe tie at 512: Fenn's 3 sheds win). Each row: its stone (seam lit in its colour), element mark, name in light, peak + sheds, coil badge at its last stage (Ulka never shed: no badge). Fenn's card is open; its stone lights. A global board joins later with the live arena (the greyed second segment marks where).</div><div class=fr><canvas data-mem="1"></canvas>${memUI}</div></div>
<div class=col style="width:780px"><div class=cd style="height:auto">Lean: <b>TUNNEL 1 (BORE)</b> for the build, with TUNNEL 3's draught as its idle animation (a few motes drifting into it, not the full swirl). The bore is the clearest tap target and the plainest read of "they carved this"; the draught turns it from a hole into a way. Gaze (2) is the most charming still, but the awake coil should stay the hero pose, and a head over the mouth fights the tap.</div></div></div>
<div style="height:20px"></div>
<script>window.__rows=${JSON.stringify(FALLEN.map(f => ({ el: f.el, sh: f.sh })))};window.__rowY=${JSON.stringify(ROW_Y)};</script>
<script>${js}</script></body></html>`
const b = await puppeteer.launch({ executablePath: '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage'] })
const p = await b.newPage(); await p.setViewport({ width: 1260, height: 1000 })
const errs: string[] = []; p.on('pageerror', e => errs.push(String(e))); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()) })
await p.setContent(html); await p.waitForFunction('window.__done', { timeout: 120000 }).catch(() => errs.push('timeout'))
console.log('errors', errs.slice(0, 5))
await p.screenshot({ path: `${dir}/sheet.jpg`, type: 'jpeg', quality: 86, fullPage: true })
const frs = await p.$$('.fr'); const names = ['home-t1', 'home-t2', 'home-t3', 'memorial']
for (let i = 0; i < frs.length; i++) await frs[i].screenshot({ path: `${dir}/${names[i]}.jpg`, type: 'jpeg', quality: 88 })
await b.close()
process.exit(errs.length ? 1 : 0)
