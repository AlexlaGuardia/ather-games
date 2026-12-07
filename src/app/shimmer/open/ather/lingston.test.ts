// lingston.ts (BETA M383 s1: Lingston = the ATC's garden at spot 2). Run: npx tsx src/app/shimmer/open/ather/lingston.test.ts
import { readFileSync } from 'node:fs'
import { ATC, ATC_HALF, LINGSTON, SQUARE_HALF, LINGSTON_CLEARING, COUNTER, ATTENDANT_Z, BENJI, BENJI_X, WEND, WEND_X, WEND_Z, COUNTER_X, ATTENDANTS, inATC, onLingston, attendantAt, attendantSpots, toWorld, toLocal, keptLanterns, keptPoints, clockHands, atcWorld, frontageLots, CLOCKTOWER } from './lingston'
import { counterName, HALL_TALK } from './exchange-hall-lines'
import { rollSections, startRule, freshMap } from './spread-map'
import { GAME_DAY_MS } from './nodes'
import { parseWilds } from './wilds'
import { tileOf, TILE_M } from './wilds-world'
let pass = 0
const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }
const d = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z)

// 1. SPOT 2 (Alex 12-03): Brambledelve's three roads, (-1700, -1260)
ok(ATC.x === -1700 && ATC.z === -1260, `the ATC's Green stands at spot 2 (${ATC.x}, ${ATC.z})`)
ok(Math.abs(d(LINGSTON, ATC) - 30) < 1e-9 && inATC(LINGSTON.x, LINGSTON.z), 'the market square stands 30 m behind the Green, inside the 300 m square')
// front (local +z) faces back toward spawn
const front = atcWorld(0, 10); ok(Math.hypot(front.x, front.z) < Math.hypot(ATC.x, ATC.z), 'the Green faces spawn (its landing side is nearer spawn)')

// 2. ON LAND: the real tile under it (public/open/wilds, the same parse the page streams)
{
  const B = 'public/open/wilds', idx = JSON.parse(readFileSync(`${B}/tiles.json`, 'utf8'))
  const { tx, ty } = tileOf(ATC.x, ATC.z), t = idx.tiles.find((e: { tx: number; ty: number }) => e.tx === tx && e.ty === ty)
  ok(!!t, `a Wilds tile stands under the ATC (${tx},${ty})`)
  if (t) {
    const meta = JSON.parse(readFileSync(`${B}/${t.name}.json`, 'utf8'))
    const W = parseWilds(meta, new Int16Array(readFileSync(`${B}/${t.name}.bin`).buffer.slice(0)), new Uint8Array(readFileSync(`${B}/${t.name}.biome`)), (() => 'meadows') as never, undefined, true)
    const H = (x: number, z: number) => { const a = tileOf(x, z); return a.tx === tx && a.ty === ty ? W.heightAt(x - tx * TILE_M, z - ty * TILE_M) : NaN }
    ok(H(ATC.x, ATC.z) > meta.waterY + 1, `the Green is dry land (${H(ATC.x, ATC.z).toFixed(1)} m over water ${meta.waterY})`)
    ok(H(LINGSTON.x, LINGSTON.z) > meta.waterY + 1, 'the market square is dry land')
    let wet = 0, n = 0
    for (let i = -ATC_HALF; i <= ATC_HALF; i += 10) for (let j = -ATC_HALF; j <= ATC_HALF; j += 10) { const w = atcWorld(i, j), h = H(w.x, w.z); if (Number.isNaN(h)) continue; n++; if (h < meta.waterY + 0.3) wet++ }
    ok(n > 700 && wet / n < 0.15, `the 300 m square is land (${wet}/${n} samples wet)`)
  }
}

