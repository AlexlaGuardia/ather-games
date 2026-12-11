// M544 Voranyx HOME SCREEN look sheet (LOOK PROTO ONLY, nothing wired). Box browser lock, plain canvas, no Wilds:
//   tools/coord.sh browser run "m544 home sheet" -- node_modules/.bin/tsx docs/looks/m544-home-2026-12-11/render.mts
// Words: every player-facing word is a signed LINES value (src/app/voranyx/lib/lines.ts) unless tagged [lark].
import puppeteer from 'puppeteer-core'
import { execSync } from 'node:child_process'
import { line, shedsLine } from '../../../src/app/voranyx/lib/lines'
const dir = 'docs/looks/m544-home-2026-12-11'
const js = execSync(`node_modules/.bin/esbuild ${dir}/entry.ts --bundle --format=iife --log-level=error`, { maxBuffer: 1 << 26 }).toString()
const C = { mana: '#37e6ff', storm: '#ffd54a', earth: '#54ffae', water: '#5d9eff' }
const L = (s: string) => `${s}<sup class=lk>[lark]</sup>`
const chip = (s: string, col = '#37e6ff') => `<span class=chip style="color:${col};border-color:${col}66">${s}</span>`
const gear = `<div class=gear>&#9881;</div>`
const tabs = (on: string, style = '') => `<div class="tabs ${style}">${['Nest', 'Wheel', 'Memorial'].map(t => `<div class="tab ${t === on ? 'on' : ''}">${L(t)}</div>`).join('')}</div>`
const strip = (opt: string) => {
  const sheds = shedsLine(3), peak = `${line('voranyx.card.peak')} 412`
  if (opt === 'A') return `<div class="strip A"><div class=row1><b>Ossel</b>${chip('water', C.water)}${chip(line('voranyx.shed.3'))}${gear}</div><div class=row2><span>${sheds}</span><span>${peak}</span><span>${line('voranyx.legacy.label')} 2</span></div></div>`
  if (opt === 'B') return `<div class="strip B"><div class=nm>Ossel</div><div class=row1>${chip('water', C.water)}${chip(line('voranyx.shed.3'))}</div><div class=pips>${'<i class=on></i>'.repeat(3)}${'<i></i>'.repeat(2)}<span>${sheds}</span></div><div class=pk>${peak}</div>${gear}</div>`
  return `<div class="strip C">${chip('water', C.water)}<span>${sheds}</span><span>${peak}</span>${gear}</div>`
}
const dive = (opt: string) => opt === 'A' ? `<div class="dive A">${line('voranyx.life.dive')}</div>`
  : opt === 'B' ? `<div class="dive B">${line('voranyx.life.dive')}</div>` : `<div class="dive C">${line('voranyx.life.dive')}</div>`
const card = (opt: string) => `<div class="card ${opt}"><div class=x>&times;</div>
  <div class=cr1><span class=dot style="background:${C.mana}"></span><b>Fenn</b>${chip(line('voranyx.shed.2'))}<span class=sh>${shedsLine(2)}</span></div>
  <div><span class=dim>${line('voranyx.card.cause')}</span> <span class=cause>${line('voranyx.card.cause.giant')}</span></div>
  <div class=dim2><span class=nw>${line('voranyx.card.peak')} 188</span> &nbsp; <span class=nw>${line('voranyx.card.time')} 14m</span> &nbsp; <span class=nw>${line('voranyx.card.runs')} 6</span></div>
  <div class=dim2>${line('voranyx.card.dates')} 12-04 / 12-09</div></div>`
