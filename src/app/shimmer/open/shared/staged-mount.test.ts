// M44 staged-mount: the queue grants lowest pri first, ties in arrival order, and a removed item is never granted.
//   npx tsx src/app/shimmer/open/shared/staged-mount.test.ts
import { StageQueue, tilePri, holdStage, stageIdle } from './staged-mount'
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) fails++ }
const q = new StageQueue(), got: string[] = []
const a = q.add(30, () => got.push('a')), b = q.add(5, () => got.push('b')); q.add(5, () => got.push('c')); q.add(0, () => got.push('d'))
q.remove(a)
for (let it = q.next(); it; it = q.next()) it.grant()
ok(got.join() === 'd,b,c', `nearest first, ties in arrival order, removed never granted (${got.join()})`)
ok(q.size === 0 && q.next() === null, 'drained')
void b
ok(tilePri({ x: 100, z: -200 }, { x: 0, z: 0 }) === 0, 'standing on the tile = 0')
ok(Math.abs(tilePri({ x: 0, z: 0 }, { x: 1000, z: 0 }) - 500) < 1e-9, 'next tile east = 500 m to its edge')
ok(Math.abs(tilePri({ x: 0, z: 0 }, { x: 1000, z: 1000 }) - Math.hypot(500, 500)) < 1e-9, 'diagonal tile = corner distance')
ok(tilePri(null, { x: 5000, z: 0 }) === 0, 'no keeper yet = 0 (mount at once)')
// 12-01: a held fetch keeps the stage busy until it settles (resolve OR reject), so the arrival veil waits for a fetched zone
void (async () => {
  let res!: () => void, rej!: (e: unknown) => void
  const p1 = new Promise<void>(r => { res = r }), p2 = new Promise<void>((_, r) => { rej = r })
  ok(stageIdle(), 'idle before any hold')
  void holdStage(p1); void holdStage(p2).catch(() => {})
  ok(!stageIdle(), 'a pending fetch = not idle')
  res(); await p1; await Promise.resolve()
  ok(!stageIdle(), 'one of two still held = not idle')
  rej(new Error('x')); await p2.catch(() => {}); await Promise.resolve()
  ok(stageIdle(), 'both settled (one rejected) = idle again')
  console.log(fails ? `staged-mount.test: FAIL ${fails}` : 'staged-mount.test: PASS'); process.exit(fails ? 1 : 0)
})()

