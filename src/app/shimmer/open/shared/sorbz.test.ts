// BETA M333: the Sorbz album model, the plot's ear (plot-bounds audibility), the Cradle (set / change / take out / lift), the stall's buy,
// and every player-facing line diffed WORD FOR WORD against the SIGNED lark batch 11-30d (MAIN). The canon diff SKIPs off this box.
//   npx tsx src/app/shimmer/open/shared/sorbz.test.ts
import { existsSync, readFileSync } from 'node:fs'
import * as S from './sorbz'
import { buySorbz } from '../business/sorbz-stall'
import { setCradle, plotSorbz } from '../ather/sorbz-cradle'
import { liftPiece } from '../ather/piece-lift'
import { FURNITURE, stockOf } from '../ather/furniture'
import { FRONT_SHOPS } from '../business/doors'
import { buyDecor } from '../business/decor-shop'
import { OPEN_ITEMS, newInv, give, countOf } from './inventory'
import { concertTalk, BUY_SORBZ, ARTISTS } from '../continent/concerts'
import { SQ, GRID_HALF, STARTING_SQUARES } from '../ather/plot'
import { freshWorks, type Works } from '../ather/rooms'

let fails = 0, n = 0
const ok = (c: boolean, m: string) => { n++; if (!c) { fails++; console.log(`✗ ${m}`) } }

// ── the album model ──
ok(S.ALBUMS.length === 3 && new Set(S.ALBUMS.map(a => a.id)).size === 3, 'three albums, unique ids')
ok(S.ALBUMS.every(a => ARTISTS.some(x => x.id === a.act && x.name === a.actName)), 'every album belongs to a venue act, by its own name')
ok(S.ALBUMS.map(a => a.tracks.length).join() === '9,8,8', 'track counts: Graveyard Shift 9, Last Call Testimony 8, Wind Me Down 8 (/root/music)')
ok(S.ALBUMS.every(a => a.tracks.every((t, i) => t.n === i + 1 && t.title.length > 0)), 'tracks numbered 1..n in order')
const gs = S.albumById('graveyard-shift')!
ok(gs.tracks[1].title === 'Night Builders' && gs.tracks[2].title === 'Ashfeld Lullaby', 'Lantern Hour: the signed retitles (Night Builders, Ashfeld Lullaby)')
ok(S.albumById('last-call-testimony')!.tracks.map(t => t.title).includes('Coomday Crowd') && S.albumById('wind-me-down')!.tracks[4].title === 'Hollow Sovereigns', 'Ivory Ash + Juniper Wells: the signed retitles')
for (const a of S.ALBUMS) for (const t of a.tracks) if (t.file) ok(existsSync(`public${t.file}`), `${a.id} #${t.n}: its file exists (public${t.file})`)
// playlistOf skips a track with no audio, keeps order
const fake: S.Album = { ...gs, tracks: [{ n: 1, title: 'a', file: '/x1.ogg' }, { n: 2, title: 'b' }, { n: 3, title: 'c', file: '/x3.ogg' }] }
ok(S.playlistOf(fake).join() === '/x1.ogg,/x3.ogg', 'playlist: only tracks with audio, in order (a missing take is skipped)')
ok(S.playlistOf(gs).length === S.ALBUMS[0].tracks.filter(t => t.file).length, 'no downloaded take = an empty playlist (silent)')
// items
for (const a of S.ALBUMS) {
  const it = OPEN_ITEMS[S.sorbzItem(a.id)]
  ok(!!it && it.name === `Sorbz · ${a.title}` && it.blurb === S.sorbzBlurb(a.title, a.actName), `${a.id}: a bag item, label + blurb C1`)
  ok(S.isSorbz(S.sorbzItem(a.id)) && S.albumOfItem(S.sorbzItem(a.id))?.id === a.id, `${a.id}: item <-> album`)
}
ok(!S.isSorbz('sorbz_nope') && !S.isSorbz('goldwood_stool') && !S.isSorbz(null), 'isSorbz: only real albums')

