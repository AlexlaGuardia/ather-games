// Run: npx tsx src/app/shimmer/open/ather/glade-greg-talk.test.ts
// M68 s2: Greg's tutorial talk walked like a keeper would: welcome (4 lines) -> Moglins? / Spirits? -> The Wilds? only after
// both -> goodbye; every bubble is a SIGNED line; M282 s2 (meaning moved): Spirits? hands nothing now (.1, .2, .6); the grimoire
// beat (greg.grimoire.1-4) runs once the garden is folded and hands it on reaching .2, only once (a replay, a
// reload, a keeper who already owns a pedestal = no second); a full bag refuses the step and records nothing; leaving
// mid-branch replays it; a legacy keeper never sees the tutorial.
import { readFileSync } from 'fs'
import { tutStart, tutNode, advance, grimoireGift, grimoireOwed, afterGrimoire, afterSeeds, seedsOwed, seedPicked, handGrimoire, bedOwed, bedGiven, SEEDS_PICK, SEEDS_REACT, BRANCH_LINES, BRANCH_IDS, GRIMOIRE_AT, GRIMOIRE_LINES, type TutCursor } from './glade-greg-talk'
import { FOLD_TEXT } from './garden-fold'
import { freshTut, legacyTut, gift, gregScreen, parseTut, type Tut } from './glade-tutorial'
import { GLADE_LINES, line } from './glade-tutorial-lines'
import { ANSWERS } from './greg-talk'
import { FURNITURE, PIECE_JOBS } from './furniture'
let pass = 0, fail = 0
const ok = (c: unknown, m: string) => { if (c) pass++; else { fail++; console.log('FAIL', m) } }
const signed = new Set(Object.values(GLADE_LINES).map(l => l.text))

/** A tiny keeper: holds the tutorial, the cursor, a bag count of pedestals; picks options by label. */
function keeper(t0: Tut, opts: { owns?: boolean; bagFull?: boolean; home?: () => void } = {}) {
  const k = { t: t0, c: tutStart(t0) as TutCursor | null, pedestals: opts.owns ? 1 : 0, bubbles: [] as string[], bagFull: !!opts.bagFull, panels: 0, beds: 0 }
  const acts = {
    set: (t: Tut) => { k.t = t },
    go: (c: TutCursor | null) => { k.c = c },
    grimoire: () => {
      const g = grimoireGift(k.t.gifts.includes('grimoire'), k.pedestals > 0)
      if (!g.record) return true
      if (g.give) { if (k.bagFull) return false; k.pedestals++ }
      k.t = handGrimoire(k.t); return true
    },
    home: opts.home,
    pickSeed: () => { k.panels++ },   // M282 s3: the pick panel opened (the page draws it; a pick = seedPicked + the react cursor)
    bed: () => { if (k.bagFull) return false; k.beds++; k.t = bedGiven(k.t); return true },   // M282 s4: a Spirit Bed into the bag
  }
  const node = () => tutNode(k.t, k.c!, acts)
  const labels = () => node().options.map(o => o.label)
  const pick = (label: string) => { const o = node().options.find(x => x.label === label); if (!o) throw new Error(`no option ${label} (have ${labels().join(' / ')})`); o.pick() }
  const read = () => { const n = node(); k.bubbles.push(n.line); return n }
  return { k, node, labels, pick, read, acts }
}
const A = line('greg.b1.choice.a'), B = line('greg.b1.choice.b'), C = line('greg.b1.choice.c')

