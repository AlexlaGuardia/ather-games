// VORANYX life game (M544) signed words. Every value here is Alex-signed lark MAIN, verbatim:
//   CANON/game/shimmer-lines-batch-2026-12-11b.md (stages, pairs, card) and -12-11d.md (life loop, card, wheel
//   nodes, legacy, hazards), both SIGNED ALL MAIN (athernyx 0ff44ac / 020f6ec), and -12-11e.md (s3b clarity labels +
//   help lines, SIGNED ALL MAIN athernyx dc3c309), and -12-11f.md (s4 wheel chrome, refusals, node effects, SIGNED ALL
//   MAIN athernyx f2ece80), -12-11h.md (wheel level line, legacy legend, zoom names) and -12-11i.md (home words), both SIGNED
//   ALL MAIN (athernyx 6b1685a / 2513e82), and -12-11k.md (M557 spare skin, SIGNED ALL MAIN athernyx c941993).
// lines.test.ts reads both canon files and fails if one word drifts. Do not edit a value here without a signed batch.
// `voranyx.card.cause.void` (`the void`) is RETIRED by Alex's 12-11 amendment and must never come back.

export const LINES = {
  // 12-11b A: shed stages (one set for all four elements)
  'voranyx.shed.1': 'hatchling',
  'voranyx.shed.2': 'ridged',
  'voranyx.shed.3': 'marked',
  'voranyx.shed.4': 'glowing',
  'voranyx.shed.5': 'radiant',
  // 12-11b B: pair chips, always in the wheel's clockwise order
  'voranyx.pair.manastorm': 'mana-storm',
  'voranyx.pair.stormearth': 'storm-earth',
  'voranyx.pair.earthwater': 'earth-water',
  'voranyx.pair.watermana': 'water-mana',
  // 12-11b C: memorial card (sheds line is a format: `sheds N / 5`)
  'voranyx.card.sheds': 'sheds 3 / 5',
  'voranyx.card.cause': 'how it fell',
  'voranyx.card.cause.rival': 'struck a rival',
  'voranyx.card.cause.coil': 'struck its own coil',
  // 12-11d A: life loop
  'voranyx.life.hatch': 'hatch',
  'voranyx.life.dive': 'dive',
  'voranyx.life.return': 'return',
  'voranyx.life.loop': 'loop',
  // 12-11d B: memorial card labels
  'voranyx.card.peak': 'peak length',
  'voranyx.card.time': 'time alive',
  'voranyx.card.runs': 'runs survived',
  'voranyx.card.dates': 'hatched / fell',
  // 12-11d C: wheel node names
  'voranyx.node.niche': 'niche',
  'voranyx.node.shed': 'shed',
  'voranyx.node.forage.mana': 'mana feed',
  'voranyx.node.forage.storm': 'storm feed',
  'voranyx.node.forage.earth': 'earth feed',
  'voranyx.node.forage.water': 'water feed',
  'voranyx.node.perk.mana': 'mote pull',
  'voranyx.node.perk.storm': 'bubble catch',
  'voranyx.node.perk.earth': 'dross grazer',
  'voranyx.node.perk.water': 'wide mouth',
  'voranyx.node.junction': 'second color',
  'voranyx.node.junction.outer': 'bolder second color',
  'voranyx.node.coil': 'coil',
  'voranyx.node.coil.deep': 'deep coil',
  // 12-11d D + E
  'voranyx.legacy.label': 'legacy',
  'voranyx.hazard.grey': 'grey patch',
  'voranyx.hazard.giant': 'sleeping giant',
  'voranyx.card.cause.giant': 'struck a sleeping giant',
  // 12-11e A: s3b clarity labels (countdown is a format: `return N s`)
  'voranyx.ui.points': 'points',
  'voranyx.ui.banks': 'banks',
  'voranyx.ui.countdown': 'return 42 s',
  'voranyx.ui.sink': 'returning, can still be hit',
  'voranyx.ui.back': 'back',
  'voranyx.ui.name': 'name',
  'voranyx.ui.key.return': 'return',
  // 12-11e B: help lines (points + points2 stack as two lines)
  'voranyx.help.points': 'points come from growing in a run.',
  'voranyx.help.points2': 'return keeps them. a fall loses them.',
  'voranyx.help.return': 'return opens after 60 s of a run.',
  'voranyx.help.sheds': 'sheds: how many of its five a serpent reached.',
  'voranyx.help.stage': 'the word in the chip is the stage its last shed gave it.',
  'voranyx.help.legacy': 'legacy: free points every new hatch starts with, from the sheds of the fallen.',
  // 12-11f A: wheel chrome
  'voranyx.ui.wheel': 'wheel',
  'voranyx.ui.buy': 'buy',
  'voranyx.ui.full': 'full',
  // 12-11f B: buy refusals (seeds takes the build's `(n / 150)` suffix)
  'voranyx.why.locked': 'not on this serpent\'s wheel',
  'voranyx.why.max': 'full',
  'voranyx.why.unreachable': 'needs a bought node beside it',
  'voranyx.why.shedorder': 'needs the shed before it',
  'voranyx.why.seeds': 'needs 150 seeds of that color',
  'voranyx.why.shedsdone': 'no shed left to show it',
  'voranyx.why.junctioninner': 'needs second color at level 2',
  'voranyx.why.points': 'not enough points',
  'voranyx.why.legacyshed': 'legacy can\'t buy a shed',
  // 12-11f C: node effects (shown beside the picked node's name)
  'voranyx.fx.niche': 'your first color, yours for life',
  'voranyx.fx.shed': 'lets you grow bigger. the third level is a shed',
  'voranyx.fx.feed.mana': 'mana seeds feed you more',
  'voranyx.fx.feed.storm': 'storm seeds feed you more',
  'voranyx.fx.feed.earth': 'earth seeds feed you more',
  'voranyx.fx.feed.water': 'water seeds feed you more',
  'voranyx.fx.perk.mana': 'pulls motes in from farther',
  'voranyx.fx.perk.storm': 'mana bubbles from the fallen feed you more',
  'voranyx.fx.perk.earth': 'dross feeds you more',
  'voranyx.fx.perk.water': 'you eat from a little farther out',
  'voranyx.fx.coil': 'tightens your turn, never past a hatchling\'s',
  'voranyx.fx.coil.deep': 'tightens your turn more, never past a hatchling\'s',
  'voranyx.fx.junction': 'a second color on crest and fins, at your next shed',
  'voranyx.fx.junction.outer': 'the second color grows bolder, at your next shed',
  // 12-11m: M559 past radiant a junction level shows at once (SIGNED ALL MAIN athernyx 8becf87); picked by junctionFxKey
  'voranyx.fx.junction.inner.radiant': 'a second color on crest and fins, at once',
  'voranyx.fx.junction.outer.radiant': 'the second color grows bolder, at once',
  // 12-11h: wheel level line (a format: `level N of M`), legacy legend row, zoom button names (SIGNED ALL MAIN athernyx 6b1685a)
  'voranyx.wheel.level': 'level 1 of 3',
  'voranyx.legend.legacy': 'legacy pays it',
  'voranyx.zoom.in': 'zoom in',
  'voranyx.zoom.out': 'zoom out',
  // 12-11i: home words (SIGNED ALL MAIN athernyx 2513e82). Chip register is lowercase; a TITLE capitalises in code (titleCase)
  'voranyx.home.caverns': 'Voranyx Caverns',
  'voranyx.home.memorial': 'memorial',
  'voranyx.home.nest': 'nest',
  'voranyx.home.settings': 'settings',
  'voranyx.home.el.mana': 'mana',
  'voranyx.home.el.storm': 'storm',
  'voranyx.home.el.earth': 'earth',
  'voranyx.home.el.water': 'water',
  // 12-11k: M557 the spare skin (SIGNED ALL MAIN athernyx c941993). The regrow chip is a format: `skin N s`
  'voranyx.node.barrier': 'spare skin',
  'voranyx.fx.barrier': 'eat your own color to grow a spare skin, a hit tears it instead of you',
  'voranyx.hud.skin.ready': 'spare skin',
  'voranyx.hud.skin.torn': 'skin torn',
  'voranyx.hud.skin.regrow': 'skin 24 s',
  'voranyx.hud.skin.early': 'skin grown',
} as const

