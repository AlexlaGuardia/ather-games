// map-unlock.ts (BETA M403 s1): the fold map's toggle waits for Greg; the places open in story order; old saves + the owner see all.
// Also reads the FoldMap + page source so the wiring cannot silently drop off. Run: npx tsx src/app/shimmer/open/ather/map-unlock.test.ts
import { readFileSync } from 'fs'
import { mapUnlock, mapToggleOpen, placesOpen, openMapPlace, MAP_PLACES } from './map-unlock'
import { freshTut, legacyTut, parseTut, type Tut } from './glade-tutorial'
let pass = 0, fail = 0
const ok = (c: boolean, m: string) => { if (c) pass++; else { fail++; console.log('  FAIL', m) } }
const list = (t: Tut, owner = false) => MAP_PLACES.filter(p => placesOpen(t, owner).has(p)).join()

// the new spine: a newborn on it (mapOpen {}) walks the strict order
const born: Tut = { ...freshTut(), mapOpen: {} }
ok(!mapToggleOpen(born), 'newborn: no toggle')
ok(list(born) === 'glade', 'newborn: only the Glade')
const greg: Tut = { ...born, greg: { ...born.greg, welcome: true } }
ok(mapToggleOpen(greg), 'visited Greg: the toggle shows')
ok(list(greg) === 'glade', 'visited Greg: still only the Glade')
const b = openMapPlace(greg, 'brightstead')
ok(list(b) === 'glade,brightstead', 'brightstead flag: + Brightstead')
const g = { ...b, folded: true }
ok(list(g) === 'glade,brightstead,garden', 'garden folded: + the garden')
const f = openMapPlace(g, 'friends')
ok(list(f) === 'glade,brightstead,garden,friends', 'friends flag: + friends')
const l = openMapPlace(f, 'lingston')
ok(list(l) === MAP_PLACES.join(), 'lingston flag: + Lingston (all five)')
// a later flag never skips an earlier place
ok(list(openMapPlace(openMapPlace(greg, 'friends'), 'lingston')) === 'glade', 'friends + Lingston without Brightstead: still only the Glade')
ok(list({ ...openMapPlace(greg, 'lingston'), folded: true }) === 'glade', 'garden + Lingston without Brightstead: only the Glade')
ok(openMapPlace(l, 'lingston') === l, 'openMapPlace is idempotent')
// the flags survive a save
const back = parseTut(JSON.parse(JSON.stringify(l)))!
ok(list(back) === MAP_PLACES.join() && !!back.mapOpen, 'mapOpen round-trips through parseTut')
ok(parseTut(JSON.parse(JSON.stringify(born)))!.mapOpen !== undefined, 'an empty mapOpen {} is kept (the spine marker)')
ok(parseTut(JSON.parse(JSON.stringify(freshTut())))!.mapOpen === undefined, 'no mapOpen stays absent')
ok(JSON.stringify(parseTut({ ...l, mapOpen: { lingston: 'open', junk: 'open', friends: true } })!.mapOpen) === '{"lingston":"open"}', 'parseTut keeps only known open flags')

// NO REGRESSION: old saves (no mapOpen)
ok(list(legacyTut()) === MAP_PLACES.join() && mapToggleOpen(legacyTut()), 'legacy keeper: everything')
const oldGarden: Tut = { ...freshTut(), greg: { welcome: true, moglins: true, spirits: true, wilds: true }, folded: true }
ok(list(oldGarden) === MAP_PLACES.join() && mapToggleOpen(oldGarden), 'a save with a garden: everything')
ok(mapToggleOpen({ ...freshTut(), folded: true }), 'a garden opens the toggle even without the welcome flag')
const oldMid: Tut = { ...freshTut(), greg: { welcome: true, moglins: true, spirits: true, wilds: true } }
ok(list(oldMid) === 'glade,brightstead', "old tutorial, sent to the Wilds: Glade + Brightstead (Gregory's waymark stays)")
ok(list({ ...freshTut(), greg: { ...freshTut().greg, welcome: true } }) === 'glade', 'old tutorial, before the Wilds: only the Glade')
ok(list({ ...legacyTut(), folded: false }) === MAP_PLACES.join(), 'legacy keeper with no garden (live:false): everything')
// the owner
ok(list(born, true) === MAP_PLACES.join() && mapToggleOpen(born, true) && mapUnlock(born, true).toggle, 'owner: everything, toggle on')

// wiring
const panels = readFileSync(new URL('./panels.tsx', import.meta.url), 'utf8')
const page = readFileSync(new URL('./page.tsx', import.meta.url), 'utf8')
ok(/\{unlock\.toggle && <span[^>]*data-map-toggle/.test(panels), 'FoldMap: the toggle waits for unlock.toggle')
ok(/h-11 px-6/.test(panels), 'FoldMap: the toggle is the bigger button')
for (const p of ['brightstead', 'garden', 'friends', 'lingston']) ok(panels.includes(`unlock.places.has('${p}')`), `FoldMap: ${p} gated`)
ok(/unlock=\{mapUnlock\(loadTut\(\), isOwner\)\}/.test(page), 'page passes the unlock to FoldMap')
ok(/'Tab'[^\n]*mapToggleOpen\(loadTut\(\), isOwner\)/.test(page), 'Tab flips only with the toggle open')
const cont = readFileSync(new URL('../continent/page.tsx', import.meta.url), 'utf8')
ok(/atherTab=\{peekMapUnlock\(isOwner\)\.toggle\}/.test(cont), "the continent map's Ather tab waits too")

console.log(`map-unlock: ${pass} passed, ${fail} failed`)
if (fail) process.exit(1)
