// Vault title backdrop geometry (M470 s2) — run with: npx tsx src/app/vault/lib/ridges.test.ts
import { ridgeY, crestRange, TITLE_FAR, TITLE_NEAR, TITLE_FADE, TITLE_HORIZON } from './ridges'
import { VH } from './vault'
let pass = 0, fail = 0
function ok(name: string, cond: boolean) { if (cond) { pass++; console.log(`  ✓ ${name}`) } else { fail++; console.error(`  ✗ ${name}`) } }
const TOP40 = VH * 0.4
ok('ridgeY keeps the M480 shape (base 150 amp 34 at u 0)', Math.abs(ridgeY(0, 150, 34) - (150 - 34 * (0.55 + 0.15 * Math.sin(1.7)))) < 1e-9)
const [farHi, farLo] = crestRange(TITLE_FAR.base, TITLE_FAR.amp)
const [nearHi, nearLo] = crestRange(TITLE_NEAR.base, TITLE_NEAR.amp)
ok(`far crest stands inside the top 40% (${farHi.toFixed(0)}..${farLo.toFixed(0)} < ${TOP40})`, farHi > 8 && farLo < TOP40)
ok(`near crest sits below the far one, inside the top 40% (${nearHi.toFixed(0)}..${nearLo.toFixed(0)})`, nearHi > farHi && nearLo < TOP40)
ok(`ridges fade out above the card's lip (${TITLE_FADE} < ${TITLE_HORIZON})`, TITLE_FADE < TITLE_HORIZON && TITLE_FADE > nearLo)
console.log(`\n${pass} passed, ${fail} failed`)
if (fail > 0) process.exit(1)
