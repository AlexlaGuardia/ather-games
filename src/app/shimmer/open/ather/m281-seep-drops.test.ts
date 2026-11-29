// Run: npx tsx src/app/shimmer/open/ather/m281-seep-drops.test.ts
// BETA M281 (RULED athernyx ab40dea, Alex 11-29; game/shimmer-skilling.md > RARE SEEP DROPS): Pure Mana Core = rare, Ather Crystal =
// very rare, from a LARGE mana seep only. Rates = SEEP_RARE_DROPS (Jin's one dial).
import { readFileSync } from 'node:fs'
const mem = new Map<string, string>()
;(globalThis as unknown as { localStorage: unknown }).localStorage = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v), removeItem: (k: string) => void mem.delete(k) }
let pass = 0
const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }
const main = async () => {
  const P = await import('./prospecting')
  const { SEEP_RARE_DROPS: R } = P
  const mulberry = (a: number) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
  const N = 20000
  const count = (kind: 'seep_s' | 'seep_m' | 'seep_l', seed: number) => {
    const r = mulberry(seed); let pure = 0, ather = 0
    for (let i = 0; i < N; i++) { const d = P.minePlan(kind, r).drops; if (d.some(x => x.id === 'pure_mana_core')) pure++; if (d.some(x => x.id === 'ather_crystal')) ather++ }
    return { pure, ather }
  }
  const L = count('seep_l', 7)
  ok(L.pure > N * R.pure * 0.8 && L.pure < N * R.pure * 1.2, `large: pure ${L.pure}/${N} in band of ${R.pure}`)
  ok(L.ather > N * R.ather * 0.5 && L.ather < N * R.ather * 1.6, `large: ather ${L.ather}/${N} in band of ${R.ather}`)
  ok(L.pure > L.ather * 3, 'pure is rare, ather very rare')
  for (const k of ['seep_s', 'seep_m'] as const) { const c = count(k, 11); ok(c.pure === 0 && c.ather === 0, `${k} never drops them (${c.pure}/${c.ather})`) }
  for (const k of ['violet', 'stone', 'raw'] as const) { const d = P.minePlan(k, () => 0).drops; ok(!d.some(x => x.id === 'ather_crystal' || x.id === 'pure_mana_core'), `${k}: no rare seep drop`) }
  // forced rolls (the prod hook)
  P._forceSeepRoll(0); ok(P.minePlan('seep_l', () => 0.9).drops.some(x => x.id === 'ather_crystal'), 'forced 0 -> Ather Crystal')
  P._forceSeepRoll(R.ather + 0.001); const d = P.minePlan('seep_l', () => 0.9).drops
  ok(d.some(x => x.id === 'pure_mana_core' && x.n === 1) && !d.some(x => x.id === 'ather_crystal'), 'forced rare -> Pure Mana Core')
  P._forceSeepRoll(0.5); ok(!P.minePlan('seep_l', () => 0).drops.some(x => x.id === 'pure_mana_core'), 'forced 0.5 -> neither')
  P._forceSeepRoll(0); ok(!P.minePlan('seep_m', () => 0).drops.some(x => x.id === 'ather_crystal'), 'forced roll on a medium seep -> nothing')
  P._forceSeepRoll(null)
  // the items exist and the recipes still stand
  const inv = readFileSync('src/app/shimmer/open/shared/inventory.ts', 'utf8'), alc = readFileSync('src/app/shimmer/open/ather/alchemy.ts', 'utf8')
  ok(/pure_mana_core: stone/.test(inv) && /ather_crystal: stone/.test(inv), 'both items are defined')
  ok(/id: 'pure_mana_core', n: 2/.test(alc) && /id: 'ather_crystal', n: 1/.test(alc), 'recipes unchanged')
  console.log(`m281-seep-drops: ${pass} pass, ${fails.length} fail`)
  for (const f of fails) console.log(`  ✗ ${f}`)
  process.exit(fails.length ? 1 : 0)
}
main()
