// M44 staged-mount: the queue grants lowest pri first, ties in arrival order, and a removed item is never granted.
//   npx tsx src/app/shimmer/open/shared/staged-mount.test.ts
import { StageQueue, tilePri } from './staged-mount'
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
console.log(fails ? `staged-mount.test: FAIL ${fails}` : 'staged-mount.test: PASS'); process.exit(fails ? 1 : 0)
