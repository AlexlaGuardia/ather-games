// Run: npx tsx src/app/shimmer/open/ather/waymark-strand.test.ts
// BETA M396 s2b (Alex 12-04: "FREE + RESET, nothing erased from saves"): old-map player data on the v2 Wilds.
//   · waymarks: a stone on a tile v2 lacks, or in v2 water, is STRANDED on v2 (no slot, not drawn); the ledger keeps it byte for byte
//   · node state: on v2 the five node-state keys read/write their own `.ather2` copy; the v1 record is untouched and still read on ?wilds1=1
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { GARDEN_KEY_SPECS } from '@/lib/keeper-key-specs'
import { WILDS_KEYS } from '@/lib/accounts/reset-wilds'
import { WILDS_STATE_KEYS, wildsStateKey, V2_STATE_SUFFIX } from './wilds-base'
import { keepStranded, activeWaymarks, strandedOn, biomeSampler, setStranded, loadWaymarks, loadAllWaymarks, saveWaymarks, canPlant, plant, MAX_WAYMARKS, GREG_WAYMARK, type Waymark } from './waymarks'
import { loadSpread, saveSpread, hasSpread } from './spread'
import { BIOME } from './wilds'

let pass = 0, fail = 0
const ok = (c: unknown, m: string) => { if (c) pass++; else { fail++; console.log('FAIL', m) } }

// ── a browser: localStorage + the page's query string ──
const store = new Map<string, string>()
;(globalThis as Record<string, unknown>).localStorage = {
  getItem: (k: string) => (store.has(k) ? store.get(k)! : null), setItem: (k: string, v: string) => { store.set(k, String(v)) },
  removeItem: (k: string) => { store.delete(k) }, key: (i: number) => [...store.keys()][i] ?? null, get length() { return store.size }, clear: () => store.clear(),
}
const loc = { search: '' }
;(globalThis as Record<string, unknown>).window = { location: loc }

