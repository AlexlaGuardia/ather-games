// M446 s11: guards the v2 node-state key helper. npx tsx scripts/lib/wilds-state.test.mts
import { WK, WILDS_STATE_KEYS, presentMsg } from './wilds-state.mts'
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'}  ${m}`); if (!c) fails++ }
for (const b of WILDS_STATE_KEYS) ok(WK(b) === b + '.ather2', `${b} -> ${WK(b)} (the v2 copy, never the v1 base)`)
ok(WK('open.mined.v1') === 'open.mined.v1.ather2', 'open.mined.v1 maps to its v2 copy')
ok(presentMsg('open.mined.v1', null).includes('ABSENT'), 'a null record reads ABSENT')
ok(presentMsg('open.mined.v1', {}).endsWith('present'), 'a record reads present')
console.log(fails ? `${fails} FAIL` : 'ALL PASS'); process.exit(fails ? 1 : 0)
