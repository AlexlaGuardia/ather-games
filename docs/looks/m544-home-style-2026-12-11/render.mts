// M544 Voranyx HOME SCREEN *STYLE* look sheet (12-11, LOOK PROTO ONLY, nothing wired). Layout A (top-down pool),
// three UI styles: R carved stone / G glass with depth / D diegetic in-world. Box browser lock, plain canvas, no Wilds:
//   tools/coord.sh browser run "m544 style sheet" -- node_modules/.bin/tsx docs/looks/m544-home-style-2026-12-11/render.mts
// Words: every player-facing word is a signed LINES value (src/app/voranyx/lib/lines.ts) unless tagged [lark].
import puppeteer from 'puppeteer-core'
import { execSync } from 'node:child_process'
import { line, shedsLine } from '../../../src/app/voranyx/lib/lines'
const dir = 'docs/looks/m544-home-style-2026-12-11'
const js = execSync(`node_modules/.bin/esbuild ${dir}/entry.ts --bundle --format=iife --log-level=error`, { maxBuffer: 1 << 26 }).toString()
const C: Record<string, string> = { mana: '#37e6ff', storm: '#ffd54a', earth: '#54ffae', water: '#5d9eff' }
const L = (s: string) => `${s}<sup class=lk>[lark]</sup>`
type Sty = 'R' | 'G' | 'D'

// the fallen, ranked by peak length, then sheds (the rule under test: Fenn and Ithe tie on peak, sheds breaks it)
const FALLEN = [
  { n: 'Ithe', el: 'earth', peak: 512, sh: 2, cause: 'coil' },
  { n: 'Coss', el: 'water', peak: 301, sh: 1, cause: 'rival' },
  { n: 'Maro', el: 'storm', peak: 640, sh: 4, cause: 'rival' },
  { n: 'Ulka', el: 'mana', peak: 188, sh: 0, cause: 'coil' },
  { n: 'Fenn', el: 'mana', peak: 512, sh: 3, cause: 'giant' },
].sort((a, b) => b.peak - a.peak || b.sh - a.sh)
if (FALLEN.map(f => f.n).join() !== 'Maro,Fenn,Ithe,Coss,Ulka') throw new Error('rank order drifted')
const OPEN = 1 // Fenn's card is open
const stage = (sh: number) => sh >= 1 ? line(`voranyx.shed.${sh}` as 'voranyx.shed.1') : ''
const cause = (c: string) => line(`voranyx.card.cause.${c}` as 'voranyx.card.cause.rival')
// D memorial: the stones' y on screen (canvas reads these so the stone sits by its row)
const ROW_Y = [150, 262, 470, 568, 664]

const strip = (s: Sty) => s === 'D'
  ? `<div class="strip D"><div class=nm>Ossel</div><div class=r1><span style="color:${C.water}">water</span> &middot; ${line('voranyx.shed.3')}</div>
     <div class=pips>${'<i class=on></i>'.repeat(3)}${'<i></i>'.repeat(2)}</div><div class=r2>${shedsLine(3)} &nbsp; ${line('voranyx.card.peak')} 412 &nbsp; ${line('voranyx.legacy.label')} 2</div></div><div class="gear D">&#9881;</div>`
  : `<div class="strip ${s} slab"><div class=r1><span class=dot style="background:${C.water}"></span><b>Ossel</b><span class=chip>water</span><span class=chip>${line('voranyx.shed.3')}</span></div>
     <div class=r2><span>${shedsLine(3)}</span><span>${line('voranyx.card.peak')} 412</span><span>${line('voranyx.legacy.label')} 2</span></div><div class="gear ${s}">&#9881;</div></div>`
const dive = (s: Sty) => `<div class="dive ${s}"><span>${line('voranyx.life.dive')}</span></div>`
const tabs = (s: Sty, on: string) => s === 'D'
  ? ({ Nest: `<div class="dlab" style="left:77px;top:738px">${L('Wheel')}</div><div class="dlab" style="left:307px;top:738px">${L('Memorial')}</div>`,
      Memorial: `<div class="dback" style="left:18px;top:790px">&larr; ${L('Nest')}</div>`, Wheel: `<div class="dback" style="left:18px;top:790px">&larr; ${L('Nest')}</div>` } as Record<string, string>)[on]
  : `<div class="tabs ${s}">${['Nest', 'Wheel', 'Memorial'].map(t => `<div class="tab ${t === on ? 'on' : ''}"><span>${L(t)}</span></div>`).join('')}</div>`
