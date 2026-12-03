// Run: npx tsx src/app/shimmer/open/ather/minimap-rim.test.ts
import { nearestMark, fmtDistance, rimPoint } from './minimap-rim'
let pass = 0; const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }
const n = nearestMark({ x: 0, z: 0 }, [{ x: 300, z: 400 }, { x: -60, z: 80 }, { x: 900, z: 0 }])
ok(!!n && n.d === 100 && n.dx === -60 && n.dz === 80, `nearest is the closest one (${JSON.stringify(n)})`)
ok(nearestMark({ x: 0, z: 0 }, []) === null, 'no marks, no readout')
ok(fmtDistance(84.6) === '85 m' && fmtDistance(1530) === '1.5 km', 'distance words')
const [x, y] = rimPoint(240, 20, 0, -500)
ok(x === 120 && y === 20, `north pip sits on the top rim (${x},${y})`)
const [ex, ey] = rimPoint(240, 20, 300, 150)
ok(ex === 220 && ey === 170, `east-ish pip clamps to the right rim (${ex},${ey})`)
console.log(`minimap-rim: ${pass} pass, ${fails.length} fail`)
for (const f of fails) console.log('  x ' + f)
if (fails.length) process.exit(1)
