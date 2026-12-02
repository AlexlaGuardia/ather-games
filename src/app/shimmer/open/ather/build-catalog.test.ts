// BETA M169 s1: ONE building catalog for the garden's planning mode and Creative's Place palette.
// Run: npx tsx src/app/shimmer/open/ather/build-catalog.test.ts
import { BUILD_PIECES, buildCatalog, buildBoxes, pieceIcon, subTab, toolTab, CAT_TABS } from './build-catalog'
import { BUILD_SUBS, FURNITURE, FURNITURE_ORDER, PLAN_PIECES, isPlanned, type PieceDef } from './furniture'
import { SCENERY, SCENERY_BY, SCENERY_GROUPS } from './scenery'
let pass = 0; const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }
const same = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((x, i) => x === b[i])

// s1 = nothing new: today's 4 floor slabs + 4 wall panels, moved out of Furniture
const cat = buildCatalog()
ok(same(cat.map(g => g.sub), ['Floors', 'Walls', 'Doors', 'Windows', 'Openings + trim', 'Columns', 'Stairs', 'Railings + fences', 'Ramps + ladders', 'Roofs + ceilings', 'Foundations + decks', 'Chimney']), `only the filled sub-categories show (${cat.map(g => g.sub)})`)   // M169 s2: + Doors, Windows, Openings + trim; s3: + Stairs, Railings + fences, Ramps + ladders
ok(same(cat[0].ids, ['goldwood_slab', 'goldwood_slab_wide', 'stone_slab', 'stone_slab_wide', 'upper_floor', 'upper_floor_wide']), 'Floors = the 4 slabs + the 2 upper floors (s4)')
ok(same(cat[1].ids, ['goldwood_panel', 'goldwood_panel_wide', 'brick_panel', 'brick_panel_wide']), 'Walls = the 4 panels')
ok(FURNITURE_ORDER.every(id => !!FURNITURE[id].build === !!(FURNITURE[id].slab || FURNITURE[id].panel || FURNITURE[id].shape)), 'every slab, panel and cut piece (s2) is a building piece, nothing else is')
ok(!FURNITURE.ruin_column.build, 'the Salvaged Column stays Furniture: a shop piece with no recipe cannot be planned and paid')
ok(cat.every(g => (BUILD_SUBS as readonly string[]).includes(g.sub)), 'sub-categories are Alex\'s list')

// the garden: its plan catalog IS the building catalog
ok(same(PLAN_PIECES, BUILD_PIECES), 'the garden plans exactly the building catalog\'s pieces, in its order')
ok(BUILD_PIECES.every(isPlanned) && FURNITURE_ORDER.filter(isPlanned).length === BUILD_PIECES.length, 'isPlanned = in the building catalog')

// Creative: a 'Build' group, apart from Furniture, by the same sub-categories
ok(SCENERY_GROUPS.includes('Build') && SCENERY_GROUPS.indexOf('Build') < SCENERY_GROUPS.indexOf('Furniture'), 'Build is its own group, before Furniture')
for (const g of cat) ok(same(SCENERY.filter(s => s.group === 'Build' && s.sub === g.sub).map(s => s.k), g.ids.map(id => `piece:${id}`)), `Creative's ${g.sub} = the garden's ${g.sub}`)
ok(SCENERY.filter(s => s.group === 'Build').length === BUILD_PIECES.length, 'nothing else under Build')
ok(SCENERY.filter(s => s.group === 'Furniture').every(s => !s.sub && !BUILD_PIECES.includes(s.k.slice(6))), 'no building piece left in Furniture')
ok(SCENERY_BY.size === SCENERY.length, 'no piece in two groups (one row per key)')
ok(BUILD_PIECES.every(id => SCENERY_BY.get(`piece:${id}`)?.group === 'Build'), 'saved keys unchanged: piece:<id>')