// ── the full walk ──
let K = keeper(freshTut())
ok(K.k.c?.b === 'welcome' && K.k.c.i === 0, 'a newborn starts on welcome .1')
for (let i = 0; i < BRANCH_LINES.welcome - 1; i++) { ok(K.labels().join() === ANSWERS.more, `welcome .${i + 1} offers only "${ANSWERS.more}"`); K.read(); K.pick(ANSWERS.more) }
K.read()
ok(K.k.t.greg.welcome, 'reaching welcome .4 marks it heard')
ok(K.labels().join() === [A, B, ANSWERS.bye].join(), `welcome .4 offers Moglins? / Spirits? / goodbye (${K.labels().join(' / ')})`)
ok(!K.labels().includes(C), 'The Wilds? is not offered before both are heard')
K.pick(A)
for (let i = 0; i < BRANCH_LINES.moglins - 1; i++) { K.read(); K.pick(ANSWERS.more) }
K.read(); ok(K.k.t.greg.moglins, 'reaching moglins .3 marks it heard')
K.pick(ANSWERS.more)
ok(K.k.c?.b === 'hub' && K.read().line === line('greg.b1.hub.back'), 'back at the hub: "Now then. Where were we?"')
ok(K.labels().join() === [B, ANSWERS.bye].join(), `the hub now offers Spirits? and goodbye only (${K.labels().join(' / ')})`)
K.pick(B)
const sp: string[] = []
for (let i = 0; i < BRANCH_LINES.spirits - 1; i++) { sp.push(K.read().line); K.pick(ANSWERS.more) }
sp.push(K.read().line)
ok(sp.join('|') === ['greg.b1.spirits.1', 'greg.b1.spirits.2', 'greg.b1.spirits.6'].map(line).join('|'), 'M282: Spirits? = .1, .2, then the closer .6')
ok(K.k.pedestals === 0 && !K.k.t.gifts.includes('grimoire'), 'M282: Spirits? hands no grimoire now')
ok(K.k.t.greg.spirits, 'reaching spirits .6 marks it heard')
K.pick(ANSWERS.more)
ok(K.labels().join() === [C, ANSWERS.bye].join(), `both heard: the hub offers The Wilds? (${K.labels().join(' / ')})`)
K.pick(C)
for (let i = 0; i < BRANCH_LINES.wilds - 1; i++) { K.read(); K.pick(ANSWERS.more) }
K.read(); ok(K.k.t.greg.wilds, 'reaching wilds .5 marks the Wilds heard')
ok(K.labels().join() === ANSWERS.bye, 'wilds .5 offers goodbye only')
K.pick(ANSWERS.bye); ok(K.k.c === null, 'goodbye closes the tutorial talk')
ok(K.k.bubbles.every(b => signed.has(b)), 'every bubble is a signed line')
ok(K.k.bubbles.length === 4 + 3 + 1 + 3 + 4, `the walk shows each line once (${K.k.bubbles.length})`)
ok(tutStart(K.k.t) === null && gregScreen(K.k.t).kind === 'pending', 'after the Wilds Greg is back to his ordinary talk (pending bark)')
ok(K.k.pedestals === 0, 'Beat 1 handed no pedestal')

