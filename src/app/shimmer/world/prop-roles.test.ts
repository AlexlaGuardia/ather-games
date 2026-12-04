// BETA M335 s1: props as POI, the shop register. Run: npx tsx src/app/shimmer/world/prop-roles.test.ts
import { readFileSync } from 'node:fs'
import { CARD_TABLE_KIND, CARDS_ROLE, MAGII_DEED, KIND_ROLE, PROP_ROLES, REGISTER_KIND, SHOP_ROLE, poiPrompt, propPois, registerShops, roleDef, roleOfPiece } from './prop-roles'
import { addProp, changeProp, cleanProp, cleanProps, propsCanon, type Prop } from './builder-props'
import { FRONT_SHOPS } from '../open/business/doors'
import { SCENERY_BY, isSolid, paletteOf, placeableOn } from '../open/ather/scenery'
import { FILLER_IDS, fillerGeometry } from '../open/ather/scenery-filler'
import { nyxLayerProps, nyxTestCardTable, nyxTestRegister } from '../open/continent/nyx-layer'

let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const reg = (o: Partial<Prop> = {}): Prop => ({ id: 'p1', k: REGISTER_KIND, x: 10, z: 20, q: 0, s: 1, ...o })

// the piece: a code-built register, solid, on Nyx only
const K = SCENERY_BY.get(REGISTER_KIND)
ok(!!K && K.group === 'Props' && K.label === 'Cash register' && FILLER_IDS.includes('register'), `the register is a palette piece (${K?.label})`)
ok(isSolid(reg()), 'it blocks the walker')
{ const g = fillerGeometry('register'); g.computeBoundingBox(); const b = g.boundingBox!; const h = b.max.y - b.min.y, w = b.max.x - b.min.x, d = b.max.z - b.min.z
  ok(Math.abs(h - K!.h) < 0.06 && Math.abs(w - K!.w) < 0.06 && Math.abs(d - K!.d) < 0.06, `its size matches the shape (${w.toFixed(2)} x ${d.toFixed(2)} x ${h.toFixed(2)})`) }
ok(placeableOn('nyx', REGISTER_KIND) && !placeableOn('wilds', REGISTER_KIND) && !placeableOn('glade', REGISTER_KIND) && !placeableOn('green', REGISTER_KIND), 'Nyx only')
ok(paletteOf('nyx').some(s => s.k === REGISTER_KIND) && !paletteOf('wilds').some(s => s.k === REGISTER_KIND), 'in the Nyx kit, not the Wilds kit')

// the role: a register is a shop by its kind; the store keeps role + shopId (no migration: both optional)
ok(KIND_ROLE[REGISTER_KIND] === SHOP_ROLE && roleOfPiece(reg()) === SHOP_ROLE && roleOfPiece({ k: 'filler:sign' }) === null, 'a register is a shop; a sign is nothing')
ok(roleOfPiece({ k: REGISTER_KIND, role: 'table' }) === 'table', 'its own role wins over its kind')
const kept = cleanProp(reg({ role: SHOP_ROLE, shopId: 'gunshop' }))
ok(kept?.role === SHOP_ROLE && kept?.shopId === 'gunshop', `role + shopId survive the store (${JSON.stringify(kept)})`)
ok(cleanProp(reg({ shopId: 'Bad Id!' }))?.shopId === undefined && cleanProp(reg({ id: 's1', shopId: 'gunshop' }))?.shopId === undefined, 'a junk shop id, or one on a scattered piece, is dropped')
ok(cleanProp({ id: 'p2', k: 'filler:rock-large', x: 0, z: 0, q: 0, s: 1 })!.shopId === undefined && !('shopId' in cleanProp({ id: 'p2', k: 'filler:rock-large', x: 0, z: 0, q: 0, s: 1 })!), 'an old piece reads the same (no shopId key)')
ok(JSON.stringify(propsCanon([reg({ shopId: 'gunshop' })])) !== JSON.stringify(propsCanon([reg({ shopId: 'corkhouse' })])), 'a changed shop is a changed layer (sameLayer sees it)')

// the builder's picker
const shops = registerShops()
ok(shops.length === Object.keys(FRONT_SHOPS).length - 3 && shops.every(c => FRONT_SHOPS[c.ref]?.name === c.name), `the picker = the storefronts by their own names (${shops.length}: ${shops.map(c => c.ref).join(', ')})`)
ok(!shops.some(c => ['trade-co', 'manatech', 'shipyard'].includes(c.ref)) && shops.some(c => c.ref === 'smokehouse') && shops.some(c => c.ref === 'gunshop'), 'no Co. office / manatech / shipyard; the counters are in')
const def = roleDef(reg())!
ok(def === PROP_ROLES.shop && def.label === 'Shop', 'a register\'s role def is the shop one')
let ps = addProp([], { k: REGISTER_KIND, x: 3, z: 4, q: 0, s: 1, role: SHOP_ROLE })!
ps = changeProp(ps, ps[0].id, def.pick!('smokehouse'))
ok(ps[0].role === SHOP_ROLE && ps[0].shopId === 'smokehouse' && def.target!(ps[0]) === 'smokehouse', `a pick stores role + shopId (${JSON.stringify(ps[0])})`)
ps = changeProp(ps, ps[0].id, def.pick!(null))
ok(ps[0].shopId === undefined && !('shopId' in ps[0]), 'picking none clears it')

