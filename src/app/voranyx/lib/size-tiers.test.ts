// M556 s1: the size tiers by length (1k / 2k / 3k+) + their draw. Run: npx tsx src/app/voranyx/lib/size-tiers.test.ts
import { sizeTier, tierFeatures, TIER_AT, STACK_MAX, type SizeTier } from './size-tiers'
import { drawSerpent } from './serpent-draw'
import { ELEM_COLOR, SKINS } from './serpent'
import { previewLook } from './stage-looks'

let pass = 0, fail = 0
const ok = (name: string, c: boolean) => { if (c) pass++; else { fail++; console.log('FAIL', name) } }

// the thresholds
ok('below 1k: no tier (the draw is unchanged)', sizeTier(0) === null && sizeTier(500) === null && sizeTier(999) === null && sizeTier(999.99) === null)
ok('null / undefined / NaN: no tier', sizeTier(null) === null && sizeTier(undefined) === null && sizeTier(NaN) === null)
ok('1000 = tier 1', sizeTier(1000)?.tier === 1 && sizeTier(1999)?.tier === 1)
ok('2000 = tier 2', sizeTier(2000)?.tier === 2 && sizeTier(2999)?.tier === 2)
ok('3000 = tier 3', sizeTier(3000)?.tier === 3 && sizeTier(9000)?.tier === 3)
ok('TIER_AT is 1k/2k/3k', TIER_AT.join() === '1000,2000,3000')
// the big-worm features
ok('aura + trail only from 2k', !sizeTier(1500)!.aura && !sizeTier(1500)!.trail && sizeTier(2000)!.aura > 0 && sizeTier(2000)!.trail > 0)
ok('stacked crest only from 3k', sizeTier(2999)!.stack === 0 && sizeTier(3000)!.stack === 2)
ok('the stack grows with length past 3k (you grow toward the Ancient)', sizeTier(3499)!.stack === 2 && sizeTier(3500)!.stack === 3 && sizeTier(4000)!.stack === 4)
ok(`the stack caps at ${STACK_MAX} (the Ancient wears 16)`, sizeTier(1e6)!.stack === STACK_MAX && STACK_MAX < 16)
// each tier keeps every feature of the one before and adds one (Alex: the longer, the cooler)
{
  const at = [1000, 2000, 3000].map((m) => sizeTier(m)!)
  const keys: (keyof SizeTier)[] = ['glow', 'sheen', 'crestAdd', 'crestLen', 'aura', 'trail', 'core', 'stack', 'tailRays']
  for (let i = 1; i < at.length; i++) {
    ok(`tier ${i + 1} >= tier ${i} on every feature`, keys.every((k) => (at[i][k] as number) >= (at[i - 1][k] as number)))
    ok(`tier ${i + 1} adds a feature over tier ${i}`, tierFeatures(at[i]).filter((f) => !f.startsWith('tier') && !f.startsWith('crest')).length > tierFeatures(at[i - 1]).filter((f) => !f.startsWith('tier') && !f.startsWith('crest')).length)
  }
}