// ── M282 s2: the grimoire beat, the moment the garden is folded ──
const walked = K.k.t
ok(!grimoireOwed(walked), 'not owed before the fold')
const folded: Tut = { ...walked, m70: 'thanked', fs: 'done', folded: true, garden: 'owed' }
ok(grimoireOwed(folded), 'owed once the garden is folded')
let homes = 0
K = keeper(folded, { home: () => { homes++ } })
ok(K.k.c?.b === 'grimoire' && K.k.c.i === 0, 'the folded keeper\'s talk starts on greg.grimoire.1 (first in the chain)')
ok(K.node().scene === line('greg.grimoire.scene'), '.1 carries the moved [SCENE] (the tablet out of his coat)')
const gl: string[] = []
for (let i = 0; i < GRIMOIRE_LINES - 1; i++) {
  gl.push(K.read().line)
  ok(K.k.pedestals === (i >= 1 ? 1 : 0), `pedestal count on grimoire .${i + 1} (handed as .2 shows, the signed 'right down here')`)
  ok(K.labels().join() === ANSWERS.more, `grimoire .${i + 1} offers only "${ANSWERS.more}"`); K.pick(ANSWERS.more)
}
gl.push(K.read().line)
ok(gl.join('|') === [1, 2, 3, 4].map(n => line(`greg.grimoire.${n}`)).join('|'), 'greg.grimoire.1-4 in order')
ok(K.k.pedestals === 1 && K.k.t.gifts.includes('grimoire'), '.2 handed ONE pedestal')
// M282 s3 (meaning moved: s2's "To my garden" after .4 now waits on the seed bag): .4 runs on into greg.seeds
ok(afterGrimoire(K.k.t)?.b === 'seeds' && K.labels().join() === ANSWERS.more, 'after .4 the answer is "And then?" into the seed bag (the s3 hook)')
ok(seedsOwed(K.k.t), 'the bag is owed from the hand-over (.2): walked off before .4 = the bag next time')
K.pick(ANSWERS.more); ok(K.k.c?.b === 'seeds' && K.k.c.i === 0, '.4 answered: greg.seeds.1')
ok(!grimoireOwed(K.k.t) && tutStart(K.k.t)?.b === 'seeds', 'the grimoire fires once; walked off here, Greg starts on the seed bag')
ok(K.read().line === line('greg.seeds.1') && K.node().scene === line('greg.seeds.scene'), 'greg.seeds.1 with its [SCENE] (the cloth bag, Blue sniffs)')
K.pick(ANSWERS.more); ok(K.k.c?.i === SEEDS_PICK && K.read().line === line('greg.seeds.2'), 'then greg.seeds.2')
ok(K.k.panels === 0, 'no panel before .2 is answered'); K.pick(ANSWERS.more)
ok(K.k.panels === 1 && K.k.c?.i === SEEDS_PICK && seedsOwed(K.k.t), '.2 answered: the pick panel opens, nothing recorded until a pick')
K.k.t = seedPicked(K.k.t); K.k.c = { b: 'seeds', i: SEEDS_REACT }   // the page: seed into the bag, then the reaction
ok(K.read().line === line('greg.seeds.react') && !seedsOwed(K.k.t) && K.k.t.bag === 'done', 'picked: greg.seeds.react, the bag is done')
// M282 s4 (meaning moved: s3's "To my garden" after the reaction now waits on the spirit bed): the reaction runs on into greg.bed
ok(bedOwed(K.k.t) && afterSeeds(K.k.t)?.b === 'bed' && K.labels().join() === ANSWERS.more, 'after the reaction the answer is "And then?" into the spirit bed (the s4 hook)')
ok(K.k.beds === 0, 'no bed before the reaction is answered'); K.pick(ANSWERS.more)
ok(K.k.beds === 1 && K.k.t.bed === 'done' && !bedOwed(K.k.t), 'the reaction answered: ONE Spirit Bed in the bag, recorded (the script trigger: seeds.react finished)')
ok(K.k.c?.b === 'bed' && K.k.c.i === 0 && K.read().line === line('greg.bed.1') && K.node().scene === line('greg.bed.scene'), 'greg.bed.1 with its [SCENE] (he sets the bed down, pats the rim)')
K.pick(ANSWERS.more); ok(K.k.c?.i === 1 && K.read().line === line('greg.bed.2') && K.k.beds === 1, 'then greg.bed.2, no second bed')
ok(K.labels().join() === FOLD_TEXT.go, 'after greg.bed.2 the answer is "To my garden"')
K.pick(FOLD_TEXT.go); ok(K.k.c === null && homes === 1, '"To my garden" closes the talk and goes home')
ok(!grimoireOwed(K.k.t) && !seedsOwed(K.k.t) && !bedOwed(K.k.t) && !['grimoire', 'seeds', 'bed'].includes(tutStart(K.k.t)?.b ?? ''), 'fires once: neither the grimoire, the bag nor the bed again')
ok(afterSeeds(K.k.t) === null, 'a handed bed never chains again')
ok(parseTut(JSON.parse(JSON.stringify(K.k.t)))?.bed === 'done' && parseTut(JSON.parse(JSON.stringify({ ...K.k.t, bed: 'x' })))?.bed === undefined, 'the bed survives a save; a junk value reads as not handed')
// walked off on the reaction (or picked before s4): Greg starts on greg.bed.1 and hands it as .1 is answered
{
  const picked: Tut = { ...folded, gifts: ['grimoire'], bag: 'done' }
  const W = keeper(picked)
  ok(W.k.c?.b === 'bed' && W.k.c.i === 0 && W.read().line === line('greg.bed.1'), 'picked, bed not handed: his next E starts on greg.bed.1')
  W.pick(ANSWERS.more); ok(W.k.beds === 1 && W.k.t.bed === 'done' && W.k.c?.i === 1, 'resumed: .1 answered hands ONE bed, then .2')
  const F = keeper(picked, { bagFull: true }); F.pick(ANSWERS.more)
  ok(F.k.beds === 0 && F.k.c?.i === 0 && bedOwed(F.k.t), 'bag full: Greg holds on bed.1, nothing given, still owed')
  F.k.bagFull = false; F.pick(ANSWERS.more); ok(F.k.beds === 1 && F.k.c?.i === 1, 'room made: the next "And then?" hands it')
  const R = keeper({ ...picked, bag: 'owed' }); ok(R.k.c?.b === 'seeds', 'bag still owed: the seed bag first, never the bed')
  ok(!bedOwed({ ...legacyTut(), bag: 'done' }) && !bedOwed({ ...folded }), 'a legacy keeper and a keeper never offered the bag: no bed')
}
ok(afterGrimoire(K.k.t) === null, 'a picked bag never chains again')
ok(parseTut(JSON.parse(JSON.stringify(K.k.t)))?.bag === 'done' && parseTut(JSON.parse(JSON.stringify({ ...K.k.t, bag: 'x' })))?.bag === undefined, 'the bag survives a save; a junk value reads as never offered')
ok(!seedsOwed({ ...legacyTut(), bag: 'owed' }) && afterGrimoire(legacyTut()) === null, 'a legacy keeper never hears the bag')
ok(!K.k.bubbles.some(b => !signed.has(b)), 'every seed-bag bubble is a signed line')
ok(!K.k.bubbles.some(b => ['This is a grimoire.', 'getting in the way of my research', 'goes in there'].some(x => b.includes(x))), 'the retired b1 lines never appear')
K = keeper(folded); for (let i = 0; i < GRIMOIRE_LINES - 1 + 1; i++) K.pick(ANSWERS.more)
K.k.t = seedPicked(K.k.t); K.k.c = { b: 'seeds', i: SEEDS_REACT }; K.pick(ANSWERS.more); K.pick(ANSWERS.more)
ok(K.k.c?.b === 'bed' && K.k.c.i === 1 && K.labels().join() === ANSWERS.bye, 'no home act (Greg talked to later): goodbye after greg.bed.2')
// a keeper handed the grimoire in the old Beat 1 (a pre-M282 save) and a legacy keeper never hear it
ok(!grimoireOwed({ ...folded, gifts: ['grimoire'] }) && !grimoireOwed(legacyTut()), 'pre-M282 (handed in Beat 1) + legacy: not owed')