const HATCH: Record<string, [number, number]> = { A: [305, 542], B: [320, 378], C: [307, 297] }
const frame = (opt: string, view: string) => {
  let ui = ''
  if (view === 'nest' || view === 'hatch') ui = strip(opt) + dive(opt) + tabs('Nest', opt)
  if (view === 'hatch') { const [x, y] = HATCH[opt]; ui += `<div class=hatch style="left:${x}px;top:${y}px">+ ${line('voranyx.life.hatch')}</div>` }
  if (opt === 'C' && view !== 'wheel' && view !== 'memorial') ui += `<div class=cname style="left:195px;top:592px">Ossel <span>${line('voranyx.shed.3')}</span></div>`
  if (view === 'memorial') ui = strip(opt) + card(opt) + tabs('Memorial', opt)
  if (view === 'wheel') ui = strip(opt) + `<div class="wl ${opt}"><div>${L('Wheel')} placeholder (s4)</div><div class=wn><span style="color:${C.water}">${line('voranyx.node.niche')}</span> · ${line('voranyx.node.shed')} · ${line('voranyx.node.coil')} · ${line('voranyx.node.forage.water')} · ${line('voranyx.node.junction')}</div></div>` + tabs('Wheel', opt)
  return `<div class=fr><canvas data-opt="${opt}" data-view="${view}"></canvas>${ui}</div>`
}
const VIEWS: [string, string][] = [['nest', 'Nest: 1 awake + 2 asleep (3 slots full)'], ['hatch', 'Nest after a fall: dimmed spot = hatch spot'], ['memorial', 'Memorial tab: camera pans to the stones, one open'], ['wheel', 'Wheel tab placeholder']]
const OPTS: [string, string][] = [
  ['A', 'A  TOP-DOWN POOL: the game camera straight down. Awake = neck lifted toward you (bigger head, ground shadow, breathing ring). Stones at the near edge, long shadows. Glass top strip, wide Dive pill over the tabs.'],
  ['B', 'B  TILTED DIORAMA: 3/4 camera, the nest is a floor you look across. Awake = neck rises UP the screen. Stones are upright slabs on the far rim (Memorial pans up). Big name card on top, round Dive notched into the tab bar.'],
  ['C', 'C  HOLLOWS: top-down, each slot its own hollow (hatch spot = an empty hollow), stones in an arc on the left rim. Name lives in the scene under the awake serpent; thin chip strip; full-width Dive bar under the tabs.'],
]
const css = `body{margin:0;background:#0b0a12;color:#cfe9ef;font:13px ui-monospace,Menlo,monospace}h1{font:bold 22px sans-serif;margin:14px 16px 2px;color:#e8feff}.note{margin:2px 16px;color:#8fb8c4;font-size:12px}
.opt{margin:14px 10px 6px}.oh{font:bold 14px sans-serif;color:#e8feff;margin:0 6px 8px;max-width:1640px}.frs{display:flex;gap:14px}.col .cap{font-size:11px;color:#8fb8c4;margin:0 0 4px 2px;width:390px}
.fr{position:relative;width:390px;height:844px;overflow:hidden;border-radius:22px;border:1px solid #2a3340}.fr canvas{position:absolute;inset:0}
.lk{color:#ff9b5a;font-size:8px;margin-left:1px}.chip{display:inline-block;padding:1px 6px;border:1px solid;border-radius:3px;font-size:10px;margin-left:6px;vertical-align:middle}
.gear{position:absolute;right:14px;top:12px;font-size:20px;color:#9fd6e0aa}
.strip{position:absolute;left:0;right:0;top:0;padding:14px 16px 10px}.strip.A{background:linear-gradient(#04040ae6,#04040a00);} .strip.A b{font:bold 20px sans-serif;color:#e8feff}.strip .row2{display:flex;gap:14px;font-size:11px;color:#7fd8e6b0;margin-top:6px}
.strip.B{margin:12px;border:1px solid #37e6ff33;background:#060a12d8;border-radius:10px;padding:12px 14px}.strip.B .nm{font:bold 28px sans-serif;color:#e8feff;letter-spacing:.5px}.strip.B .row1 .chip:first-child{margin-left:0}.strip.B .row1{margin:4px 0}.pips{display:flex;align-items:center;gap:6px;font-size:11px;color:#7fd8e6c0}.pips i{width:9px;height:9px;transform:rotate(45deg);border:1px solid #37e6ff;display:inline-block}.pips i.on{background:#37e6ff;box-shadow:0 0 6px #37e6ff}.pips span{margin-left:8px}.strip.B .pk{position:absolute;right:14px;bottom:12px;font-size:11px;color:#7fd8e6a0}
.strip.C{display:flex;gap:12px;align-items:center;font-size:11px;color:#7fd8e6c0;background:#04040ab0}.strip.C .chip{margin-left:0}
.tabs{position:absolute;left:0;right:0;bottom:0;height:62px;display:flex;background:#05070dee;border-top:1px solid #37e6ff22}.tab{flex:1;text-align:center;padding-top:20px;font:13px sans-serif;color:#7fd8e690}.tab.on{color:#e8feff;box-shadow:inset 0 2px 0 #37e6ff}
.tabs.C{bottom:72px;height:44px;margin:0 16px;border:1px solid #37e6ff33;border-radius:10px;background:#05070dcc}.tabs.C .tab{padding-top:13px}.tabs.C .tab.on{background:#37e6ff1c;box-shadow:none;border-radius:9px}
.tabs.B .tab:nth-child(2){padding-right:0}
.dive{position:absolute;font:bold 22px sans-serif;letter-spacing:2px;color:#03141a;background:#7ff0ff;box-shadow:0 0 22px #37e6ffaa;text-align:center}
.dive.A{left:24px;right:24px;bottom:84px;height:64px;line-height:64px;border-radius:32px}
.dive.B{left:147px;bottom:78px;width:96px;height:96px;line-height:96px;border-radius:50%;z-index:2;border:4px solid #05070d}
.dive.C{left:16px;right:16px;bottom:12px;height:52px;line-height:52px;border-radius:10px}
.hatch{white-space:nowrap;position:absolute;transform:translate(-50%,-50%);padding:6px 12px;border:1px solid #37e6ff88;color:#9fefff;background:#04040ac0;font-size:12px;border-radius:3px}
.cname{position:absolute;transform:translateX(-50%);font:bold 18px sans-serif;color:#e8feff;text-shadow:0 0 10px #5d9eff}.cname span{font:11px ui-monospace,monospace;color:#9fd6e0;margin-left:4px}
.card{position:absolute;left:14px;right:14px;bottom:78px;background:#070b14f0;border:1px solid #c86bff99;border-radius:10px;padding:12px 30px 12px 14px;font-size:11px;line-height:1.7;color:#9fd6e0d0}.card b{font:bold 16px sans-serif;color:#e8feff;margin-left:6px}.card .dot{display:inline-block;width:9px;height:9px;border-radius:50%}.card .sh{float:right;color:#7fd8e6a0}.card .x{position:absolute;right:10px;top:4px;font-size:18px;color:#9fd6e080}.card .dim{color:#7fd8e670}.card .cause{color:#e8c8ff}.card .dim2{color:#7fd8e6a0}
.nw{white-space:nowrap}.card.C{bottom:126px}.card.B{bottom:auto;top:470px}.card.A{bottom:auto;top:470px}
.wl{position:absolute;left:0;right:0;bottom:110px;text-align:center;font-size:12px;color:#9fd6e0}.wn{margin-top:6px;font-size:11px;color:#7fd8e6a0}.fr .wl.C{bottom:170px}`
const html = `<html><head><style>${css}</style></head><body>
<h1>M544 VORANYX HOME SCREEN look sheet (12-11) &middot; portrait 390x844 &middot; LOOK PROTO, not wired</h1>
<div class=note>Serpents = the game's own serpent-draw.ts (default skin), coiled. Ossel water (awake, 3 sheds), Tamsk storm (asleep, hairline light-cracks = near its next shed), Vell earth (asleep). Fallen stones: Fenn (mana, card open) + one earth. Names = sample player-typed names (Ossel/Tamsk/Vell from the s3 check, Fenn sample).</div>
<div class=note>Words: all signed LINES (dive, hatch, sheds n / 5, peak length, legacy, stage + card labels, node names) except <span style="color:#ff9b5a">[lark]</span>: tab names Nest / Wheel / Memorial (Alex's words, not yet in a signed batch). 'best' in the top strip is shown as the signed 'peak length'. Element chip = the element word as in the signed pair chips.</div>
${OPTS.map(([o, d]) => `<div class=opt><div class=oh>${d}</div><div class=frs>${VIEWS.map(([v, cap]) => `<div class=col><div class=cap>${o} &middot; ${cap}</div>${frame(o, v)}</div>`).join('')}</div></div>`).join('')}
<script>${js}</script></body></html>`
const b = await puppeteer.launch({ executablePath: '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage'] })
const p = await b.newPage(); await p.setViewport({ width: 1660, height: 1000 })
const errs: string[] = []; p.on('pageerror', e => errs.push(String(e))); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()) })
await p.setContent(html); await p.waitForFunction('window.__done', { timeout: 120000 }).catch(() => errs.push('timeout'))
console.log('errors', errs.slice(0, 5))
await p.screenshot({ path: `${dir}/sheet.jpg`, type: 'jpeg', quality: 86, fullPage: true })
for (const [o] of OPTS) { const el = (await p.$$('.opt'))[OPTS.findIndex(x => x[0] === o)]; await el.screenshot({ path: `${dir}/opt-${o}.jpg`, type: 'jpeg', quality: 88 }) }
await b.close()
process.exit(errs.length ? 1 : 0)
