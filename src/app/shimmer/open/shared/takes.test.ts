// M338 per-take picks. Run: npx tsx src/app/shimmer/open/shared/takes.test.ts
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { resolveTake, bespokeTake, takeOverrides, ownSource, takesOf, togglePick, toggleNay, validKeys, setTakes, foldSiblings, licenceOfFile, SYNTH, type TakeRow } from './takes'

let pass = 0; const fails: string[] = []
const ok = (c: boolean, l: string) => { if (c) pass++; else fails.push(l) }
const eq = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

const K = ['/sfx/kenney/a_000.ogg', '/sfx/kenney/a_001.ogg'], S = '/sfx/sonniss/x-s-1.ogg', E = '/sfx/el/x-el-1.mp3'
const rec: TakeRow = { id: 'x', source: 'cc0', files: [...K, S, E], licence: 'CC0 (Kenney audio packs); Sonniss GDC (royalty-free); ElevenLabs Creator plan (commercial)' }
// no picks = the pre-M338 behaviour
// M338b (Alex 11-30 "i can hear our old code sounds mixed in there"): this assert USED to read 'a recorded row plays every file';
// its meaning changed with the fix: no picks = the row's OWN source only, never a random draw across sources
ok(eq(resolveTake(rec, false), { files: K }), 'no picks: a mixed-source row plays ONLY its own-source files (cc0 = Kenney)')
ok(eq(resolveTake({ ...rec, nays: [K[0]] }, false), { files: [K[1]] }), 'no picks: a nay\'d take is left out')
const elRow: TakeRow = { id: 'gun-x-fire', source: 'elevenlabs', files: [E, '/sfx/sonniss/g-1.ogg', '/sfx/sonniss/g-2.ogg'] }
ok(eq(resolveTake(elRow, false), { files: [E] }), 'no picks: an ElevenLabs row with appended Sonniss takes plays only its EL take')
ok(eq(resolveTake({ ...rec, nays: K }, true), { synth: true }) && eq(resolveTake({ ...rec, nays: K }, false), null), 'no picks, own takes all nay\'d: the pre-M338 fallback, never the other sources')
ok(eq(resolveTake({ id: 'q', files: [E, ...K] }, false), { files: [E] }), 'no source on the row: the first file\'s source, alone')
ok(ownSource({ id: 'z', source: 'cc0' }) === 'Kenney' && ownSource({ id: 'z', source: 'elevenlabs' }) === 'ElevenLabs' && ownSource({ id: 'z' }) === null, 'ownSource maps the row source to its file source')
for (let i = 0; i < 2; i++) ok(new Set((resolveTake(rec, false)?.files ?? []).map(f => f.split('/')[2])).size === 1, 'no picks: one source per row')
ok(eq(resolveTake({ ...rec, nays: [...K, S, E] }, false), null), 'every take nay\'d and no voice: nothing plays')
// one pick = that take; several = the variant set
ok(eq(resolveTake({ ...rec, picks: [S] }, false), { files: [S] }), 'ONE pick: the game plays THAT take')
ok(eq(resolveTake({ ...rec, picks: [K[1], E] }, false), { files: [K[1], E] }), 'several picks: random among the picked')
ok(eq(resolveTake({ ...rec, picks: ['/sfx/gone.ogg'] }, false), { files: K }), 'a pick of a file no longer on the row is ignored')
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
// the shipped data: no unpicked row draws across sources (the 32 yay rows Alex heard mixing: step-sand, gun-*-fire...)
const srcOf = (f: string) => f.split('/').slice(0, 3).join('/')
ok(rows.every(r => r.picks?.length || new Set((resolveTake(r, r.source === 'synth')?.files ?? []).map(srcOf)).size <= 1), 'sounds.json: every unpicked row resolves to ONE source')
// Alex PICKED step-sand's el take on 12-02 (3c65ab29, sound votes), so the row is no longer unpicked: the subject (an unpicked
// row holding Kenney + el takes) is the same row with its picks taken away; its picked self plays its pick
const sandRow = rows.find(r => r.id === 'step-sand')!
ok(!!sandRow.picks?.length && sandRow.files!.some(f => f.startsWith('/sfx/kenney/')) && sandRow.files!.some(f => f.startsWith('/sfx/el/')), 'step-sand still holds Kenney + el takes (the mixed-source subject)')
const sand: R = { ...sandRow, picks: undefined }
ok(!sand.picks?.length && (resolveTake(sand, false)?.files ?? []).length > 0 && (resolveTake(sand, false)?.files ?? []).every(f => f.startsWith('/sfx/kenney/')), 'sounds.json: unpicked step-sand plays only its Kenney takes')
ok(rows.every(r => (!r.picks || validKeys(r, r.picks)) && (!r.nays || validKeys(r, r.nays))), 'sounds.json: every pick / nay names a take of its row')

