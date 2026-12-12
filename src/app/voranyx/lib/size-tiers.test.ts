// M556 s1: the size tiers by length (1k / 2k / 3k+) + their draw. Run: npx tsx src/app/voranyx/lib/size-tiers.test.ts
import { sizeTier, tierFeatures, TIER_AT, STACK_MAX, type SizeTier } from './size-tiers'
import { drawSerpent, HALO_W, HALO_K, HALO_OPT, HALO_SETS } from './serpent-draw'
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
  const colsOf = (c: string[]) => new Set([...c.filter((x) => (x.startsWith('fillStyle=') || x.startsWith('strokeStyle=')) && x !== 'fillStyle=[object Object]').map((x) => x.slice(x.indexOf('=') + 1)), ...c.filter((x) => x.startsWith('stop:')).map((x) => x.slice(x.indexOf(':', 5) + 1).replace(/^rgba\((\d+,\d+,\d+),[\d.]+\)$/, 'rgb($1)'))]) // s4: the aura's gradient stops count as colours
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
    // s4 (replaces 'the tier glow stroke has round ends'): a short body's tier glow is a soft gradient falloff along the
    // whole body (every 3rd bead), no hard-edged wide stroke at all (it read as a slab on the sheet)
    const g1 = draw(sizeTier(1000)).calls, rad = (c: string[]) => c.filter((x) => x.startsWith('createRadialGradient')).length
    const wideS = (c: string[]) => c.filter((x) => x.startsWith('lineWidth=') && +x.split('=')[1] > 24 * 1.8).length
    ok(`short body: the tier glow is a soft gradient along the whole body (${g1.filter((x) => x.startsWith('fillRect(')).length} stamps), no wide stroke`,
      rad(g1) === rad(none.calls) + 1 && g1.filter((x) => x.startsWith('fillRect(')).length === 20 && wideS(g1) === wideS(none.calls))
    ok('long body: the tiered halo stroke has round ends', roundStrokes(draw(sizeTier(1000), { pts: longPts }).calls) > roundStrokes(draw(undefined, { pts: longPts }).calls))
    const grey = (c: string[]) => c.filter((x) => x === 'strokeStyle=rgba(4,4,10,0.6)' || x === 'strokeStyle=rgba(232,248,255,0.9)').length
    ok('stacked rims: no dark outline / white edge (the grey rays), own colour only', grey(draw(sizeTier(5000)).calls) === grey(draw(sizeTier(2000)).calls))
  }
  // M556 s4 (replaces the s3 nested-stroke asserts; review: the strokes read as hard-edged stacked slabs): the aura is a
  // SOFT falloff: one radial gradient in the serpent's own colour that reaches alpha 0 at its edge, stamped along the
  // front AURA_BEADS (every 4th bead), each stamp fainter tailward; no wide aura strokes (no contour edge) at all
  {
    const longPts: number[] = []; for (let i = 0; i < 300; i++) longPts.push(700 - i * 2, 300 + Math.sin(i * 0.1) * 30, 14 - i * 0.03)
    const a2 = draw(sizeTier(2000), { pts: longPts }).calls, a1 = draw(sizeTier(1500), { pts: longPts }).calls
    const radial = (c: string[]) => c.filter((x) => x.startsWith('createRadialGradient')).length
    ok('aura: one radial gradient per serpent (the soft falloff)', radial(a2) === radial(a1) + 1)
    const g0 = a2.findIndex((x) => x.startsWith('createRadialGradient')), stops = a2.slice(g0 + 1).filter((x) => x.startsWith('stop:')).slice(0, 5)
    const sa = stops.map((x) => +x.slice(x.lastIndexOf(',') + 1, -1)), so = stops.map((x) => +x.split(':')[1])
    ok(`aura: the falloff fades smoothly to 0 at its edge (${sa.join(' ')})`, so[0] === 0 && so[so.length - 1] === 1 && sa[sa.length - 1] === 0 && sa.every((v, i) => i === 0 || v < sa[i - 1]) && stops.length >= 4)
    const rect = (c: string[]) => c.filter((x) => x.startsWith('fillRect(')).length
    ok(`aura: stamped on every 4th of the front 36 beads (${rect(a2) - rect(a1)} stamps), not the whole body`, rect(a2) - rect(a1) === 10)
    const al = a2.filter((x, i) => x.startsWith('globalAlpha=') && a2[i + 1]?.startsWith('fillRect(')).map((x) => +x.split('=')[1])
    ok(`aura: each stamp fainter tailward (${al[0]} -> ${al[al.length - 1]})`, al.length === 10 && al.every((v, i) => i === 0 || v < al[i - 1]) && al[al.length - 1] < al[0] * 0.05)
    const bw = 28, wide = (c: string[]) => c.filter((x) => x.startsWith('lineWidth=') && +x.split('=')[1] > bw * 2.7).length
    ok('aura: no wide nested strokes (their edges read as slabs)', wide(a2) === wide(a1))
    const R = (m: number) => { const c = draw(sizeTier(m), { pts: longPts }).calls.find((x) => x.startsWith('createRadialGradient'))!; return +c.slice(0, -1).split(',').pop()! / bw }
    ok(`aura: narrower from 3k (reach ${R(2000).toFixed(2)} -> ${R(3000).toFixed(2)} -> ${R(5000).toFixed(2)} body widths)`, R(3000) < R(2000) && R(5000) <= R(3000) && R(3000) <= 1.25 && R(2000) <= 1.5)
    const off = draw(sizeTier(2000), { pts: longPts.map((v, i) => i % 3 === 0 ? v + 5000 : v) }).calls
    ok('aura: off-screen stamps are skipped', rect(off) <= rect(a2) - 10)
  }
  // s4 (review: 5000 barely stepped up from 4000 but for the crest): past 3k the tier-3 features keep growing to the cap
  {
    const t3 = sizeTier(3000)!, t4 = sizeTier(4000)!, t5 = sizeTier(5000)!
    const grows = (k: keyof SizeTier) => (t5[k] as number) > (t4[k] as number) && (t4[k] as number) > (t3[k] as number)
    ok(`3k -> 4k -> 5k: the core, crest length, motes + tail rays all step up (core ${t3.core}/${t4.core}/${t5.core}, rays ${t3.tailRays}/${t4.tailRays}/${t5.tailRays})`,
      grows('core') && grows('crestLen') && grows('trail') && grows('tailRays') && grows('stack'))
    ok('the growth stops at the 5000 cap (9000 = 5000 but for the stack)', ['core', 'crestLen', 'trail', 'tailRays', 'aura', 'auraR'].every((k) => sizeTier(9000)![k as keyof SizeTier] === t5[k as keyof SizeTier]))
    ok('the aura only brightens a little past 3k (no wider)', t5.aura <= 1.25 && t5.auraR === t3.auraR)
    const coreW = (m: number) => { const c = draw(sizeTier(m)).calls; const k = c.findIndex((x, i) => x.startsWith('strokeStyle=') && c[i + 2]?.startsWith('lineWidth=') && c[i + 1] === `globalAlpha=${(1 - (1 - sizeTier(m)!.core) * (1 - sizeTier(m)!.sheen)).toFixed(3)}`); return k < 0 ? -1 : +c[k + 2].split('=')[1] }
    ok(`5000 draws a wider core than 4000 (${coreW(4000)} -> ${coreW(5000)} px)`, coreW(4000) > 0 && coreW(5000) > coreW(4000))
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
    // s5: softHalo (the life game) = the halo as HALO_W nested round strokes, widest first, each HALO_K of its alpha:
    // the light ramps to 0 past the old edge instead of a hard band; no blur; unset = the old single stroke
    for (const [nm, s] of [['no tier', undefined], ['2000', sz]] as const) {
      const h = recCtx(), o = recCtx()
      drawSerpent(h.ctx, { ...base, pts: big, ...(s ? { size: s } : {}), softHalo: true }); drawSerpent(o.ctx, { ...base, pts: big, ...(s ? { size: s } : {}) })
      const ha = s ? 0.12 * s.glow : 0.14
      const ws = h.calls.flatMap((c, i) => c.startsWith('lineWidth=') && h.calls[i + 1] === 'stroke()' && +c.split('=')[1] > bw * 1.05 && +c.split('=')[1] <= bw * 2.1 ? [+c.split('=')[1]] : [])
      const k0 = h.calls.indexOf(`lineWidth=${(bw * HALO_W[0]).toFixed(3)}`)
      const cum = 1 - (1 - ha * HALO_K) ** HALO_W.length
      ok(`softHalo ${nm}: ${HALO_W.length} nested halo strokes widest first, fading past the old 1.7 bw edge (${ws.map((w) => (w / bw).toFixed(2)).join(' ')} bw), each ${(ha * HALO_K).toFixed(3)} alpha, round caps`,
        ws.length === HALO_W.length && ws.every((w, i) => Math.abs(w - bw * HALO_W[i]) < 0.01 && (i === 0 || w < ws[i - 1])) && HALO_W[0] > 1.7 && HALO_W[HALO_W.length - 1] > 1 &&
        h.calls.slice(0, k0).reverse().find((c) => c.startsWith('globalAlpha=')) === `globalAlpha=${(ha * HALO_K).toFixed(3)}` &&
        h.calls.slice(0, k0).reverse().find((c) => c.startsWith('lineCap=')) === 'lineCap=round')
      ok(`softHalo ${nm}: the light at the body's edge stays about the old band's (${cum.toFixed(3)} vs ${ha.toFixed(3)}), never a hard step: the outer ring is <= 30% of it`,
        cum >= ha * 0.9 && cum <= ha * 1.25 && ha * HALO_K <= ha * 0.3)
      ok(`softHalo ${nm}: no blur, and unset = the old single 1.7 bw stroke`, blurs(h.calls) === blurs(o.calls) && at(o.calls, bw * 1.7) === `globalAlpha=${ha.toFixed(3)}` && at(h.calls, bw * 1.7) === '')
    }
    // s6 (edesk fps): the halo strokes run on a decimated spine (every HALO_OPT.step-th bead) with a bevel join, and the
    // full spine is laid again for the body stroke after; every stroke set keeps the edge light, the default stays <= 30% a ring
    {
      const h = recCtx(); drawSerpent(h.ctx, { ...base, pts: big, size: sz, softHalo: true })
      const k0 = h.calls.indexOf(`lineWidth=${(bw * HALO_W[0]).toFixed(3)}`), kEnd = h.calls.indexOf(`lineWidth=${(bw * HALO_W[HALO_W.length - 1]).toFixed(3)}`)
      const lastBegin = (k: number) => h.calls.slice(0, k).lastIndexOf('beginPath()')
      const verts = (k: number) => { const b = lastBegin(k); return h.calls.slice(b, k).filter((c) => c.startsWith('lineTo(')).length }
      const bodyK = h.calls.indexOf(`lineWidth=${bw.toFixed(3)}`, kEnd)
      const nB = big.length / 3
      ok(`softHalo s6: the halo path has ~1/${HALO_OPT.step} of the spine's vertices (${verts(k0)} vs body ${verts(bodyK)}), the body stroke the full spine`,
        HALO_OPT.step >= 2 && verts(k0) <= Math.ceil((nB - 1) / HALO_OPT.step) + 1 && verts(k0) >= Math.floor((nB - 1) / HALO_OPT.step) && verts(bodyK) === nB - 1)
      ok(`softHalo s6: the halo strokes use a ${HALO_OPT.join} join (no per-vertex round arc)`, HALO_OPT.join !== 'round' && h.calls.slice(0, k0).reverse().find((c) => c.startsWith('lineJoin=')) === `lineJoin=${HALO_OPT.join}`)
      for (const [n, hs] of Object.entries(HALO_SETS)) {
        const cum = 1 - (1 - 0.14 * hs.k) ** hs.w.length
        ok(`softHalo s6: the ${n}-stroke set keeps the edge light (${(cum / 0.14).toFixed(2)} of the old band), widest > 1.7 bw, widest first`,
          hs.w.length === +n && cum >= 0.14 * 0.9 && cum <= 0.14 * 1.25 && hs.w[0] > 1.7 && hs.w.every((w, i) => i === 0 || w < hs.w[i - 1]))
      }
      ok(`softHalo s6: the shipped stroke set (${HALO_OPT.n}) keeps a ring <= 30% of the light (no hard step)`, (HALO_SETS[HALO_OPT.n]?.k ?? 1) <= 0.33)
    }
  }


}

console.log(`size-tiers: ${pass} passed, ${fail} failed`)
if (fail) process.exit(1)