export type LineKey = keyof typeof LINES
export const line = (k: LineKey): string => LINES[k]

// lark 12-11m: a junction node's effect line by the serpent's radiant state. Before radiant the signed 12-11f
// `at your next shed` lines stay; past radiant (5th shed) the level shows at once, so the `.radiant` variants.
export const junctionFxKey = (outer: boolean, radiant: boolean): LineKey =>
  radiant ? (outer ? 'voranyx.fx.junction.outer.radiant' : 'voranyx.fx.junction.inner.radiant')
    : (outer ? 'voranyx.fx.junction.outer' : 'voranyx.fx.junction')

// the signed `sheds 3 / 5` row is a format: N sheds reached of the five
export const shedsLine = (n: number): string => LINES['voranyx.card.sheds'].replace('3', String(n))

// the signed `return 42 s` row is a format: the locked return chip counting down, one chip whose text changes
export const countdownLine = (n: number): string => LINES['voranyx.ui.countdown'].replace('42', String(n))

// the signed `level 1 of 3` row is a format: N bought of M (full reads `level 3 of 3`, no arrow: the price shows the next buy)
export const levelLine = (n: number, m: number): string => LINES['voranyx.wheel.level'].replace(/\d+ of \d+/, `${n} of ${m}`)

// the signed `skin 24 s` row is a format: the regrow countdown after a tear, one chip whose number changes
export const skinRegrowLine = (n: number): string => LINES['voranyx.hud.skin.regrow'].replace('24', String(n))

// 12-11i note: a chip word shown as a TITLE takes its capital in code, never in the signed row
export const titleCase = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1)