// ── the plot's ear ──
const own = ['0,14', '1,14']   // two squares: x in [-150,-110), z in [130,150)
const cx = 0 * SQ - GRID_HALF + 5, cz = 14 * SQ - GRID_HALF + 10
ok(S.plotDistance(cx, cz, own) === 0 && S.plotEar(cx, cz, own) === 1, 'inside a square: full')
ok(S.plotEar(-GRID_HALF + 2 * SQ - 0.01, cz, own) === 1, 'inside the second square, at its far edge: full')
ok(Math.abs(S.plotDistance(-GRID_HALF + 2 * SQ + 4, cz, own) - 4) < 1e-9 && Math.abs(S.plotEar(-GRID_HALF + 2 * SQ + 4, cz, own) - 0.5) < 1e-9, '4 m past the edge: half')
ok(S.plotEar(-GRID_HALF + 2 * SQ + S.EDGE_FADE, cz, own) === 0 && S.plotEar(cx, cz - 30, own) === 0, 'EDGE_FADE past the edge and beyond: silent')
ok(Math.abs(S.plotDistance(-GRID_HALF - 3, 14 * SQ - GRID_HALF - 4, own) - 5) < 1e-9, 'past a corner: the corner distance (3-4-5)')
ok(S.plotEar(cx, cz, []) === 0, 'no plot: nothing heard')
ok(STARTING_SQUARES.length === 9 && S.plotEar(-GRID_HALF + 30, GRID_HALF - 30, STARTING_SQUARES) === 1, 'the starting 3x3: its middle hears it')
const wind = S.sorbzItem('wind-me-down')
ok(S.plotAlbumAt(cx, cz, own, wind) === 'wind-me-down', 'set + inside: the album plays')
ok(S.plotAlbumAt(cx, cz - 30, own, wind) === null, 'set + far outside: the area music')
ok(S.plotAlbumAt(cx, cz, own, null) === null && S.plotAlbumAt(cx, cz, own, 'goldwood_stool') === null, 'nothing set (or not a Sorbz): the area music')
ok(S.sorbzPlace('wind-me-down') === 'sorbz-wind-me-down', 'the bus place')

// ── the stall ──
ok(FRONT_SHOPS[S.SORBZ_STALL]?.kind === 'sorbz' && FRONT_SHOPS[S.SORBZ_STALL].name === S.SORBZ, 'the stall: its own shop kind, the canon noun')
ok(stockOf(S.SORBZ_STALL).join() === 'sorbz_cradle', 'the stall stocks the Cradle (decor path)')
let inv = newInv()
const b1 = buySorbz(1000, inv, 'wind-me-down')
ok(b1.ok && b1.marks === 1000 - S.SORBZ_PRICE && countOf(b1.inv, wind) === 1, `buy: ${S.SORBZ_PRICE} Marks out, the Sorbz in the bag`)
ok(!buySorbz(S.SORBZ_PRICE - 1, inv, 'wind-me-down').ok && !buySorbz(9999, inv, 'nope').ok, 'buy refused: too few Marks, an unknown album')
const c1 = buyDecor({ marks: 5000 } as never, inv, 'sorbz_cradle', S.SORBZ_STALL)
ok(c1.ok && (c1 as { ledger: { marks: number } }).ledger.marks === 5000 - S.CRADLE_PRICE, `the Cradle: ${S.CRADLE_PRICE} Marks at the stall`)
ok(!buyDecor({ marks: 5000 } as never, inv, 'sorbz_cradle', 'smithy').ok, 'the Cradle is not sold at the smithy')
const talk = concertTalk('hi', () => {}, () => {})
ok(talk.options?.[0]?.label === BUY_SORBZ && talk.options?.length === 2 && concertTalk('hi', () => {}).options?.length === 1, 'the act talk opens the stall (and without a stall, only goodbye)')

// ── the Cradle ──
const cr = FURNITURE.sorbz_cradle
ok(!!cr?.cradle && cr.name === S.CRADLE_NAME && cr.blurb === S.CRADLE_BLURB && cr.sold?.price === S.CRADLE_PRICE && cr.recipe.length === 0, 'the Cradle: furniture, name B1, blurb B2, sold not made')
let w: Works = { ...freshWorks(), pieces: [{ id: 'c1', item: 'sorbz_cradle', x: 0, z: 0, q: 0, placedAt: 1 }, { id: 's1', item: 'goldwood_stool', x: 3, z: 0, q: 0, placedAt: 1 }] }
inv = give(give(newInv(), wind, 1).inv, S.sorbzItem('graveyard-shift'), 1).inv
ok(plotSorbz(w) === null, 'an empty Cradle plays nothing')
let r = setCradle(w, 'c1', wind, inv)
ok(r.ok && plotSorbz(r.works) === wind && countOf(r.inv, wind) === 0, 'set: out of the bag, into the Cradle')
if (r.ok) { w = r.works; inv = r.inv }
r = setCradle(w, 'c1', S.sorbzItem('graveyard-shift'), inv)
ok(r.ok && plotSorbz(r.works) === S.sorbzItem('graveyard-shift') && countOf(r.inv, wind) === 1 && countOf(r.inv, S.sorbzItem('graveyard-shift')) === 0, 'change: the old Sorbz back to the bag, the new one in')
if (r.ok) { w = r.works; inv = r.inv }
ok(!setCradle(w, 's1', wind, inv).ok && !setCradle(w, 'c1', 'goldwood_stool', inv).ok && !setCradle(w, 'c1', S.sorbzItem('last-call-testimony'), inv).ok, 'refused: not a cradle, not a Sorbz, not in the bag')
const lifted = liftPiece(w, 'c1', inv, {})
ok(typeof lifted === 'object' && countOf(lifted.inv, 'sorbz_cradle') === 1 && countOf(lifted.inv, S.sorbzItem('graveyard-shift')) === 1, 'lifting the Cradle gives its Sorbz back too')
r = setCradle(w, 'c1', null, inv)
ok(r.ok && plotSorbz(r.works) === null && !('sorbz' in r.works.pieces[0]) && countOf(r.inv, S.sorbzItem('graveyard-shift')) === 1, 'take out: back to the bag, the Cradle empty')

