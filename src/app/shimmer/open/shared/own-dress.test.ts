// M411 s4: this keeper's dress, sent from the game to the chord lobby. Run: npx tsx src/app/shimmer/open/shared/own-dress.test.ts
import { ownDress, publishOwnTrio, ownTrio, storedTrio, reloadOwnTrioForTest, TRIO_SESSION_KEY } from './own-dress'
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

// M520 s4: the tab's trio rides a page change (sessionStorage), so the continent still sends the dress the Ather published
const box = new Map<string, string>()
;(globalThis as unknown as { sessionStorage: unknown }).sessionStorage = { getItem: (k: string) => box.get(k) ?? null, setItem: (k: string, v: string) => { box.set(k, v) } }
publishOwnTrio([{ sp: 'fox', el: 'ember' }])
ok(storedTrio(box.get(TRIO_SESSION_KEY) ?? null)?.[0]?.el === 'ember', `a publish is kept for the tab (${box.get(TRIO_SESSION_KEY)})`)
reloadOwnTrioForTest()
ok(ownTrio()?.[0]?.sp === 'fox' && ownTrio()?.[0]?.el === 'ember', 'the next page (no grimoire, publishes nothing) knows the trio')
ok(JSON.stringify(ownDress(DEFAULT_LOOK, ownTrio())?.t) === '[{"sp":"fox","el":"ember"}]', 'so it sends the dress again')
publishOwnTrio([{ sp: 'owl' }]); reloadOwnTrioForTest()
ok(ownTrio()?.[0]?.sp === 'owl', 'the newest publish wins')
publishOwnTrio(null); reloadOwnTrioForTest()
ok(ownTrio()?.[0]?.sp === 'owl', 'null (a page that does not know) never wipes what the tab knew')
publishOwnTrio([]); reloadOwnTrioForTest()
ok(JSON.stringify(ownTrio()) === '[]', 'a known EMPTY trio is kept too (nobody follows)')
box.clear(); reloadOwnTrioForTest()
ok(ownTrio() === null, 'a fresh tab knows nothing')
ok(storedTrio('junk') === null && storedTrio('{"sp":"x"}') === null && storedTrio('[{"sp":"a"},{"sp":"b"},{"sp":"c"},{"sp":"d"}]') === null, 'junk / not a list / four = null')
ok(storedTrio('[{"sp":"<img>"}]') === null && storedTrio('[{"sp":"fox","el":5}]') === null && storedTrio('[{}]') === null, 'bad tokens = null')
ok(JSON.stringify(storedTrio('[{"sp":"fox","x":"y"}]')) === '[{"sp":"fox"}]', 'only sp / el / aw survive')

if (fails.length) { console.error(`FAIL ${fails.length}:\n  ${fails.join('\n  ')}`); process.exit(1) }
console.log(`own-dress: ${pass}/0`)
