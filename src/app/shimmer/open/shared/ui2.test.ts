// ui2.ts (M362 s3). Run: npx tsx src/app/shimmer/open/shared/ui2.test.ts
import { existsSync, readFileSync } from 'fs'
import { ui2From, ui2Icon, UI2_ICONS, UI2_FRAME, UI2_SLOT, UI2_PLAQUE } from './ui2'
import { itemDef } from './inventory'
let pass = 0
const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }

// the flag: only ?ui2=1, default OFF
ok(ui2From('?ui2=1'), 'ui2=1 on')
ok(ui2From('?hour=14&ui2=1'), 'ui2=1 among others on')
ok(!ui2From(''), 'no flag = off')
ok(!ui2From('?ui2=0'), 'ui2=0 off')
ok(!ui2From('?ui2=true'), 'only 1 turns it on')
// the icons: the kit's four, only with the flag, every other item keeps its own
for (const id of Object.keys(UI2_ICONS)) {
  ok(itemDef(id).name !== id.replace(/_/g, ' '), `${id} is a real item`)
  ok(ui2Icon(id, 'own.svg', true) === UI2_ICONS[id], `${id} kit icon with flag`)
  ok(ui2Icon(id, 'own.svg', false) === 'own.svg', `${id} own icon without flag`)
}
ok(Object.keys(UI2_ICONS).length === 12, 'twelve redone icons (s2 four + s4 eight)')
ok(ui2Icon('repeater', '/open/icons/repeater.svg', true) === '/open/icons/repeater.svg', 'an item outside the kit keeps its icon')
// M362 s4: every item in the pilot bag (scripts/m362-pack-ui2-check.mts IDS + the waymark) has a kit icon, and each one
// replaces a real own icon (an svg in public/), so the flag-off pack shows today's
const PILOT_BAG = ['waymark', 'raw_mana_shard', 'water_crystal', 'earth_crystal', 'violet_crystal', 'storm_crystal', 'fuli_powder', 'golden_tonic', 'aqual_sauce', 'kael_invite', 'storm_broth', 'shard_salt']
for (const id of PILOT_BAG) {
  ok(ui2Icon(id, itemDef(id).icon, true).startsWith('/open/ui2/'), `${id}: kit icon in the pilot bag`)
  ok(existsSync(`public${itemDef(id).icon}`) && ui2Icon(id, itemDef(id).icon, false) === itemDef(id).icon, `${id}: flag off = its own icon`)
}
ok(new Set(Object.values(UI2_ICONS)).size === Object.keys(UI2_ICONS).length, 'no two items share a kit icon')
// every kit file the code names is in public/
const files = [UI2_FRAME.src, UI2_PLAQUE, ...Object.values(UI2_SLOT), ...Object.values(UI2_ICONS)]
for (const f of files) ok(existsSync(`public${f}`), `public${f} exists`)
// the CSS names the same files and the same slice
const css = readFileSync(new URL('./ui2.css', import.meta.url), 'utf8')
ok(css.includes(`url(${UI2_FRAME.src}) ${UI2_FRAME.slice} fill / ${UI2_FRAME.border}px`), 'css border-image = UI2_FRAME')
for (const f of Object.values(UI2_SLOT)) ok(css.includes(f), `css uses ${f}`)
ok(!/filter\s*:/.test(css), 'no css filter (UHD 630)')

console.log(`ui2: ${pass} pass, ${fails.length} fail`); for (const f of fails) console.log('  FAIL', f)
process.exit(fails.length ? 1 : 0)