// ── words: SIGNED 11-30d MAIN, word for word ──
const BATCH = '/root/athernyx/CANON/game/shimmer-lines-batch-2026-11-30d.md'
if (existsSync(BATCH)) {
  const doc = readFileSync(BATCH, 'utf8')
  const main = (id: string) => { const i = doc.indexOf(`**${id}`); const j = doc.indexOf('MAIN', i); const t = doc.slice(j, doc.indexOf('\n', j)); return (/`` `([^`]+)` ``/.exec(t) ?? /`([^`]+)`/.exec(t))?.[1] }
  const eq = (game: string, canon: string | undefined, what: string) => ok(!!canon && game === canon, `${what}: game "${game}" vs canon "${canon}"`)
  eq(S.CRADLE_NAME, /\*\*B1 name\. MAIN: ([^*]+)\*\*/.exec(doc)?.[1], 'B1 name')
  eq(S.CRADLE_BLURB, main('B2'), 'B2 blurb')
  eq(S.CRADLE_SET, /B3a, cradle empty: `([^`]+)`/.exec(doc)?.[1], 'B3a')
  eq(S.CRADLE_CHANGE, /B3b, cradle playing: `([^`]+)`/.exec(doc)?.[1], 'B3b')
  eq(S.CRADLE_TAKE_OUT, /B3c, picker option to empty it: `([^`]+)`/.exec(doc)?.[1], 'B3c')
  eq(S.CRADLE_EMPTY, main('B4'), 'B4 empty')
  eq(S.CRADLE_IDLE, main('B5'), 'B5 idle')
  eq(S.cradleSetToast('${album}', '${act}'), main('B6'), 'B6 set toast')
  eq(S.CRADLE_OUT_TOAST, main('B7'), 'B7 out toast')
  eq(S.sorbzBlurb('${album}', '${act}'), main('C1'), 'C1 blurb')
  eq(S.sorbzLabel('${album}'), /Tile \/ card label: `` `([^`]+)` ``/.exec(doc)?.[1], 'C1 label')
  eq(S.sorbzBoughtToast('${album}'), main('C2'), 'C2 buy toast')
  ok(S.sorbzBlurb('Wind Me Down', 'Juniper Wells') === 'A Sorbz of Wind Me Down, by Juniper Wells. Set it in a Sorbz Cradle and your plot plays it.', 'C1 slot read (the doc\'s own example)')
  ok(!/;|—/.test([S.CRADLE_BLURB, S.CRADLE_EMPTY, S.CRADLE_IDLE, S.cradleSetToast('a', 'b'), S.CRADLE_OUT_TOAST, S.sorbzBlurb('a', 'b'), S.sorbzBoughtToast('a')].join(' ')), 'Ather side + side-neutral: no semicolon, no em dash')
  // C3 (11-30f 2b: wire word for word): the block's three lines, speaker -> act
  const c3 = doc.slice(doc.indexOf('**C3'), doc.indexOf('Lantern Hour keeps no'))
  for (const [id, sp] of [['lantern-hour', 'LANTERN HOUR'], ['ivory-ash', 'IVORY ASH'], ['juniper-wells', 'JUNIPER WELLS']]) ok(c3.includes(`${sp}: ${S.FIRST_BUY[id]}\n`), `C3 ${id} word for word ("${S.FIRST_BUY[id]}")`)
  const said = new Set<string>()
  ok(S.firstBuyLine('ivory-ash', said) === S.FIRST_BUY['ivory-ash'] && S.firstBuyLine('ivory-ash', said) === null, 'C3 once per visit per act')
  ok(S.firstBuyLine('lantern-hour', said) === S.FIRST_BUY['lantern-hour'] && S.firstBuyLine(null, said) === null && S.firstBuyLine('nobody', said) === null, 'C3: another act still has its line; no show = no line')
  ok((S.CRADLE_NAME as string) !== 'Sorbz Stand' && (S.CRADLE_BLURB as string) !== 'A carved cradle for one Sorbz. It plays for the whole plot.', 'the ALT name + blurb do not ship')
} else console.log('SKIP canon diff: athernyx canon not on this machine')

console.log(`sorbz: ${n - fails} pass, ${fails} fail`); if (fails) process.exit(1)
