// M339: Alex's yay'd UI sounds reach the game. The pure rules (which panel skips the generic sound, a trade's sound, the
// map's zoom gap, a HUD line's sound, a struck journal line) + a wiring gate: each id below has a play site in the game's
// source, and the generic sounds stay off the panels that sound for themselves.
// Run: npx tsx src/app/shimmer/open/shared/ui-sounds.test.ts
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { genericPanelSound, tradeSound, zoomSounds, MAP_ZOOM_GAP } from './ui-sounds'
import { saySound } from './hud-say'
import { newlyStruck, type JournalEntry } from './journal'
import { SOUNDS } from './sfx'

let fails = 0
const ok = (c: boolean, m: string) => { if (!c) { fails++; console.log('FAIL', m) } else console.log('ok  ', m) }

// generic panel sounds: the bag, a shop and the map sound for themselves (a shop closes with the generic one)
ok(genericPanelSound('greg', null) === 'ui-panel-open', 'a plain panel opens with ui-panel-open')
ok(genericPanelSound(null, 'greg') === 'ui-panel-close', 'a plain panel closes with ui-panel-close')
for (const k of ['pack', 'shop', 'map']) ok(genericPanelSound(k, null) === null, `${k} opening skips the generic open`)
for (const k of ['pack', 'map']) ok(genericPanelSound(null, k) === null, `${k} closing skips the generic close`)
ok(genericPanelSound(null, 'shop') === 'ui-panel-close', 'a shop closes with the generic close (no shop-close row)')
ok(genericPanelSound('greg', 'pack') === null && genericPanelSound(null, null) === null, 'panel to panel / nothing to nothing: silent')

// trades
ok(tradeSound('buy', true) === 'shop-buy' && tradeSound('sell', true) === 'shop-sell', 'a trade that moved something = buy / sell')
ok(tradeSound('buy', false) === 'shop-deny' && tradeSound('sell', false) === 'shop-deny', 'a refused trade = shop-deny')

// map zoom gap
ok(zoomSounds(1, -1) && !zoomSounds(1 + MAP_ZOOM_GAP / 2, 1) && zoomSounds(1 + MAP_ZOOM_GAP, 1), 'map-zoom: one per gap')
// Alex 12-01 "the sound of the map scrolling is terrible, take it out for now": muted by status (play() sounds yay only),
// the row, its files, its pick and the play site all stay so a yay brings it back
const mz = SOUNDS.find(r => r.id === 'map-zoom')
ok(mz?.status === 'nay' && !!mz.files?.length && !!mz.picks?.length, 'map-zoom is muted (nay) with its files + pick kept')
ok(SOUNDS.filter(r => /^map-(zoom|pan|scroll|drag)/.test(r.id) && r.status === 'yay').length === 0, 'no map scroll/pan sound is live')

// HUD lines
ok(saySound({ kind: 'info', text: 'Ground bought.' }) === 'toast', 'an info line = toast')
ok(saySound({ kind: 'info', text: 'Your bag is full.' }) === 'bag-full', "'Your bag is full.' = bag-full, not toast")
ok(saySound({ kind: 'info', text: 'Your bag is full: no room for the old floor.' }) === 'bag-full', 'every bag-full wording')
ok(saySound({ kind: 'morel', text: 'hm' }) === 'morel-chime', 'morel keeps its chime')
for (const k of ['item', 'zone', 'chat', 'caption'] as const) ok(saySound({ kind: k, text: 'x' }) === null, `${k} lines are silent`)

// journal: a line struck
const e = (id: string, struck?: boolean): JournalEntry => ({ id, hand: 'keeper', title: id, note: '', where: null, struck })
ok(newlyStruck([e('a'), e('b')], [e('a', true), e('b')]).join() === 'a', 'open -> struck = done')
ok(newlyStruck([e('a', true)], [e('a', true)]).length === 0, 'already struck: not again')
ok(newlyStruck([], [e('a', true)]).length === 0, 'a line that arrives struck (a load) is not a done')

// wiring gate: every yay'd UI id the game owns has a play site (a literal in a sfx / useMountSound / saySound / tradeSound call)
const root = join(__dirname, '..')
const src = (p: string) => readFileSync(join(root, p), 'utf8')
const SITES: Record<string, string[]> = {
  'shared/bag.tsx': ['bag-item-pick', 'bag-item-drop'],
  'pack.tsx': ['bag-open', 'bag-close', 'journal-page'],
  'character-panel.tsx': ['bag-equip'],
  'shared/game-hud.tsx': ['hotbar-select', 'quest-done'],
  'shared/hud-say.ts': ['bag-full', 'toast'],
  'business/shop-panel.tsx': ['shop-open'],
  'shared/ui-sounds.ts': ['shop-buy', 'shop-sell', 'shop-deny'],
  'ather/panels.tsx': ['map-open', 'map-close'],
  'continent/map.tsx': ['map-open', 'map-close'],
  '../ui/pan-zoom-view.tsx': ['map-zoom'],
  'shared/play-together.tsx': ['chord-invite-in'],
  'keeper-creator.tsx': ['creator-pick', 'creator-confirm'],
  'quest-bang.tsx': ['quest-bang'],
  'shared/pad-bridge.tsx': ['menu-move'],
  'continent/page.tsx': ['start-card-tap'],
}
for (const [f, ids] of Object.entries(SITES)) { const s = src(f); for (const id of ids) ok(s.includes(`'${id}'`), `${id} has a play site in ${f}`) }
ok(/sfx\(tradeSound\(/.test(src('shared/shop-grid.tsx')), 'the shop grid plays tradeSound')
ok(/data-sfx-own/.test(src('shared/shop-grid.tsx')) && /data-sfx-own/.test(src('shared/bag.tsx')), 'buttons with their own sound are marked')
ok(/!t\.closest\('\[data-sfx-own\]'\)/.test(src('ather/page.tsx')), 'the garden tap skips [data-sfx-own] buttons')
ok(/genericPanelSound\(/.test(src('ather/page.tsx')), 'the garden panel sound goes through genericPanelSound')
const wired = Object.values(SITES).flat()
for (const id of new Set(wired)) ok(SOUNDS.find(r => r.id === id)?.area === 'ui', `${id} is a ui row in sounds.json`)

console.log(fails ? `\n${fails} FAILED` : '\nall pass')
if (fails) process.exit(1)
