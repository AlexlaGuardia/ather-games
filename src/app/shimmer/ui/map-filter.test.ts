// Run: npx tsx src/app/shimmer/ui/map-filter.test.ts
import { parseHidden, toggleHidden, MAP_ICON_KINDS } from './map-filter'
let pass = 0; const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }
ok(parseHidden(null).length === 0 && parseHidden('waymark').length === 0, 'junk is not a filter')
ok(JSON.stringify(parseHidden(['waymark', 'bogus', 'waymark', 7, 'settlement'])) === '["waymark","settlement"]', 'unknown kinds + repeats dropped')
ok(parseHidden(['player']).length === 0, 'the player can never be hidden (stored)')
ok(JSON.stringify(toggleHidden([], 'mate')) === '["mate"]', 'toggle hides')
ok(toggleHidden(['mate'], 'mate').length === 0, 'toggle restores')
ok(toggleHidden([], 'player').length === 0, 'the player can never be hidden (clicked)')
ok(MAP_ICON_KINDS.includes('gate') && MAP_ICON_KINDS.includes('waymark'), 'gates + waymarks are in the family (M399)')
console.log(`map-filter: ${pass} pass, ${fails.length} fail`)
for (const f of fails) console.log('  x ' + f)
if (fails.length) process.exit(1)
