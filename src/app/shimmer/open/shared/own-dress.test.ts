// M411 s4: this keeper's dress, sent from the game to the chord lobby. Run: npx tsx src/app/shimmer/open/shared/own-dress.test.ts
import { ownDress, publishOwnTrio, ownTrio } from './own-dress'
import { DEFAULT_LOOK, packLook, unpackLook } from './keeper-look'

let pass = 0
const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }

ok(ownDress(DEFAULT_LOOK, null) === null, 'no trio known on this page: no dress (the server keeps what the mates saw)')
const d = ownDress(DEFAULT_LOOK, [{ sp: 'fox', el: 'ember' }, { sp: 'owl', aw: 'x' }, { sp: 'hare' }, { sp: 'extra' }])!
ok(d.k === packLook(DEFAULT_LOOK), 'k = the packed look')
ok(JSON.stringify(unpackLook(d.k)) === JSON.stringify(unpackLook(packLook(DEFAULT_LOOK))), 'the look round-trips through the pack')
ok(d.t.length === 3, 'at most three spirits (the server refuses a fourth)')
ok(JSON.stringify(d.t) === '[{"sp":"fox","el":"ember"},{"sp":"owl","aw":"x"},{"sp":"hare"}]', `entries carry only sp / el / aw, unset keys absent (${JSON.stringify(d.t)})`)
ok(JSON.stringify(ownDress(DEFAULT_LOOK, [])) === JSON.stringify({ k: packLook(DEFAULT_LOOK), t: [] }), 'a known EMPTY trio is sent (nobody follows): it clears the mates\' view')
ok(ownDress(null, [])!.k === '', 'no look: an empty k (the stage draws no body)')
ok(JSON.stringify(ownDress(DEFAULT_LOOK, [{ sp: 'fox' }])).length <= 320, 'fits the server cap')

// the publish box: same trio = no notify, null = unknown
ok(ownTrio() === null, 'nothing published yet')
const a = [{ sp: 'fox' }]
publishOwnTrio(a); ok(ownTrio() === a, 'published')
publishOwnTrio([{ sp: 'fox' }]); ok(ownTrio() === a, 'an equal trio keeps the same box (no re-send)')
publishOwnTrio([{ sp: 'owl' }]); ok(ownTrio()![0].sp === 'owl', 'a changed trio replaces it')

if (fails.length) { console.error(`FAIL ${fails.length}:\n  ${fails.join('\n  ')}`); process.exit(1) }
console.log(`own-dress: ${pass}/0`)
