// M338 per-take picks. Run: npx tsx src/app/shimmer/open/shared/takes.test.ts
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { resolveTake, takesOf, togglePick, toggleNay, validKeys, setTakes, foldSiblings, licenceOfFile, SYNTH, type TakeRow } from './takes'

let pass = 0; const fails: string[] = []
const ok = (c: boolean, l: string) => { if (c) pass++; else fails.push(l) }
const eq = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

const K = ['/sfx/kenney/a_000.ogg', '/sfx/kenney/a_001.ogg'], S = '/sfx/sonniss/x-s-1.ogg', E = '/sfx/el/x-el-1.mp3'
const rec: TakeRow = { id: 'x', source: 'cc0', files: [...K, S, E], licence: 'CC0 (Kenney audio packs); Sonniss GDC (royalty-free); ElevenLabs Creator plan (commercial)' }
// no picks = the pre-M338 behaviour
ok(eq(resolveTake(rec, false), { files: [...K, S, E] }), 'no picks: a recorded row plays every file (old meaning)')
ok(eq(resolveTake({ ...rec, nays: [S] }, false), { files: [...K, E] }), 'no picks: a nay\'d take is left out')
ok(eq(resolveTake({ ...rec, nays: [...K, S, E] }, false), null), 'every take nay\'d and no voice: nothing plays')
// one pick = that take; several = the variant set
ok(eq(resolveTake({ ...rec, picks: [S] }, false), { files: [S] }), 'ONE pick: the game plays THAT take')
ok(eq(resolveTake({ ...rec, picks: [K[1], E] }, false), { files: [K[1], E] }), 'several picks: random among the picked')
ok(eq(resolveTake({ ...rec, picks: ['/sfx/gone.ogg'] }, false), { files: [...K, S, E] }), 'a pick of a file no longer on the row is ignored')
// synth rows keep the code voice until a recorded take is picked
const syn: TakeRow = { id: 'step-grass', source: 'synth', files: [E] }
ok(eq(resolveTake(syn, true), { synth: true }), 'a synth row with a new recorded take still plays its code voice')
ok(eq(resolveTake({ ...syn, picks: [E] }, true), { files: [E] }), 'a picked recorded take REPLACES the code voice')
ok(eq(resolveTake({ ...syn, picks: [SYNTH] }, true), { synth: true }), 'picking synth plays the code voice')
ok(eq(resolveTake({ id: 'amb', source: 'synth', files: [E] }, false), { synth: true }), 'a synth row whose voice lives in its own module still defaults to it')
ok(takesOf(syn, true)[0].key === SYNTH && takesOf(syn, true).length === 2, 'the code voice is listed as take 1, never deleted')
ok(takesOf(rec, false).length === 4 && takesOf(rec, false)[2].source === 'Sonniss', 'every file is a take, with its source')
ok(licenceOfFile(E, rec.licence) === 'ElevenLabs Creator plan (commercial)' && licenceOfFile(K[0], rec.licence).startsWith('CC0'), 'each take carries its own licence clause')
// toggles
ok(eq(togglePick({ ...rec, picks: [S] }, E), { picks: [S, E], nays: [] }), 'pick adds a take')
ok(eq(togglePick({ ...rec, picks: [S, E] }, S), { picks: [E], nays: [] }), 'pick again removes it')
ok(eq(togglePick({ ...syn, picks: [E] }, SYNTH), { picks: [SYNTH], nays: [] }), 'picking synth is exclusive')
ok(eq(togglePick({ ...syn, picks: [SYNTH] }, E), { picks: [E], nays: [] }), 'picking a file clears synth')
ok(eq(togglePick({ ...rec, nays: [S] }, S), { picks: [S], nays: [] }), 'a picked take is never also nay\'d')
ok(eq(toggleNay({ ...rec, picks: [S, E] }, S), { picks: [E], nays: [S] }), 'nay drops the take from the picks')
// the route's guard + writer
ok(validKeys(rec, [S, E]) && validKeys(syn, [SYNTH]) && !validKeys(rec, ['/etc/passwd']) && !validKeys(rec, [S, S]) && !validKeys(rec, 'x'), 'validKeys: only the row\'s files or synth, no repeats')
const w = setTakes({ id: 'w', files: [S] } as TakeRow, [S], []); ok(eq(w, { id: 'w', files: [S], picks: [S] }), 'setTakes writes a non-empty list')
ok(eq(setTakes(w, [], []), { id: 'w', files: [S] }), 'setTakes drops empty lists (an untouched row stays byte-identical)')
// the fold
type R = TakeRow & { status: string; note?: string }
const f = foldSiblings<R>([
  { id: 'a', status: 'yay', source: 'cc0', files: K, licence: 'CC0' }, { id: 'a-el', status: 'proposed', source: 'elevenlabs', files: [E], licence: 'EL' },
  { id: 'b', status: 'yay', source: 'synth' }, { id: 'b-el', status: 'yay', source: 'elevenlabs', files: ['/sfx/el/b.mp3'], licence: 'EL' },
  { id: 'lonely-el', status: 'proposed', source: 'elevenlabs', files: ['/sfx/el/l.mp3'] },
])
ok(eq(f.rows.map(r => r.id), ['a', 'b', 'lonely-el']), 'siblings folded away; a sibling with no parent stays')
const a = f.rows[0], b = f.rows[1]
ok(eq(a.files, [...K, E]) && a.licence === 'CC0; EL', 'the parent gains the take + its licence clause')
ok(eq(resolveTake(a, false), { files: K }), 'an approved recorded parent still plays exactly what Alex approved')
ok(eq(resolveTake(b, true), { files: ['/sfx/el/b.mp3'] }) && b.status === 'yay', 'a sibling Alex already yay\'d becomes the parent\'s pick')
ok(foldSiblings<R>(f.rows).folded.length === 0, 'the fold is idempotent')
// the shipped data: one place per sound
const rows = JSON.parse(readFileSync(join(process.cwd(), 'src/app/shimmer/open/shared/sounds.json'), 'utf8')) as R[]
const ids = new Set(rows.map(r => r.id))
ok(!rows.some(r => r.id.endsWith('-el') && ids.has(r.id.slice(0, -3))), 'sounds.json: no -el sibling beside its parent')
ok(rows.find(r => r.id === 'step-grass')?.files?.includes('/sfx/el/step-grass-el-1.mp3') === true, 'sounds.json: step-grass holds the former step-grass-el take')
ok(rows.every(r => (!r.picks || validKeys(r, r.picks)) && (!r.nays || validKeys(r, r.nays))), 'sounds.json: every pick / nay names a take of its row')

console.log(`takes: ${pass} pass, ${fails.length} fail`); for (const x of fails) console.log('  ✗', x)
process.exit(fails.length ? 1 : 0)
