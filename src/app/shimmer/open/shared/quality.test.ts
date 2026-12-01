// BETA M310: quality tiers. npx tsx src/app/shimmer/open/shared/quality.test.ts
import { readFileSync } from 'fs'
import { LEVERS, resolveTier, weakRenderer, parseQuality, newAutoGov, feedAuto, AUTO_WARM, AUTO_WINDOW, AUTO_UP_FPS, AUTO_FLOOR_FPS, qualityTier, type AutoGov } from './quality'
import { SUN_SHADOW } from './sun-shadow'
import { NODE_NEAR_R, NEAR_OVERRIDE_MAX, nearROf } from '../ather/node-trees'
import { tierGrassMode, grassMode } from '../ather/blade-grass'
import { SETTINGS_DEFAULTS } from './settings'
let fails = 0
const ok = (c: boolean, m: string) => { if (!c) fails++; console.log(c ? '  ok  ' : '  FAIL', m) }

// 1. LOW = today's defaults exactly
ok(LEVERS.low.treeNearMul === 1 && LEVERS.low.grass === false && LEVERS.low.shadowMap === SUN_SHADOW.map, 'Low: near radius x1, grass off, the shipped shadow map')
for (const k of Object.keys(NODE_NEAR_R)) ok(nearROf(k, '', 1) === NODE_NEAR_R[k] && nearROf(k, '') === NODE_NEAR_R[k], `Low ${k}: the table (${NODE_NEAR_R[k]} m), and the default with no window is Low`)
ok(qualityTier() === 'low', 'no window (server): Low')
ok(SETTINGS_DEFAULTS.quality === 'auto' && SETTINGS_DEFAULTS.autoTier === null, 'the default pick is Auto, with no verdict')
ok(tierGrassMode('', false) === 'off' && tierGrassMode('?x=1', false) === grassMode('?x=1'), 'Low grass: off, as today')
// 2. HIGH raises only the levers
ok(LEVERS.high.treeNearMul > 1 && LEVERS.high.shadowMap > LEVERS.low.shadowMap, 'High: wider near, finer map')
ok(LEVERS.high.grass === false && tierGrassMode('', LEVERS.high.grass) === 'off', 'High: NO blade grass (Alex 12-01: the M285 pin holds on every tier)')
for (const k of Object.keys(NODE_NEAR_R)) { const h = nearROf(k, '', LEVERS.high.treeNearMul)!; ok(h > NODE_NEAR_R[k] && h <= NEAR_OVERRIDE_MAX, `High ${k}: ${h} m (> ${NODE_NEAR_R[k]}, <= ${NEAR_OVERRIDE_MAX})`) }
ok(nearROf('shimmeroak', '?treenear=30', 2) === 30 && nearROf('goldwood', '?goldnear=40', 2) === 40, 'a ?treenear / ?goldnear pin wins over the tier')
ok(nearROf('nope', '', 2) === undefined, 'a kind with no near radius stays one mesh at High')
ok(tierGrassMode('?grass=blades', LEVERS.high.grass) === 'blades' && tierGrassMode('?grass=blades', LEVERS.low.grass) === 'blades' && tierGrassMode('?grass=off', true) === 'off', 'grass: the ?grass=blades dev pin still mounts it on either tier; ?grass=off wins')
ok(Number.isInteger(LEVERS.high.shadowMap / SUN_SHADOW.map), 'the High map is a whole multiple of the snap texel map (snapFocus stays texel-stable)')
// 3. the resolve
ok(resolveTier('low', 'high', 'g', 'g', null) === 'low' && resolveTier('high', 'low', 'g', 'g', null) === 'high', 'a Low / High pick is the tier')
ok(resolveTier('auto', null, '', 'g', null) === 'low', 'Auto with no verdict: Low')
ok(resolveTier('auto', 'high', 'g', 'g', null) === 'high', 'Auto: the verdict for this GPU')
ok(resolveTier('auto', 'high', 'old', 'new', null) === 'low', 'Auto: a verdict from another GPU is dropped (re-sample)')
ok(resolveTier('low', null, '', '', 'high') === 'high' && resolveTier('high', null, '', '', 'low') === 'low', '?quality pins win')
ok(parseQuality('?quality=high') === 'high' && parseQuality('?quality=low') === 'low' && parseQuality('?quality=ultra') === null && parseQuality('') === null, '?quality parse')
// 4. the GPU seed
ok(weakRenderer('ANGLE (Intel, Intel(R) UHD Graphics 630 (0x00003E92) Direct3D11 vs_5_0 ps_5_0, D3D11)'), 'the UHD 630 is weak')
ok(weakRenderer('llvmpipe (LLVM 15.0.7, 256 bits)') && weakRenderer('ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero)), SwiftShader driver)') && weakRenderer('D3D12 (Intel(R) UHD Graphics 630)'), 'software + the EliteDesk D3D12 string are weak')
ok(!weakRenderer('ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 Direct3D11 vs_5_0 ps_5_0, D3D11)') && !weakRenderer('ANGLE (AMD, AMD Radeon RX 6700 XT Direct3D11)') && !weakRenderer(''), 'discrete cards and an unknown string are not')
// 5. the sampler
const run = (g: AutoGov, fps: number, secs: number, t0: number) => { const out: string[] = []; let t = t0; const dt = 1 / fps; while (t < t0 + secs) { t += dt; const v = feedAuto(g, dt, t); if (v) out.push(v) } return { out, t } }
{ const g = newAutoGov('low', false, 0); const a = run(g, 60, AUTO_WARM + AUTO_WINDOW - 1, 0); ok(a.out.length === 0, 'nothing judged before warm + one window')
  const b = run(g, 60, 2, a.t); ok(b.out.join() === 'high' && g.tier === 'high' && !g.done, `a strong GPU at 60 fps (>= ${AUTO_UP_FPS}) goes High`)
  const c = run(g, 60, AUTO_WARM + AUTO_WINDOW + 1, b.t); ok(c.out.length === 0, 'holding 60 on High: no change')
  const d = run(g, 30, AUTO_WINDOW * 2 + 1, c.t); ok(d.out.join() === 'low' && g.done, `under ${AUTO_FLOOR_FPS} on High steps down, and stays down`)
  ok(run(g, 120, 60, d.t).out.length === 0, 'no step back up in the session') }
{ const g = newAutoGov('low', false, 0); ok(run(g, 27, AUTO_WARM + AUTO_WINDOW + 1, 0).out.join() === 'low' && g.done, 'the EliteDesk (27 fps) lands Low') }
{ const g = newAutoGov('low', true, 0); ok(run(g, 60, AUTO_WARM + AUTO_WINDOW + 1, 0).out.join() === 'low', 'a weak GPU stays Low even at 60') }
{ const g = newAutoGov('low', false, 0); let t = 0; for (let i = 0; i < 200; i++) { t += 1; feedAuto(g, 1, t) } ok(g.frames === 0 && !g.done, 'stall frames (dt > max) are never counted') }
// 6. the wiring (source reads)
const src = (p: string) => readFileSync(new URL(p, import.meta.url), 'utf8')
ok(/<QualityPicker \/>/.test(src('../options.tsx')) && /setSettings\(\{ quality: q \}\)/.test(src('../options.tsx')), 'Options > Video carries the picker, saved in the settings store')
ok(/nearROf\(kind, undefined, LEVERS\[tier\]\.treeNearMul\)/.test(src('../ather/wilds-scene.tsx')) && /\[trees, frev, L, nearR, drawR\]/.test(src('../ather/wilds-scene.tsx')), 'trees read the tier and re-lay on a change')
ok(/tierGrassMode\(location\.search, LEVERS\[tier\]\.grass\)/.test(src('../ather/blade-grass-view.tsx')) && /useAutoQuality\(\)/.test(src('../ather/blade-grass-view.tsx')), 'grass reads the tier; Auto samples in the Wilds')
ok(/sh\.mapSize\.set\(mapSize, mapSize\)/.test(src('./sun-shadow-view.ts')), 'the sun shadow map size reads the tier')
console.log(fails ? `\n${fails} FAIL` : '\nall ok'); process.exit(fails ? 1 : 0)