const hatch = (s: Sty) => `<div class="hatch ${s}" style="left:90px;top:552px">+ ${line('voranyx.life.hatch')}</div>`

const card = (f: typeof FALLEN[number]) => `<div class=card>
  <div><span class=chip>${stage(f.sh)}</span></div>
  <div><span class=dim>${line('voranyx.card.cause')}</span> <span class=cause>${cause(f.cause)}</span></div>
  <div><span class=nw>${line('voranyx.card.time')} 14m</span> &nbsp; <span class=nw>${line('voranyx.card.runs')} 6</span></div>
  <div class=dim>${line('voranyx.card.dates')} 12-04 / 12-09</div></div>`
const board = (s: Sty) => {
  if (s === 'D') return `<div class="dhead">${L('Memorial')}<span class=seg><b>${L('yours')}</b> &middot; <i>${L('all')}</i></span></div>`
    + FALLEN.map((f, i) => `<div class="drow ${i === OPEN ? 'open' : ''}" style="top:${ROW_Y[i] - 22}px;--el:${C[f.el]}"><div class=rk>${i + 1}</div>
      <div class=nm>${f.n}</div><div class=st>${f.peak} &nbsp; <span>${shedsLine(f.sh)}</span></div>${i === OPEN ? card(f) : ''}</div>`).join('')
  return `<div class="board ${s} slab"><div class=bh><b>${L('Memorial')}</b><span class=seg><span class=on>${L('yours')}</span><span class=off>${L('all')}</span></span></div>
    <div class=colh><span></span><span></span><span>${line('voranyx.card.peak')}</span><span></span></div>
    ${FALLEN.map((f, i) => `<div class="row ${i === OPEN ? 'open' : ''} ${i === 0 ? 'first' : ''}" style="--el:${C[f.el]}"><span class=rk>${i + 1}</span><span class=nm><span class=dot style="background:${C[f.el]}"></span>${f.n}</span><span class=pk>${f.peak}</span><span class=sh>${shedsLine(f.sh)}</span>${i === OPEN ? card(f) : ''}</div>`).join('')}
  </div>`
}
const wheelLab = (s: Sty) => `<div class="wl ${s}"><div>${L('Wheel')} placeholder (s4)</div><div class=wn><span style="color:${C.water}">${line('voranyx.node.niche')}</span> &middot; ${line('voranyx.node.shed')} &middot; ${line('voranyx.node.coil')} &middot; ${line('voranyx.node.forage.water')} &middot; ${line('voranyx.node.junction')}</div></div>`

const ui = (s: Sty, view: string) => {
  if (view === 'nest') return strip(s) + dive(s) + tabs(s, 'Nest') + hatch(s)
  if (view === 'memorial') return (s === 'D' ? '' : strip(s)) + board(s) + tabs(s, 'Memorial')
  return (s === 'D' ? `<div class="dhead">${L('Wheel')}</div>` : strip(s)) + wheelLab(s) + tabs(s, 'Wheel')
}
const plain = (s: Sty, view: string) => `<div class="fr ${s}"><canvas data-sty="${s}" data-view="${view}"></canvas>${ui(s, view)}</div>`
// close-up: lenses onto the nest frame at 2x (ox, oy, w, h in frame px; scale)
const LENS: Record<Sty, [number, number, number, number, number, string][]> = {
  R: [[0, 0, 195, 112, 2, 'top strip, left'], [195, 0, 195, 112, 2, 'top strip, right'], [98, 654, 195, 190, 2, 'dive + tab keys']],
  G: [[0, 0, 195, 112, 2, 'top strip, left'], [195, 0, 195, 112, 2, 'top strip, right'], [98, 654, 195, 190, 2, 'dive + tab slabs']],
  D: [[98, 8, 195, 124, 2, 'name written in the floor'], [98, 548, 195, 112, 2, 'dive = the pool'], [0, 650, 390, 194, 1.45, 'wheel cut + memorial stones = the tabs']],
}
const close = (s: Sty) => `<div class="fr ${s} close">${LENS[s].map(([ox, oy, w, h, k, cap]) =>
  `<div class=lens style="height:${h * k}px"><div class=inner style="transform:translate(${-ox * k}px,${-oy * k}px) scale(${k})">${plain(s, 'nest')}</div><div class=lcap>${k}x &middot; ${cap}</div></div>`).join('')}</div>`