// ── replay + reload never re-gift ──
const saved = parseTut(JSON.parse(JSON.stringify({ ...folded, gifts: ['grimoire'] })))!   // left on .3 after the gift, reloaded
K = keeper(saved); K.k.pedestals = 1
ok(K.k.c?.b !== 'grimoire', 'left after the hand-over: the beat is not replayed')

// ── a keeper who already crafted one from the old recipe keeps it, gets no second ──
K = keeper(folded, { owns: true })
for (let i = 0; i < GRIMOIRE_AT; i++) K.pick(ANSWERS.more)
ok(K.k.pedestals === 1 && K.k.t.gifts.includes('grimoire'), 'an owned pedestal counts as THE pedestal: no second, gift recorded')

// ── a full bag refuses the step and records nothing ──
K = keeper(folded, { bagFull: true })
for (let i = 0; i < GRIMOIRE_AT; i++) K.pick(ANSWERS.more)
ok(K.k.c?.i === GRIMOIRE_AT - 1 && !K.k.t.gifts.includes('grimoire') && K.k.pedestals === 0, 'bag full: Greg holds on .1, nothing given, nothing recorded')
ok(tutStart(K.k.t)?.b === 'grimoire', 'bag full: still owed next time')
K.k.bagFull = false; K.pick(ANSWERS.more)
ok(K.k.c?.i === GRIMOIRE_AT && K.k.pedestals === 1, 'room made: the next "And then?" hands it')

