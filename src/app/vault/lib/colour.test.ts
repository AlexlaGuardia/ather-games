// Vault colour math — run with: npx tsx src/app/vault/lib/colour.test.ts
import { mix, colInt, desat, rgba } from './colour'
let pass = 0, fail = 0
function ok(name: string, cond: boolean) { if (cond) { pass++; console.log(`  ✓ ${name}`) } else { fail++; console.error(`  ✗ ${name}`) } }
ok('hex parses', colInt('#2f7d74') === 0x2f7d74)
ok('rgb() parses', colInt('rgb(47,125,116)') === 0x2f7d74)
ok('mix endpoints (hex)', mix('#000000', '#ffffff', 0) === 'rgb(0,0,0)' && mix('#000000', '#ffffff', 1) === 'rgb(255,255,255)')
// the M480 bug: the theme nests mix(); an rgb() operand must not read as black
const inner = mix('#2f7d74', '#ffd36b', 0.22)
ok('nested mix keeps the living ground colour (not black)', mix('#2a2c30', inner, 1) === inner && inner !== 'rgb(0,0,0)')
ok('nested mix lerps an rgb() operand', mix('rgb(0,0,0)', 'rgb(200,100,50)', 0.5) === 'rgb(100,50,25)')
// M480 s2
ok('desat 0 keeps the colour', desat('#2f7d74', 0) === 'rgb(47,125,116)')
ok('desat 1 is the grey of its own luma', desat('#2f7d74', 1) === 'rgb(108,108,108)')
{ const v = colInt(desat('#2f7d74', 0.5)); const r = (v >> 16) & 255, g = (v >> 8) & 255, b = v & 255
  ok('desat halves the spread', Math.max(r, g, b) - Math.min(r, g, b) === Math.round((125 - 47) / 2) || Math.max(r, g, b) - Math.min(r, g, b) === Math.round((125 - 47) / 2) - 1) }
ok('rgba from hex', rgba('#ffd479', 0.5) === 'rgba(255,212,121,0.5)')
ok('rgba from rgb() and clamps', rgba('rgb(1,2,3)', 2) === 'rgba(1,2,3,1)')
console.log(`\n${pass} passed, ${fail} failed`)
if (fail > 0) process.exit(1)