// ── 1. the key rule ──
ok(WILDS_STATE_KEYS.every(k => wildsStateKey(k, '?wilds1=1') === k), 'v1 (?wilds1=1): every node-state key is its old base, byte for byte')
ok(WILDS_STATE_KEYS.every(k => wildsStateKey(k, '') === k + V2_STATE_SUFFIX && wildsStateKey(k, '') !== k), 'v2 (default): each key has its own copy')
ok(WILDS_STATE_KEYS.every(k => GARDEN_KEY_SPECS.some(s => s.base === k) && GARDEN_KEY_SPECS.some(s => s.base === wildsStateKey(k, ''))), 'both copies are registered garden keys (the cloud save carries them)')
ok(WILDS_KEYS.includes('ather.nodes.v2') && WILDS_KEYS.includes(wildsStateKey('ather.nodes.v2', '')), 'the owner Wilds reset clears both spread ledgers')
for (const f of ['spread', 'forestry', 'prospecting', 'channel', 'ground-loot']) {
  const src = readFileSync(join(__dirname, `${f}.ts`), 'utf8')
  ok(/gardenKey\(wildsStateKey\(/.test(src) && !/gardenKey\((KEY|PRUNE_KEY|MINED_KEY)\)/.test(src), `${f}.ts: every node-state read/write goes through wildsStateKey`)
}

// ── 2. node state: v2 starts fresh, the v1 record is untouched and still read on ?wilds1=1 ──
const v1Spread = JSON.stringify({ v: 2, at: 1700000000000, clean: ['w0_1:2,2', 'w0_1:3,2'] })
store.set('ather.nodes.v2', v1Spread)
loc.search = ''
ok(!hasSpread(), 'v2: no ledger yet (the old one is not read)')
ok(loadSpread(1).clean.length === 0, 'v2: every node starts fresh')
saveSpread({ ...loadSpread(5), clean: ['w0_1:1,1'] } as ReturnType<typeof loadSpread>)
ok(store.get('ather.nodes.v2') === v1Spread, 'a v2 write leaves the v1 ledger byte-identical')
ok(JSON.parse(store.get('ather.nodes.v2.ather2') ?? '{}').clean?.[0] === 'w0_1:1,1', 'the v2 write lands in the v2 copy')
loc.search = '?wilds1=1'
ok(hasSpread() && loadSpread(1).clean.join() === 'w0_1:2,2,w0_1:3,2', '?wilds1=1 reads the old ledger unchanged')
loc.search = ''

async function main() {
// ── 3. waymarks: stranded = tile missing or water, takes no slot, written back in place ──
const B = BIOME.meadow
const old: Waymark[] = Array.from({ length: MAX_WAYMARKS }, (_, k) => ({ id: `wm-old-${k}`, tile: k < 6 ? `gone-${k}` : 'w0_1', x: k * 70, y: 0, z: 0, biome: B, made: k }))
const raw = JSON.stringify(old)
store.set('ather.waymarks.v1', raw)
const water = (tile: string) => Promise.resolve((x: number) => (x >= 700 ? BIOME.water : BIOME.meadow))   // x >= 700 (k >= 10) = v2 sea
const ids = await strandedOn(old, t => !t.startsWith('gone-'), water)
ok(ids.size === 8 && [0, 1, 2, 3, 4, 5, 10, 11].every(k => ids.has(`wm-old-${k}`)), `missing tiles (6) + water (2) are stranded (${[...ids]})`)
ok(!(await strandedOn([GREG_WAYMARK], () => false, water)).size, "Greg's stone is never stranded")
ok(!(await strandedOn(old.slice(6, 8), () => true, () => Promise.reject(new Error('404')))).size, 'a failed biome read strands nothing')
setStranded(ids)
const act = loadWaymarks()
ok(act.length === 4 && loadAllWaymarks().length === 12, 'the page sees 4 stones on v2; the ledger still holds 12')
const at = { tile: 'w0_1', x: 3000, z: 0, biome: BIOME.woods, grounded: true, swimming: false, settlement: null, ground: 'cleared' as const }
ok(canPlant(act, at).ok, 'a full old ledger does not block a v2 plant (stranded stones take no slot)')
ok(!canPlant(old, at).ok, 'control: the full ledger itself is at the cap')
saveWaymarks(act)
ok(store.get('ather.waymarks.v1') === raw, 'saving the unchanged v2 list writes the ledger back byte for byte')
const next = plant(act, { tile: 'w0_1', x: 3000, y: 0, z: 0, biome: BIOME.woods }, 99)
saveWaymarks(next)
const after = loadAllWaymarks()
ok(after.length === 13 && JSON.stringify(after.slice(0, 12)) === raw && after[12].x === 3000, 'a v2 plant appends; all 12 old stones stay as stored, in place')
saveWaymarks(next.filter(w => w.id !== 'wm-old-7'))
ok(loadAllWaymarks().length === 12 && !loadAllWaymarks().some(w => w.id === 'wm-old-7') && ids.size === 8 && loadAllWaymarks().filter(w => ids.has(w.id)).length === 8, 'lifting a live stone removes only it; stranded ones remain')
const ks = keepStranded(old, old.filter(w => !ids.has(w.id)), ids)
ok(JSON.stringify(ks) === raw, 'keepStranded: no change = the stored list exactly')
ok(activeWaymarks(old, new Set()).length === 12, '?wilds1=1 (nothing stranded): every stone is live')
setStranded([])
ok(loadWaymarks().length === 12, 'with nothing stranded loadWaymarks is the whole ledger again')

// ── 4. the sampler reads the baked v2 grid the way wilds.ts does ──
const dir = join(process.cwd(), 'public/open/ather2')
const meta = JSON.parse(readFileSync(join(dir, 'w0_1.json'), 'utf8')), grid = new Uint8Array(readFileSync(join(dir, 'w0_1.biome')))
const at2 = biomeSampler(meta, grid)
let wet = 0, dry = 0
for (let k = 0; k < grid.length; k += 997) { const i = k % (meta.nx - 1), j = Math.floor(k / (meta.nx - 1)); const v = at2(-meta.sizeX / 2 + (i + 0.5) * meta.cell, -meta.sizeZ / 2 + (j + 0.5) * meta.cell); if (v !== grid[k]) fail++; if (v === BIOME.water) wet++; else dry++ }
ok(wet > 0 && dry > 0, `the v2 tile has both water and land cells (${wet}/${dry})`)

console.log(`waymark-strand: ${pass} pass, ${fail} fail`)
if (fail) process.exit(1)
}
main().catch(e => { console.log(e); process.exit(1) })