// the draw: a recording canvas (every call + args, every colour set)
function recCtx() {
  const calls: string[] = []
  const grad = { addColorStop: (o: number, c: string) => calls.push(`stop:${o}:${c}`) }
  const ctx = new Proxy({} as Record<string, unknown>, {
    get(_t, k) {
      if (k === 'createLinearGradient' || k === 'createRadialGradient') return (...a: unknown[]) => { calls.push(`${String(k)}(${a.join()})`); return grad }
      return (...a: unknown[]) => { calls.push(`${String(k)}(${a.map((v) => typeof v === 'number' ? v.toFixed(3) : String(v)).join()})`) }
    },
    set(_t, k, v) { calls.push(`${String(k)}=${typeof v === 'number' ? v.toFixed(3) : String(v)}`); return true },
  })
  return { ctx: ctx as unknown as CanvasRenderingContext2D, calls }
}
const pts: number[] = []; for (let i = 0; i < 60; i++) pts.push(600 - i * 8, 300 + Math.sin(i * 0.3) * 20, 12 - i * 0.08)
const base = { pts, angle: 0, element: 'water' as const, skin: SKINS.default, isPlayer: false, hot: false, t: 1, cw: 800, ch: 600 }
const draw = (size: SizeTier | null | undefined, extra: Record<string, unknown> = {}) => {
  const r = recCtx(), feats: string[] = []
  drawSerpent(r.ctx, { ...base, ...(size !== undefined ? { size, feats } : {}), ...extra })
  return { calls: r.calls, feats }
}
{
  const none = draw(undefined), nul = draw(null)
  ok('size null = the draw with no size (byte-identical calls)', JSON.stringify(none.calls) === JSON.stringify(nul.calls) && nul.feats.length === 0)
  const look = previewLook('storm', 4, 'storm-earth', 3)
  ok('size null with a stage look = no size', JSON.stringify(draw(undefined, { look }).calls) === JSON.stringify(draw(null, { look }).calls))
  ok('999 draws like no tier, 1000 differs (the threshold shows)', JSON.stringify(draw(sizeTier(999)).calls) === JSON.stringify(none.calls) && JSON.stringify(draw(sizeTier(1000)).calls) !== JSON.stringify(none.calls))
  for (const m of [1000, 2000, 3000, 4000]) {
    const s = sizeTier(m)!, d = draw(s)
    ok(`${m}: draws every feature of its tier (${d.feats.join(' ')})`, tierFeatures(s).every((f) => d.feats.includes(f)) && d.feats.length === tierFeatures(s).length)
  }
  ok('3000 vs 4000: the crest stacks more rims', draw(sizeTier(4000)).calls.filter((c) => c.startsWith('scale(')).length > draw(sizeTier(3000)).calls.filter((c) => c.startsWith('scale(')).length)
  // guards: no colour bands by size (a tier only ever uses the serpent's own colour, white light or the dark edge)
  const water = [1, 3, 5].map((i) => parseInt(ELEM_COLOR.water.slice(i, i + 2), 16))
  const isOwn = (c: string) => {
    const m = c.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/) ?? (/^#[0-9a-f]{6}$/i.test(c) ? [c, ...[1, 3, 5].map((i) => String(parseInt(c.slice(i, i + 2), 16)))] : null)
    if (!m) return false
    const v = m.slice(1, 4).map(Number)
    // s2: no dark edge / white light any more (the stacked rims' grey rays): a lightened own colour only
    for (let k = 0; k <= 1; k += 0.01) if (Math.hypot(...v.map((x, i) => x - (water[i] + (255 - water[i]) * k))) < 6) return true // a lightened water
    return false
  }
  const colsOf = (c: string[]) => new Set(c.filter((x) => x.startsWith('fillStyle=') || x.startsWith('strokeStyle=')).map((x) => x.slice(x.indexOf('=') + 1)))
  const plain = colsOf(none.calls)
  const added = [...colsOf(draw(sizeTier(5000)).calls)].filter((c) => !plain.has(c))
  ok(`a tier adds only the serpent's own colour (${added.join(' ')})`, added.length > 0 && added.every(isOwn))
  // guards: the eyes are untouched (no lid / peek), and nothing a tier adds breathes (no pulse) once the trail is off
  const eyeCalls = (c: string[]) => c.filter((x) => x.startsWith('ellipse(') || x === 'strokeStyle=rgba(240,232,255,0.9)').join('|') // the slit pupils + a lid's lash line
  ok('the eyes draw the same at every tier (no peek)', [1000, 2000, 3000, 5000].every((m) => eyeCalls(draw(sizeTier(m)).calls) === eyeCalls(none.calls)))
  const at = (m: number, t: number) => draw(sizeTier(m), { t, tail: false }).calls
  ok('no tier feature pulses with time (tail off = no trail)', [1000, 2000, 3000, 5000].every((m) => JSON.stringify(at(m, 1)) === JSON.stringify(at(m, 2.37))))
  ok('the trail moves with time (motes drift)', JSON.stringify(draw(sizeTier(2000), { t: 1 }).calls) !== JSON.stringify(draw(sizeTier(2000), { t: 2.37 }).calls))
  // cost: plain strokes only, no blur added by a tier (many rivals can be big)
  const blurs = (c: string[]) => c.filter((x) => x.startsWith('shadowBlur=') && x !== 'shadowBlur=0.000').length
  // M556 s2 look nits: the tier halo has ROUND ends (a butt cap drew a hard rectangle past the head + the tail), on a short
  // body (its own glow stroke) and a long one (the body's halo stroke); the stacked rims are the crest's own colour only
  {
    const roundStrokes = (c: string[]) => c.filter((x, i) => x === 'lineCap=round' && c[i + 1] === 'stroke()').length
    const longPts: number[] = []; for (let i = 0; i < 200; i++) longPts.push(700 - i * 2, 300 + Math.sin(i * 0.1) * 30, 14 - i * 0.03)
    ok('short body: the tier glow stroke has round ends', roundStrokes(draw(sizeTier(1000)).calls) > roundStrokes(none.calls))
    ok('long body: the tiered halo stroke has round ends', roundStrokes(draw(sizeTier(1000), { pts: longPts }).calls) > roundStrokes(draw(undefined, { pts: longPts }).calls))
    const grey = (c: string[]) => c.filter((x) => x === 'strokeStyle=rgba(4,4,10,0.6)' || x === 'strokeStyle=rgba(232,248,255,0.9)').length
    ok('stacked rims: no dark outline / white edge (the grey rays), own colour only', grey(draw(sizeTier(5000)).calls) === grey(draw(sizeTier(2000)).calls))
  }
  // M556 s3: the aura is smooth: plain strokes along the spine (no chain of radial-gradient disks, which read scalloped),
  // round ends + joins, bounded to the front AURA_BEADS however long the body is
  {
    const longPts: number[] = []; for (let i = 0; i < 300; i++) longPts.push(700 - i * 2, 300 + Math.sin(i * 0.1) * 30, 14 - i * 0.03)
    const a2 = draw(sizeTier(2000), { pts: longPts }).calls, a1 = draw(sizeTier(1500), { pts: longPts }).calls
    const radial = (c: string[]) => c.filter((x) => x.startsWith('createRadialGradient')).length
    const arcs = (c: string[]) => c.filter((x) => x.startsWith('arc(')).length
    ok('aura: no radial-gradient disks (smooth, not scalloped)', radial(a2) === radial(a1) && arcs(a2) - arcs(a1) <= 40)
    const w = (k: number) => `lineWidth=${(28 * k).toFixed(3)}`
    const seg = (c: string[], k: number) => { const j = c.indexOf(w(k)); if (j < 0) return -1; let b = j; while (b > 0 && c[b] !== 'beginPath()') b--; return c.slice(b, j).filter((x) => x.startsWith('lineTo(')).length }
    const s1 = seg(a2, 4.6), s2 = seg(a2, 3.6), s3 = seg(a2, 2.8)
    ok(`aura: three nested strokes, front 60 / 40 / 20 beads (${s1} / ${s2} / ${s3} segments every 3rd bead)`, s1 === 20 && s2 === 14 && s3 === 7)
    const at = (k: number) => a2.lastIndexOf('lineCap=round', a2.indexOf(w(k))) > a2.lastIndexOf('lineCap=butt', a2.indexOf(w(k))) && a2.lastIndexOf('lineJoin=round', a2.indexOf(w(k))) > a2.lastIndexOf('lineJoin=bevel', a2.indexOf(w(k)))
    ok('aura: round ends + round joins (no hard edge at the head, no notch at a bend)', at(4.6) && at(3.6) && at(2.8))
  }
  ok('a tier adds no blur', [1000, 2000, 3000, 5000].every((m) => blurs(draw(sizeTier(m)).calls) === blurs(none.calls)))
  // per-bead cost: on a long body (every big worm in a run: > 120 beads) what a tier adds that grows with the body is the
  // sheen + the core, one call per bead each; the aura lights only the front 90 beads, the glow brightens the body's own
  // halo, the stacked crest + the trail are per head: a fixed cost per serpent however long it is
  {
    const body = (n: number) => { const q: number[] = []; for (let i = 0; i < n; i++) q.push(700 - i * 2, 300 + Math.sin(i * 0.1) * 30, 14 - i * (6 / n)); return q }
    const extra = (p: number[]) => { const a = recCtx(), b = recCtx(); drawSerpent(a.ctx, { ...base, pts: p, tail: false }); drawSerpent(b.ctx, { ...base, pts: p, tail: false, size: sizeTier(1e6) }); return b.calls.length - a.calls.length } // tail off: the trail's motes cull by screen
    const e200 = extra(body(200)), e400 = extra(body(400))
    ok(`a long body: tier 3 costs 1 call per bead (s2: the sheen rides in the core stroke; 200 more beads add ${e400 - e200}), the rest is fixed per serpent (${e200} at 200 beads)`, e400 - e200 >= 200 - 4 && e400 - e200 <= 200 + 4)
    // the glow: no extra stroke on a long body, its own halo stroke (same width) brightens
    const big = body(200), a = recCtx(), b = recCtx(), sz = sizeTier(2000)!
    drawSerpent(a.ctx, { ...base, pts: big }); drawSerpent(b.ctx, { ...base, pts: big, size: sz })
    const bw = 28, at = (c: string[], w: number) => { const k = c.indexOf(`lineWidth=${(w).toFixed(3)}`); return k > 0 ? c[k - 1] : '' }
    ok(`a long body: the halo keeps its width and brightens to the tier glow (${at(a.calls, bw * 1.7)} -> ${at(b.calls, bw * 1.7)})`,
      at(a.calls, bw * 1.7) === 'globalAlpha=0.140' && at(b.calls, bw * 1.7) === `globalAlpha=${(0.12 * sz.glow).toFixed(3)}`)
  }


}

console.log(`size-tiers: ${pass} passed, ${fail} failed`)
if (fail) process.exit(1)