// the game: one E point per register with a shop, the doors' prompt, that shop's panel
const pois = propPois([reg({ shopId: 'gunshop' }), reg({ id: 'p2' }), reg({ id: 'p3', shopId: 'nope' }), reg({ id: 'p4', shopId: 'trade-co' }), { id: 'p5', k: 'filler:sign', x: 0, z: 0, q: 0, s: 1, role: SHOP_ROLE, shopId: 'corkhouse' }, { id: 'p6', k: 'filler:rock-large', x: 0, z: 0, q: 0, s: 1, shopId: 'corkhouse' }])
ok(pois.length === 2 && pois[0].id === 'p1' && pois[0].open === 'zone:gunshop' && pois[0].chip === 'go in' && poiPrompt(pois[0]) === 'E · The gun shop', `a register with a shop = E · The gun shop -> zone:gunshop (${JSON.stringify(pois[0])})`)
ok(pois[1]?.id === 'p5' && pois[1].open === 'zone:corkhouse', 'any piece given role shop + a shop is a counter too; a shop id without the role is nothing')
ok(!pois.some(p => ['p2', 'p3', 'p4'].includes(p.id)), 'no shop, an unknown shop, the Co. office: no E point')

// the published layer + the dev hook carry it to the continent
const pub = nyxLayerProps({ props: [reg({ role: SHOP_ROLE, shopId: 'gunshop' })] })
ok(pub.length === 1 && pub[0].shopId === 'gunshop' && propPois(pub)[0]?.open === 'zone:gunshop', 'the published Nyx layer keeps the register and its shop')
ok(cleanProps({ props: [reg({ shopId: 'gunshop' })] })[0]?.shopId === 'gunshop', 'cleanProps keeps it')
const t = nyxTestRegister(5, 6, 'corkhouse')
ok(!!t && t.k === REGISTER_KIND && t.shopId === 'corkhouse' && propPois([t])[0]?.open === 'zone:corkhouse' && nyxTestRegister(5, 6, undefined) === null, '?nyxtestregister makes one register for that shop')

// the wiring (the page, the builder)
const rd = (p: string) => readFileSync(new URL(p, import.meta.url), 'utf8')
const page = rd('../open/continent/page.tsx')
ok(/<PropPois items=\{nyxScenery\} open=\{deed\} onOpen=\{k => \(k === STATION_DOOR \? openDoor\(k\) : setDeed\(k\)\)\}/.test(page) && /deed\?\.startsWith\('zone:'\) && <ShopPanel id=\{deed\.slice\(5\)\}/.test(page), 'page: placed registers are E points; their zone: deed opens that ShopPanel')   // M336: a station piece's E is the Station's door, every other deed as before
ok(/!!poiReachRef\.current/.test(page), 'page: E at a register is not also the car\'s E')
const pm = rd('../dev/editors/place-mode.tsx')
ok(/data-testid="poi-ref"/.test(pm) && /KIND_ROLE\[c\.hand\.k\]/.test(pm), 'builder: a register goes down a shop; a selected one shows its shop picker')

// ── M345 s2: the CARD TABLE: a code-built Nyx piece whose role 'cards' sits you down at Magii (the card game at /magii)
{ const C = SCENERY_BY.get(CARD_TABLE_KIND), tab = (o: Partial<Prop> = {}): Prop => ({ id: 'p7', k: CARD_TABLE_KIND, x: 1, z: 2, q: 0, s: 1, ...o })
  ok(!!C && C.group === 'Props' && C.label === 'Card table' && FILLER_IDS.includes('card-table') && isSolid(tab()), `the card table is a solid palette piece (${C?.label})`)
  const g = fillerGeometry('card-table'); g.computeBoundingBox(); const b = g.boundingBox!
  ok(Math.abs(b.max.y - b.min.y - C!.h) < 0.06 && Math.abs(b.max.x - b.min.x - C!.w) < 0.06 && Math.abs(b.max.z - b.min.z - C!.d) < 0.06, 'its size matches the shape')
  ok(placeableOn('nyx', CARD_TABLE_KIND) && !placeableOn('wilds', CARD_TABLE_KIND) && paletteOf('nyx').some(s => s.k === CARD_TABLE_KIND), 'Nyx only, in the Nyx kit')
  ok(KIND_ROLE[CARD_TABLE_KIND] === CARDS_ROLE && roleOfPiece(tab()) === CARDS_ROLE && !roleDef(tab())?.choices, 'a card table is role cards by its kind, with no picker')
  const cp = propPois([tab(), reg({ id: 'p2', shopId: 'gunshop' })])
  ok(cp.length === 2 && cp[0].id === 'p7' && cp[0].open === MAGII_DEED && poiPrompt(cp[0]) === 'E · Sit down' && cp[0].chip === 'sit down', `E · Sit down -> ${MAGII_DEED} (${JSON.stringify(cp[0])})`)
  ok(propPois(nyxLayerProps({ props: [tab()] }))[0]?.open === MAGII_DEED, 'the published Nyx layer keeps it')
  const tt = nyxTestCardTable(5, 6); ok(!!tt && tt.k === CARD_TABLE_KIND && propPois([tt])[0]?.open === MAGII_DEED, '?nyxtestcards makes one card table')
  ok(/deed === MAGII_DEED && <CardTableView onClose=\{\(\) => setDeed\(null\)\} \/>/.test(page), 'page: the cards deed opens the card table view')
  const v = rd('../open/continent/card-table-view.tsx')
  ok(/<iframe[^>]*src="\/magi"/.test(v) && /data-testid="card-table-leave"/.test(v) && /Escape/.test(v), 'the view frames /magi (M368 s2 renamed /magii), with Leave and Esc') }

if (fails) { console.log(`\n${fails} FAILED`); process.exit(1) }
console.log('\nALL PASS')
