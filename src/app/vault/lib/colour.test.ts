// Vault colour math — run with: npx tsx src/app/vault/lib/colour.test.ts
import { mix, colInt } from './colour'
let pass = 0, fail = 0
function ok(name: string, cond: boolean) { if (cond) { pass++; console.log(`  ✓ ${name}`) } else { fail++; console.error(`  ✗ ${name}`) } }
ok('hex parses', colInt('#2f7d74') === 0x2f7d74)
ok('rgb() parses', colInt('rgb(47,125,116)') === 0x2f7d74)
ok('mix endpoints (hex)', mix('#000000', '#ffffff', 0) === 'rgb(0,0,0)' && mix('#000000', '#ffffff', 1) === 'rgb(255,255,255)')
// the M480 bug: the theme nests mix(); an rgb() operand must not read as black
const inner = mix('#2f7d74', '#ffd36b', 0.22)
ok('nested mix keeps the living ground colour (not black)', mix('#2a2c30', inner, 1) === inner && inner !== 'rgb(0,0,0)')
ok('nested mix lerps an rgb() operand', mix('rgb(0,0,0)', 'rgb(200,100,50)', 0.5) === 'rgb(100,50,25)')
console.log(`\n${pass} passed, ${fail} failed`)
if (fail > 0) process.exit(1)