// M338 s2: the BESPOKE voices (courser layers, radio static, ambience beds) resolve through bespokeTake: picked file -> the recorded
// take, synth (picked, unpicked synth row, or no row) -> the module's code voice, unchanged
const EF = '/sfx/el/courser-engine-el-1.mp3'
const eng: TakeRow = { id: 'courser-engine', source: 'synth', files: [EF] }
ok(eq(bespokeTake(eng), { synth: true }), 'bespoke: an unpicked synth row keeps its code voice (the EL take does not join)')
ok(eq(bespokeTake({ ...eng, picks: [EF] }), { files: [EF] }), 'bespoke: a picked file plays the recorded take')
ok(eq(bespokeTake({ ...eng, picks: [SYNTH] }), { synth: true }), 'bespoke: picked synth = the code voice')
ok(eq(bespokeTake({ ...eng, picks: [EF], nays: [] }, [SYNTH]), { synth: true }), 'bespoke: a check override to synth beats the row\'s pick')
ok(eq(bespokeTake(eng, [EF]), { files: [EF] }), 'bespoke: a check override to a file plays it')
ok(eq(bespokeTake(eng, ['/sfx/el/not-this-rows.mp3']), { synth: true }), 'bespoke: an override naming no take of the row is ignored')
ok(eq(bespokeTake(undefined), { synth: true }), 'bespoke: no row = the code voice')
ok(eq(bespokeTake({ id: 'amb-x', source: 'elevenlabs', files: ['/sfx/el/a.mp3'] }), { files: ['/sfx/el/a.mp3'] }), 'bespoke: a recorded-source row plays its own take unpicked')
const ov = takeOverrides('?carsound=1&take=courser-engine:synth&take=amb-water:/sfx/el/a.mp3&take=amb-water:/sfx/el/b.mp3&take=bad&take=x:')
ok(eq([...ov.entries()], [['courser-engine', [SYNTH]], ['amb-water', ['/sfx/el/a.mp3', '/sfx/el/b.mp3']]]), 'takeOverrides: ?take=id:key, repeatable, malformed dropped')
ok(takeOverrides('').size === 0, 'takeOverrides: none on a plain URL')
// the shipped data: Alex's courser / radio picks reach the game through bespokeTake
for (const id of ['courser-engine', 'courser-tyre-squeal', 'courser-wind', 'courser-impact', 'radio-static']) {
  const r = rows.find(x => x.id === id)!, want = r.picks?.filter(k => k !== SYNTH) ?? []
  ok(eq(bespokeTake(r), want.length ? { files: want } : { synth: true }), `sounds.json: ${id} in game = ${want.length ? 'its picked take' : 'its code voice'}`)
}
// the wiring: each bespoke module asks bespoke() for its row (a module that skips it would ignore Alex's pick again)
const src = (f: string) => readFileSync(join(process.cwd(), 'src/app/shimmer/open', f), 'utf8')
ok(/bespoke\(ROW\[k\]\)/.test(src('courser-audio.ts')), 'courser-audio.ts resolves every layer through bespoke()')
ok(/bespoke\('radio-static'\)/.test(src('radio/radio-player.ts')), 'radio-player.ts resolves the static through bespoke()')
ok(/bespoke\(id\)/.test(src('shared/ambience.ts')) && /bedTake\(id\), b = rf\?\.length \? recorded/.test(src('shared/ambience.ts')), 'ambience.ts builds a recorded bed when its row resolves to a file')

console.log(`takes: ${pass} pass, ${fails.length} fail`); for (const x of fails) console.log('  ✗', x)
process.exit(fails.length ? 1 : 0)