// 3. THE 300 m SQUARE (Alex: "the center green just in a 300m grid" = a keeper's plot, 15 x 20 m)
ok(ATC_HALF * 2 === 300, 'Lingston is 300 m a side')
ok(inATC(ATC.x, ATC.z) && inATC(atcWorld(149, -149).x, atcWorld(149, -149).z) && !inATC(atcWorld(151, 0).x, atcWorld(151, 0).z) && !inATC(atcWorld(0, -152).x, atcWorld(0, -152).z), 'inATC = the rotated 300 m square, edges exact')
ok(onLingston(atcWorld(120, 120).x, atcWorld(120, 120).z) && !onLingston(atcWorld(0, 200).x, atcWorld(0, 200).z), 'the HUD names Lingston over the whole square, not past it')
const lan = keptLanterns()
ok(lan.length === 40 && lan.every(p => Math.max(Math.abs(p.x), Math.abs(p.z)) === ATC_HALF), `40 always-lit lanterns ring the 300 m edge (${lan.length})`)
ok(new Set(lan.map(p => `${p.x},${p.z}`)).size === lan.length, 'no lantern stands twice')
for (const [n, p] of [['tower', toWorld(CLOCKTOWER.x, CLOCKTOWER.z)], ...frontageLots().map(l => [l.id, l] as const), ['square corner', toWorld(SQUARE_HALF, -SQUARE_HALF)]] as const)
  ok(inATC(p.x, p.z) && d(p, LINGSTON_CLEARING) < LINGSTON_CLEARING.r, `${n} stands inside the square and the tree clearing`)
ok(d(atcWorld(0, 11), LINGSTON_CLEARING) < LINGSTON_CLEARING.r - 3 && d(atcWorld(11, 0), LINGSTON_CLEARING) < LINGSTON_CLEARING.r - 3, "the Green's kerb is inside the tree clearing")

// 4. BENJI AT HIS COUNTER, AND THE COUNTER OPENS THE EXCHANGE (page: E at attendantAt >= 0 -> the hall talk -> the Exchange)
ok(BENJI === ATTENDANTS && COUNTER_X[BENJI] === BENJI_X, 'Benji is counter spot 3, after the three attendants')
// M385 s5: Wend joined as spot 4 (he stands 1.2 m off Benji by design, so the 1.6 m spacing is asserted on the other four only)
ok(WEND === ATTENDANTS + 1 && COUNTER_X.length === ATTENDANTS + 2 && COUNTER_X[WEND] === WEND_X, 'Wend is counter spot 4, after Benji')
const xs = COUNTER_X.slice(0, WEND).sort((a, b) => a - b); ok(xs.every((x, i) => i === 0 || x - xs[i - 1] > 1.6) && COUNTER_X.every(x => Math.abs(x) < COUNTER.half - 0.6), 'the four stand apart, all five behind the counter')
{
  const atWend = toWorld(WEND_X, COUNTER.z + 1.4)
  ok(attendantAt(atWend.x, atWend.z) === WEND, `E in front of Wend speaks to Wend (${attendantAt(atWend.x, atWend.z)})`)
  ok(counterName(WEND) === 'Wend', 'the prompt names Wend')
  // nearer Benji -> Benji, nearer Wend -> Wend, never both: the switch sits at the midpoint between them
  const mid = (BENJI_X + WEND_X) / 2, a = toWorld(mid - 0.1, COUNTER.z + 1), b = toWorld(mid + 0.1, COUNTER.z + 1)
  ok(attendantAt(a.x, a.z) === BENJI && attendantAt(b.x, b.z) === WEND, 'the prompt flips Benji -> Wend at the midpoint')
  const ws = attendantSpots()[WEND], wl = toLocal(ws.x, ws.z); ok(Math.abs(wl.x - WEND_X) < 1e-9 && Math.abs(wl.z - WEND_Z) < 1e-9, "Wend's talk bubble stands at his spot")
}
const atBenji = toWorld(BENJI_X, COUNTER.z + 1.4)
ok(attendantAt(atBenji.x, atBenji.z) === BENJI, `E in front of Benji speaks to Benji (${attendantAt(atBenji.x, atBenji.z)})`)
ok(counterName(BENJI) === 'Benji' && counterName(0) === HALL_TALK.name, 'the prompt names Benji; the attendants keep their plate')
const sp = attendantSpots()[BENJI]; const ls = toLocal(sp.x, sp.z); ok(Math.abs(ls.x - BENJI_X) < 1e-9 && Math.abs(ls.z - ATTENDANT_Z) < 1e-9, "Benji's talk bubble stands at his spot")
for (let i = 0; i < ATTENDANTS; i++) { const p = toWorld(COUNTER_X[i], COUNTER.z + 1.4); ok(attendantAt(p.x, p.z) === i, `attendant ${i} still answers at the counter`) }
const behind = toWorld(BENJI_X, COUNTER.z - 1); ok(attendantAt(behind.x, behind.z) === -1, 'nobody answers from behind the counter')