// ── the signed file, word for word (script 'Retires / moves' applied) ──
const m282 = (() => { try { return readFileSync('/root/athernyx/CANON/game/shimmer-quest-glade-tutorial-m282.md', 'utf8') } catch { return null } })()
if (m282 !== null) for (const [id, who] of [['greg.seeds.1', 'GREG'], ['greg.seeds.2', 'GREG'], ['greg.seeds.react', 'GREG'], ['greg.seeds.ui.title', 'UI'], ['greg.seeds.ui.prompt', 'UI']]) ok(m282.includes(`\`${id}\` ${who}: ${line(id)}`), `${id} is the signed line word for word`)
if (m282 !== null) ok(m282.includes(`[SCENE: ${line('greg.seeds.scene')}]`), 'greg.seeds [SCENE] word for word')
if (m282 !== null) for (const n of [1, 2]) ok(m282.includes(`\`greg.bed.${n}\` GREG: ${line(`greg.bed.${n}`)}`), `greg.bed.${n} is the signed line word for word`)
if (m282 !== null) ok(m282.includes(`[SCENE: ${line('greg.bed.scene')}]`), 'greg.bed [SCENE] word for word')
if (m282 !== null) ok(!/planter/i.test(line('greg.bed.1') + line('greg.bed.2')) && FURNITURE.spirit_planter.name === 'Spirit Bed', 'the word is spirit bed, never planter (glossary 11-24); the bag shows "Spirit Bed"')
if (m282 !== null) for (let n = 1; n <= 4; n++) ok(m282.includes(`\`greg.grimoire.${n}\` GREG: ${line(`greg.grimoire.${n}`)}`), `greg.grimoire.${n} is the signed line word for word`)
else console.log('(m282 canon file not readable here: canon assert skipped)')
for (const n of [3, 4, 5]) ok(!GLADE_LINES[`greg.b1.spirits.${n}`], `greg.b1.spirits.${n} retired`)

// ── guard table + legacy + leaving at the welcome ──
ok(JSON.stringify(grimoireGift(true, false)) === JSON.stringify({ record: false, give: false }), 'already given: nothing')
ok(JSON.stringify(grimoireGift(false, true)) === JSON.stringify({ record: true, give: false }), 'owns one: record only')
ok(JSON.stringify(grimoireGift(false, false)) === JSON.stringify({ record: true, give: true }), 'fresh: record + give')
ok(tutStart(legacyTut()) === null, 'a legacy keeper never sees the tutorial talk')
K = keeper(freshTut()); K.pick(ANSWERS.more)
ok(!K.k.t.greg.welcome && tutStart(K.k.t)?.b === 'welcome', 'leaving during the welcome replays it from .1')
// advance on a last line / the hub does nothing
const before = JSON.stringify(K.k); advance(K.k.t, { b: 'hub', i: 0 }, K.acts); advance(K.k.t, { b: 'wilds', i: BRANCH_LINES.wilds - 1 }, K.acts)
ok(JSON.stringify(K.k) === before, 'advance past a last line (or on the hub) is a no-op')
// every id the talk reads exists
for (const b of Object.keys(BRANCH_IDS) as (keyof typeof BRANCH_IDS)[]) { ok(BRANCH_IDS[b].length === BRANCH_LINES[b], `${b}: ids = count`); for (const i of BRANCH_IDS[b]) ok(GLADE_LINES[`greg.b1.${b}.${i}`], `line greg.b1.${b}.${i} exists`) }
for (const b of Object.keys(BRANCH_IDS) as (keyof typeof BRANCH_IDS)[]) ok(Object.keys(GLADE_LINES).filter(k => new RegExp(`^greg\\.b1\\.${b}\\.[0-9]+$`).test(k)).every(k => BRANCH_IDS[b].includes(Number(k.split('.').pop()))), `no signed greg.b1.${b} line goes unread`)

// ── the pedestal is a gift now: not on the carpentry bench, one source ──
ok(FURNITURE.grimoire_pedestal.gift === true && FURNITURE.grimoire_pedestal.recipe.length === 0 && !FURNITURE.grimoire_pedestal.sold, 'the Grimoire Pedestal is given, never made or sold')
ok(!PIECE_JOBS.some(j => j.id === 'grimoire_pedestal'), 'the carpentry bench no longer makes it')

console.log(`glade-greg-talk: ${pass} pass, ${fail} fail`)
if (fail) process.exit(1)