const frame = (s: Sty, view: string) => view === 'close' ? close(s) : plain(s, view)

const noise = `url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='180' height='180'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='3' seed='4'/><feColorMatrix values='0 0 0 0 .55 0 0 0 0 .55 0 0 0 0 .6 0 0 0 .55 0'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>")`
const css = `body{margin:0;background:#0b0a12;color:#cfe9ef;font:13px ui-monospace,Menlo,monospace}h1{font:bold 22px sans-serif;margin:14px 16px 2px;color:#e8feff}.note{margin:2px 16px;color:#8fb8c4;font-size:12px;max-width:1640px}
.opt{margin:14px 10px 6px}.oh{font:bold 14px sans-serif;color:#e8feff;margin:0 6px 8px;max-width:1640px}.frs{display:flex;gap:14px}.col .cap{font-size:11px;color:#8fb8c4;margin:0 0 4px 2px;width:390px}
.fr{position:relative;width:390px;height:844px;overflow:hidden;border-radius:22px;border:1px solid #2a3340;background:#04040a}.fr canvas{position:absolute;inset:0}
.lk{color:#ff9b5a;font:8px ui-monospace,monospace;margin-left:1px;letter-spacing:0;text-shadow:none}.nw{white-space:nowrap}.dot{display:inline-block;width:9px;height:9px;border-radius:50%;margin-right:7px;vertical-align:middle}
.close{display:flex;flex-direction:column;gap:6px;padding-top:6px;background:#020205}.lens{position:relative;overflow:hidden;width:390px;flex:none}.lens .inner{position:absolute;left:0;top:0;transform-origin:0 0}.lens .inner .fr{border:0;border-radius:0}.lcap{position:absolute;left:8px;bottom:4px;font-size:10px;color:#ffffffb0;background:#000a;padding:1px 6px;border-radius:3px}
.hatch{white-space:nowrap;position:absolute;transform:translate(-50%,-50%);padding:6px 12px;font-size:12px}
.wl{position:absolute;left:0;right:0;top:640px;text-align:center;font-size:12px;color:#9fd6e0}.wn{margin-top:6px;font-size:11px;color:#7fd8e6a0}

/* ---------- R: CARVED STONE / RELIEF ---------- */
.R .slab,.R .tabs,.R .dive,.R .hatch{background:${noise},linear-gradient(165deg,#34333b 0%,#1d1c22 45%,#121116 100%)}
.R .slab{border-radius:7px;box-shadow:inset 2px 2px 0 #ffffff1f,inset -3px -4px 0 #00000099,inset 0 0 0 1px #000,0 0 0 1px #000,0 0 0 2px #5d9eff55,0 3px 0 2px #0a0a0d,0 3px 10px 2px #5d9eff22,0 14px 22px #000d}
.R .strip{position:absolute;left:10px;right:10px;top:10px;padding:12px 14px 11px;--el:#5d9eff}
.R .strip .r1{display:flex;align-items:center}.R .strip b{font:bold 21px Georgia,serif;color:#cfe3ff;letter-spacing:1.5px;text-shadow:0 0 8px #5d9effaa,0 -1px 0 #000,0 1px 0 #ffffff22}
.R .chip{margin-left:8px;padding:2px 7px;font-size:10px;color:#bcd2f0;border-radius:3px;background:#0d0d11;box-shadow:inset 1px 1px 2px #000,inset -1px -1px 0 #ffffff14}
.R .strip .r2{display:flex;gap:12px;margin-top:8px;font-size:10.5px;color:#9fb4cf;text-shadow:0 1px 0 #000}
.R .strip .r2 span{padding:2px 6px;border-radius:2px;box-shadow:inset 1px 1px 2px #000c,inset -1px -1px 0 #ffffff12}
.gear{position:absolute;right:12px;top:10px;font-size:20px;color:#9fd6e0aa}
.R .gear{width:30px;height:30px;line-height:30px;text-align:center;border-radius:50%;color:#5d9eff;text-shadow:0 0 6px #5d9eff;box-shadow:inset 1px 1px 2px #000,inset -1px -1px 0 #ffffff18;background:#111014}
.R .dive{position:absolute;left:30px;right:30px;bottom:86px;height:70px;border-radius:14px;text-align:center;box-shadow:inset 3px 3px 0 #ffffff26,inset -4px -6px 0 #000000a8,0 0 0 1px #000,0 6px 0 1px #0a0a0d,0 0 26px #37e6ff44,0 16px 24px #000e}
.R .dive span{display:block;margin:9px 14px;height:52px;line-height:52px;border-radius:9px;font:bold 26px Georgia,serif;letter-spacing:6px;color:#dffbff;text-shadow:0 0 10px #37e6ff,0 0 22px #37e6ff;box-shadow:inset 0 0 0 2px #37e6ffcc,inset 0 0 14px #37e6ff66,inset 3px 4px 6px #000,0 0 10px #37e6ff66;background:#0c0b10}
.R .tabs{position:absolute;left:0;right:0;bottom:0;height:70px;display:flex;gap:8px;padding:9px 10px 10px;box-sizing:border-box;box-shadow:inset 0 3px 0 #ffffff14,0 -2px 0 #000,0 -10px 18px #000c}
.R .tab{flex:1;text-align:center;padding-top:15px;font:14px Georgia,serif;letter-spacing:1px;color:#8a97a8;border-radius:6px;box-shadow:inset 2px 2px 0 #ffffff1c,inset -2px -3px 0 #000000a0,0 2px 0 #000}
.R .tab.on{color:#dffbff;text-shadow:0 0 8px #37e6ff;box-shadow:inset 3px 4px 6px #000e,inset -1px -1px 0 #ffffff14,0 0 0 1px #37e6ff88,0 0 12px #37e6ff44;padding-top:17px}
.R .hatch{font:13px Georgia,serif;color:#cfefff;border-radius:5px;box-shadow:inset 1px 1px 0 #ffffff22,inset -2px -2px 0 #000a,0 0 0 1px #37e6ff77,0 6px 10px #000c;text-shadow:0 0 6px #37e6ff}
.R .board{position:absolute;left:14px;right:14px;top:128px;padding:14px 14px 16px;font-size:11px}
.R .board::after{content:'';position:absolute;left:44%;width:12%;bottom:-120px;height:120px;background:${noise},linear-gradient(90deg,#141317,#2a2930 40%,#121116);box-shadow:inset -3px 0 0 #000a,inset 2px 0 0 #ffffff14,0 0 0 1px #000,0 0 18px #37e6ff33}
.board .bh{display:flex;justify-content:space-between;align-items:center;margin-bottom:8px}.board .bh b{font:bold 20px Georgia,serif;letter-spacing:2px}
.R .board .bh b{color:#cfe3ff;text-shadow:0 0 8px #5d9eff88,0 -1px 0 #000}
.seg span{padding:3px 8px;font-size:10px}.R .seg .on{color:#dffbff;box-shadow:inset 1px 1px 3px #000e,0 0 0 1px #37e6ff66;border-radius:3px}.R .seg .off{color:#7c8794}
.board .colh,.board .row{display:grid;grid-template-columns:26px 1fr 64px 86px;align-items:center}.board .colh{font-size:9.5px;color:#7f8ea0;padding:0 8px 4px}
.R .row{position:relative;margin-top:7px;padding:9px 8px;border-radius:5px;color:#b9c6d6;box-shadow:inset 1px 1px 3px #000d,inset -1px -1px 0 #ffffff12;background:#0f0e12}
.R .row .rk{font:bold 17px Georgia,serif;color:#8a97a8;text-shadow:0 1px 0 #000,0 -1px 0 #ffffff18}.R .row.first .rk{color:#ffe08a;text-shadow:0 0 8px #ffd54a}.R .row .nm{font:15px Georgia,serif;color:#dbe7f5}.R .row .pk{font-weight:bold;color:#e8feff}.R .row .sh{color:#8fa3bb;font-size:10px}
.R .row.open{box-shadow:inset 1px 1px 3px #000d,0 0 0 1px var(--el),0 0 16px #37e6ff44;background:#121117}
.card{grid-column:1/-1;margin-top:8px;padding-top:7px;line-height:1.75;font-size:10.5px;color:#9fb4cf}.card .dim{color:#7f8ea0}.card .cause{color:#e8c8ff}
.R .card{border-top:1px solid #00000099;box-shadow:inset 0 1px 0 #ffffff10}.R .card .chip{margin-left:0}
.R .wl{top:668px}

/* ---------- G: GLASS WITH DEPTH ---------- */
.G .slab,.G .tabs,.G .dive,.G .hatch{background:linear-gradient(140deg,#ffffff2e 0%,#ffffff0c 38%,#7fb8ff10 70%,#ffffff1c 100%);backdrop-filter:blur(9px) saturate(1.7) brightness(1.25);-webkit-backdrop-filter:blur(9px) saturate(1.7) brightness(1.25);border:1px solid #ffffff50}
.G .slab{border-radius:18px;box-shadow:inset 0 1.5px 0 #ffffffc0,inset 0 -14px 22px #5d9eff26,inset 10px 0 18px #ffffff10,0 1px 0 #cfeaff66,0 2px 0 #a8d4ff55,0 3px 0 #86c0ff44,0 4px 0 #6aa8f033,0 5px 0 #548fdc2a,0 22px 34px #000000c0,0 0 30px #5d9eff22}
.G .strip{position:absolute;left:12px;right:12px;top:12px;padding:13px 16px 12px;transform:perspective(700px) rotateX(9deg) rotateY(-4deg);transform-origin:50% 0}
.G .strip .r1{display:flex;align-items:center}.G .strip b{font:600 22px system-ui,sans-serif;color:#fff;text-shadow:0 2px 6px #0008}
.G .chip{margin-left:8px;padding:2px 8px;font-size:10px;color:#eaf6ff;border-radius:10px;background:#ffffff1e;border:1px solid #ffffff44;box-shadow:inset 0 1px 0 #ffffff80}
.G .strip .r2{display:flex;gap:14px;margin-top:8px;font-size:10.5px;color:#d6ecff;text-shadow:0 1px 3px #000a}
.G .gear{width:32px;height:32px;line-height:32px;top:9px;right:10px;text-align:center;border-radius:50%;color:#fff;background:#ffffff22;border:1px solid #ffffff55;box-shadow:inset 0 1px 0 #ffffffb0,0 6px 10px #0008}
.G .dive{position:absolute;left:34px;right:34px;bottom:90px;height:70px;border-radius:35px;text-align:center;background:radial-gradient(120% 140% at 50% 0%,#bdf6ffee 0%,#5fe0ffb0 35%,#1d8fcf90 75%,#0d4f8a90 100%);border:1px solid #e8feffcc;
  box-shadow:inset 0 2px 0 #ffffffee,inset 0 -12px 20px #00306088,inset 0 0 22px #ffffff55,0 1px 0 #bff4ff,0 2px 0 #8fe6ff,0 3px 0 #6fd6ff,0 4px 0 #4fc2f2,0 5px 0 #3aa6dc,0 6px 0 #2a8cc6,0 24px 30px #000c,0 0 44px #37e6ff88;transform:perspective(600px) rotateX(14deg)}
.G .dive span{line-height:70px;font:700 26px system-ui,sans-serif;letter-spacing:5px;color:#012030;text-shadow:0 1px 0 #ffffffcc,0 0 1px #012030;position:relative}
.G .dive::before{content:'';position:absolute;left:18%;right:18%;top:4px;height:11px;border-radius:10px;background:linear-gradient(#ffffffc0,#ffffff00)}
.G .tabs{position:absolute;left:10px;right:10px;bottom:10px;height:58px;display:flex;gap:6px;padding:6px;box-sizing:border-box;border-radius:22px;box-shadow:inset 0 1.5px 0 #ffffffa0,0 2px 0 #a8d4ff44,0 4px 0 #6aa8f02a,0 18px 26px #000b}
.G .tab{flex:1;text-align:center;padding-top:13px;font:500 14px system-ui,sans-serif;color:#cfe6ffb0;border-radius:16px}
.G .tab.on{color:#fff;background:linear-gradient(#ffffff40,#ffffff12);border:1px solid #ffffff66;box-shadow:inset 0 1.5px 0 #ffffffcc,0 2px 0 #a8d4ff66,0 4px 0 #6aa8f044,0 10px 16px #0009;transform:translateY(-4px) perspective(400px) rotateX(10deg)}
.G .hatch{color:#fff;border-radius:16px;box-shadow:inset 0 1px 0 #ffffffb0,0 2px 0 #a8d4ff55,0 3px 0 #6aa8f033,0 10px 16px #000a}
.G .board{position:absolute;left:14px;right:14px;top:128px;padding:14px 12px 14px;font-size:11px;transform:perspective(900px) rotateX(7deg);transform-origin:50% 100%}
.G .board .bh b{font:600 20px system-ui,sans-serif;color:#fff}.G .seg .on{color:#fff;background:#ffffff2a;border:1px solid #ffffff66;border-radius:10px}.G .seg .off{color:#ffffff55}
.G .colh{color:#cfe6ffa0}
.G .row{position:relative;margin-top:8px;padding:9px 8px;border-radius:12px;color:#e2f0ff;background:linear-gradient(140deg,#ffffff1e,#ffffff06);border:1px solid #ffffff36;box-shadow:inset 0 1px 0 #ffffff70,0 2px 0 #8fc6ff2a,0 3px 0 #6aa8f01c,0 8px 12px #0007}
.G .row .rk{font:700 17px system-ui,sans-serif;color:#cfe6ffa0}.G .row.first .rk{color:#ffe28a;text-shadow:0 0 10px #ffd54a}.G .row .nm{font:600 15px system-ui,sans-serif;color:#fff}.G .row .pk{font-weight:bold;color:#fff}.G .row .sh{font-size:10px;color:#cfe6ffb0}
.G .row.open{transform:translateX(-6px) scale(1.035);background:linear-gradient(140deg,#ffffff34,#ffffff10);border-color:#bfe9ff;box-shadow:inset 0 1.5px 0 #ffffffc0,0 2px 0 #a8d4ff66,0 4px 0 #6aa8f044,0 6px 0 #4f86df2a,0 20px 26px #000b,0 0 24px #37e6ff55;z-index:2}
.G .card{color:#d6ecff;border-top:1px solid #ffffff30}.G .card .chip{margin-left:0}
.G .board::after{content:'';position:absolute;left:30%;right:30%;bottom:-150px;height:150px;background:linear-gradient(#37e6ff30,#37e6ff00);filter:blur(6px)}
.G .wl{top:668px}

/* ---------- D: DIEGETIC IN-WORLD ---------- */
.D .strip{position:absolute;left:0;right:0;top:20px;text-align:center;pointer-events:none}
.D .strip .nm{font:600 34px Georgia,serif;letter-spacing:7px;color:#bfe0ff;text-shadow:0 0 6px #5d9eff,0 0 18px #5d9eff,0 0 40px #5d9eff88;opacity:.92}
.D .strip .r1{margin-top:2px;font:12px Georgia,serif;letter-spacing:2px;color:#9fc4e8c0;text-shadow:0 0 6px #5d9eff88}
.D .pips{display:flex;justify-content:center;gap:9px;margin:7px 0 4px}.D .pips i{width:9px;height:9px;transform:rotate(45deg);border:1px solid #5d9eff88;display:inline-block}.D .pips i.on{background:#9fd0ff;box-shadow:0 0 8px #5d9eff,0 0 16px #5d9eff}
.D .strip .r2{font-size:10px;color:#8fb3d8a0;letter-spacing:.5px}
.D .gear{right:16px;top:18px;width:30px;height:24px;line-height:24px;text-align:center;border-radius:50%;font-size:14px;color:#5d9effcc;background:radial-gradient(#5b6370,#22262e);box-shadow:4px 5px 5px #000a}
.D .dive{position:absolute;left:195px;top:${607 - 16}px;transform:translateX(-50%);font:600 22px Georgia,serif;letter-spacing:8px;color:#e8feff;text-shadow:0 0 8px #37e6ff,0 0 20px #37e6ff;opacity:.95}
.D .hatch{font:13px Georgia,serif;letter-spacing:2px;color:#bff3ffd0;text-shadow:0 0 8px #37e6ff}
.dlab{position:absolute;transform:translateX(-50%);font:12px Georgia,serif;letter-spacing:2px;color:#9fc4e8b0;text-shadow:0 0 6px #37e6ff88;white-space:nowrap}
.dback{position:absolute;font:13px Georgia,serif;letter-spacing:2px;color:#bfe0ffc0;text-shadow:0 0 8px #37e6ff}
.dhead{position:absolute;left:0;right:0;top:34px;text-align:center;font:600 24px Georgia,serif;letter-spacing:6px;color:#d8f0ff;text-shadow:0 0 10px #37e6ff,0 0 26px #37e6ff88}
.dhead .seg{display:block;margin-top:6px;font:11px Georgia,serif;letter-spacing:2px}.dhead .seg b{font-weight:normal;color:#bff3ff}.dhead .seg i{font-style:normal;color:#ffffff40}
.drow{position:absolute;left:112px;right:16px;font-family:Georgia,serif}
.drow .rk{position:absolute;left:-112px;width:20px;top:6px;text-align:center;font-size:12px;color:#ffffff60}
.drow .nm{font-size:21px;letter-spacing:3px;color:color-mix(in srgb,var(--el) 55%,white);text-shadow:0 0 8px var(--el),0 0 18px color-mix(in srgb,var(--el) 50%,transparent);opacity:.9}
.drow .st{margin-top:3px;font:11px ui-monospace,monospace;color:#cfe9efb0}.drow .st span{color:#cfe9ef80}
.drow:first-of-type .nm{font-size:24px}
.drow.open .nm{opacity:1;text-shadow:0 0 8px var(--el),0 0 20px var(--el),0 0 36px var(--el)}
.D .card{margin-top:6px;padding:6px 0 0 10px;border-left:1px solid #37e6ff66;color:#cfe9efc0;text-shadow:0 0 6px #37e6ff55}.D .card .chip{font:11px Georgia,serif;letter-spacing:2px;color:#e8feff}
.D .wl{top:740px}`
const VIEWS: [string, string][] = [['nest', 'Nest: 1 awake + 2 asleep + hatch spot (a fall)'], ['memorial', 'Memorial: board of the fallen, ranked, one open'], ['close', 'Close-up: top strip + Dive + tabs'], ['wheel', 'Wheel tab placeholder']]
const OPTS: [Sty, string][] = [
  ['R', 'R  CARVED STONE / RELIEF: every panel and button is a slab cut from dark stone (grain, chipped bevel lit top-left, dark lip bottom-right). The awake serpent\'s element lights the edges and fills the carved letters (water = blue). Dive is a raised stone with a glowing inlaid groove; tabs are stone keys, the active one pressed in. The Memorial board is a stele standing on the stones.'],
  ['G', 'G  GLASS WITH DEPTH: thick glass slabs over the nest (the coils blur + brighten through them, stacked edge = slab thickness, long drop shadows). Each slab tilts a few degrees (parallax: follows the pointer / phone tilt in the real build). Dive is a lit glass lozenge with water in it. The Memorial is a stack of glass rows rising off the stones; the open one lifts toward you.'],
  ['D', 'D  DIEGETIC IN-WORLD: no panels. The name and sheds are written in light on the nest floor; Dive IS a pool opening in the floor; the Wheel tab is a wheel cut into the floor and the Memorial tab is the stones themselves (tap = the camera turns there). Memorial: the camera comes close to the five stones, each fallen name lit on the floor beside its stone in rank order; the open one glows and spills its card.'],
]
const html = `<html><head><style>${css}</style></head><body>
<h1>M544 VORANYX HOME SCREEN STYLES (12-11) &middot; layout A (top-down pool) &middot; portrait 390x844 &middot; LOOK PROTO, not wired</h1>
<div class=note>Serpents = the game's own serpent-draw.ts (default skin), same nest in all three. Ossel water (awake, 3 sheds), Tamsk storm (asleep, light-cracks = near a shed), Vell earth (asleep); the dimmed scorch + four seed motes = the hatch spot where Fenn (mana) fell. Note: with Alex's 3 live slots the hatch spot would replace one sleeper; shown here as briefed.</div>
<div class=note>Memorial = a leaderboard of YOUR fallen, ranked by peak length, then sheds (Fenn and Ithe tie at 512: Fenn's 3 sheds put it above Ithe's 2). Fenn's card is open. A global board joins later with the live arena (the greyed second segment marks where).</div>
<div class=note>Words: signed LINES only (dive, hatch, sheds n / 5, peak length, legacy, stage, how it fell + causes, time alive, runs survived, hatched / fell, node names) except <span style="color:#ff9b5a">[lark]</span>: Nest / Wheel / Memorial (tab names and the board heading), yours / all (board segment). Names are sample player-typed names.</div>
${OPTS.map(([o, d]) => `<div class=opt><div class=oh>${d}</div><div class=frs>${VIEWS.map(([v, cap]) => `<div class=col><div class=cap>${o} &middot; ${cap}</div>${frame(o, v)}</div>`).join('')}</div></div>`).join('')}
<script>window.__rows=${JSON.stringify(FALLEN.map(f => ({ el: f.el })))};window.__rowY=${JSON.stringify(ROW_Y)}</script>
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
