// VORANYX life game (M544) signed words. Every value here is Alex-signed lark MAIN, verbatim:
//   CANON/game/shimmer-lines-batch-2026-12-11b.md (stages, pairs, card) and -12-11d.md (life loop, card, wheel
//   nodes, legacy, hazards), both SIGNED ALL MAIN (athernyx 0ff44ac / 020f6ec), and -12-11e.md (s3b clarity labels +
//   help lines, SIGNED ALL MAIN athernyx dc3c309).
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
} as const

export type LineKey = keyof typeof LINES
export const line = (k: LineKey): string => LINES[k]

// the signed `sheds 3 / 5` row is a format: N sheds reached of the five
export const shedsLine = (n: number): string => LINES['voranyx.card.sheds'].replace('3', String(n))

// the signed `return 42 s` row is a format: the locked return chip counting down, one chip whose text changes
export const countdownLine = (n: number): string => LINES['voranyx.ui.countdown'].replace('42', String(n))