// 5. KEPT THROUGH THE PURGE: the spread never takes Lingston's zone back (page.tsx catchUp: keptPoints -> rollSections' exempt)
{
  const zoneOf = (p: { x: number; z: number }) => `z${Math.floor(p.x / 250)}_${Math.floor(p.z / 250)}`   // zones a fifth the size of the real ones: the square straddles several
  const kept = new Set(keptPoints().map(zoneOf))
  ok(keptPoints().every(p => inATC(p.x, p.z) || Math.max(Math.abs(toLocal(p.x, p.z, ATC).x), Math.abs(toLocal(p.x, p.z, ATC).z)) <= ATC_HALF + 1e-6), 'the kept points are the Green + the square\'s corners')
  for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, 0], [0.5, -0.3]]) { const w = atcWorld(i * ATC_HALF * 0.999, j * ATC_HALF * 0.999); ok(kept.has(zoneOf(w)), `ground at (${i},${j}) of the square is in a kept zone`) }
  const run = (exempt: Set<string>) => {
    let m = startRule({ ...freshMap(), seen: Object.fromEntries([...kept].map(k => [k, 0])) }, { now: 0, seed: 7 }), clean = [...kept], turned = 0
    for (let day = 1; day < 4000 && clean.length; day += 3) { const r = rollSections(m, clean, exempt, day * GAME_DAY_MS); m = r.m; clean = r.clean; turned += r.turned.length }
    return turned
  }
  ok(run(kept) === 0, 'over 4000 game days the grey never takes Lingston back')
  ok(run(new Set()) > 0, 'control: without the exemption the same zones DO turn (the guard is live)')
}
{ const src = readFileSync('src/app/shimmer/open/ather/page.tsx', 'utf8'); ok(/\.\.\.keptPoints\(\)\]\.map\(k => ownerAt/.test(src) && /rollCreep\(zs, liveCities\(\), m\.wilds, now, exempt\)/.test(src), 'the page feeds keptPoints to the creep\'s exempt (M445 s2: the creep replaced the spread roll + neglect)') }

// 6. THE CLOCK RUNS (Magii 583a95c): the hands keep the open world's day
const h0 = clockHands(0), h1 = clockHands(GAME_DAY_MS / 48), h2 = clockHands(GAME_DAY_MS / 2)
ok(h0.hour === 0 && h0.minute === 0, 'midnight: both hands at 12')
ok(Math.abs(h1.minute - Math.PI) < 1e-9 && Math.abs(h1.hour - Math.PI / 12) < 1e-9, 'half an hour on: minute at 6, hour hand moved a 24th')
ok(Math.abs(h2.hour) < 1e-9 && Math.abs(h2.minute) < 1e-9, 'noon: both at 12 again (a 12-hour dial)')
ok(clockHands(-1).minute > 0, 'times before the epoch still read')

console.log(`${pass} pass, ${fails.length} fail`)
if (fails.length) { for (const f of fails) console.log('  FAIL', f); process.exit(1) }
