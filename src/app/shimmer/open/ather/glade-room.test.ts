// node test: npx tsx src/app/shimmer/open/ather/glade-room.test.ts (BETA M275 s1)
import assert from 'node:assert/strict'
import { openZoneFor } from './glade-room'
import { GLADE_LOBBY } from './plot-visit'
import { OPEN_WILDS } from '../shared/open-mp'

let n = 0
const t = (name: string, f: () => void) => { f(); n++; console.log('ok', name) }

t('Glade in a chord = the chord\'s Glade room', () => assert.equal(openZoneFor('glade', 'ABCD', null), GLADE_LOBBY))
t('Glade with no chord = no socket (a stranger is never shown)', () => { assert.equal(openZoneFor('glade', null, null), null); assert.equal(openZoneFor('glade', '', null), null); assert.equal(openZoneFor('glade', undefined, null), null) })
t('the Glade room is never the public Wilds zone', () => assert.notEqual(openZoneFor('glade', 'ABCD', null), OPEN_WILDS))
t('Glade ignores a stale plot zone', () => assert.equal(openZoneFor('glade', null, 'open:plot:x'), null))
t('Wilds unchanged: public Wilds, chord or not', () => { assert.equal(openZoneFor('wilds', null, null), OPEN_WILDS); assert.equal(openZoneFor('wilds', 'ABCD', null), OPEN_WILDS) })
t('plot unchanged: whatever the plot rules said', () => { assert.equal(openZoneFor('plot', 'ABCD', 'open:plot:me'), 'open:plot:me'); assert.equal(openZoneFor('plot', null, null), null) })
console.log(`glade-room: ${n} passed`)