// a piece added later shows in both places with no second list
// M169 s5 filled the last empty sub-category (Columns): the test takes the real columns out so Columns starts empty again
const noCols = Object.fromEntries(Object.entries(FURNITURE).filter(([, f]) => f.build !== 'Columns'))
const plus: Record<string, PieceDef> = { ...noCols, test_col: { name: 'T', blurb: '', recipe: [{ id: 'goldwood_plank', n: 1 }], w: 1, d: 0.2, h: 2, solid: true, wood: 'goldwood', panel: true, build: 'Columns' } }
const cat2 = buildCatalog(plus, [...FURNITURE_ORDER, 'test_col'])
ok(same(buildCatalog(noCols).map(g => g.sub), cat.map(g => g.sub).filter(x => x !== 'Columns')) && same(cat2.map(g => g.sub), cat.map(g => g.sub)) && same(cat2[5].ids, ['test_col']), 'a new `build` piece makes its sub-category appear')   // s2: Doors is filled now, so the test piece is a column

// every piece has an icon, drawn from the boxes the game draws it with
for (const id of BUILD_PIECES) {
  const bx = buildBoxes(FURNITURE[id]), ic = pieceIcon(id)
  ok(!!bx && bx.length > 0 && ic.length === bx.length * 3, `${id}: an icon face for each visible side of each box`)
  ok(ic.every(f => /^M[\d. L]+Z$/.test(f.d) && /^#[0-9a-f]{6}$/.test(f.fill)), `${id}: icon paths are clean`)
  const nums = ic.flatMap(f => f.d.match(/[\d.]+/g)!.map(Number))
  ok(nums.every(n => n >= 0 && n <= 40), `${id}: icon inside its box`)
}
ok(pieceIcon('goldwood_slab').map(f => f.d).join() !== pieceIcon('goldwood_panel').map(f => f.d).join(), 'a floor and a wall do not look alike')
ok(pieceIcon('goldwood_stool').length === 0, 'furniture draws no building icon')
// the 3D piece reads the same boxes (workshop.tsx PieceBody): a panel = wall + sill + cap, a wide goldwood slab = body + 5 seams
ok(buildBoxes(FURNITURE.goldwood_panel)!.length === 3 && buildBoxes(FURNITURE.goldwood_slab_wide)!.length === 6 && buildBoxes(FURNITURE.stone_slab_wide)!.length === 3, 'box counts match the M98b look')
ok(buildBoxes(FURNITURE.brick_panel)![0].c === '#a4573f', 'brick keeps its tint')

// M210 s2: the one panel's tabs. Every sub-category lands under exactly one of Homes / Exterior; both hold pieces; Rooms is the table's rooms
const tabbed = cat.map(g => [g.sub, subTab(g.sub)] as const)
ok(tabbed.every(([, t]) => t === 'homes' || t === 'exterior'), 'every sub-category is Homes or Exterior')
ok(same(tabbed.filter(([, t]) => t === 'exterior').map(([s]) => s), ['Railings + fences', 'Ramps + ladders', 'Foundations + decks']), `Exterior = rails/fences, ramps/ladders, foundations/decks (${tabbed.filter(([, t]) => t === 'exterior').map(([s]) => s)})`)
ok(tabbed.some(([s, t]) => s === 'Walls' && t === 'homes') && tabbed.some(([s, t]) => s === 'Roofs + ceilings' && t === 'homes'), 'walls and roofs are Homes')
ok(toolTab('railing') === 'exterior' && toolTab('floor') === 'exterior' && ['door', 'window', 'column', 'stairs', 'walls:goldwood', 'paint:plank'].every(k => toolTab(k) === 'homes'), 'tool cards: railing + open floor Exterior, the rest Homes')
ok(same(CAT_TABS, ['homes', 'rooms', 'exterior']), 'three tabs, in Alex\'s order')

console.log(`build-catalog: ${pass} pass, ${fails.length} fail`)
if (fails.length) { for (const f of fails) console.log('  FAIL', f); process.exit(1) }
