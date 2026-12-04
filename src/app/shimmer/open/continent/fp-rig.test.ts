// continent/fp-rig.ts (BETA M420): the continent's hands + held gun follow the Ather walker's rules.
import { fpRigView, CONTINENT_FP_ON } from './fp-rig'
import { STOWED, type Stance } from '../shared/stance'
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails++ }
const W: Stance = { kind: 'weapon', which: 0 }, I: Stance = { kind: 'item', slot: 0 }
ok(JSON.stringify(fpRigView(STOWED, null, true, false)) === JSON.stringify({ hidden: false, holding: false, gunId: null }), 'stowed on foot: the hands show, nothing held')
ok(fpRigView(STOWED, null, false, false).hidden, 'at the wheel: no hands')
const w = fpRigView(W, 'charred-rifle', true, false)
ok(w.hidden && w.gunId === 'charred-rifle', 'a gun drawn: the free mitts hide, the gun is the rifle')
ok(fpRigView(W, 'charred-rifle', false, false).gunId === null, 'no gun at the wheel')
ok(fpRigView(W, 'charred-rifle', true, true).gunId === null && fpRigView(STOWED, null, true, true).hidden, 'a rack gun in hand: the range owns the view')
const i = fpRigView(I, 'acorn', true, false)
ok(!i.hidden && i.holding && i.gunId === null, 'an item out: the right mitt presents it')
ok(!fpRigView(I, null, true, false).holding, 'an empty item slot presents nothing')
ok(CONTINENT_FP_ON === true, 'hands everywhere on the continent: the rig is not gated on the spine (Alex 12-04)')
console.log(fails ? `${fails} FAIL` : 'ALL PASS'); process.exit(fails ? 1 : 0)
