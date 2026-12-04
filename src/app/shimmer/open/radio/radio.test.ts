// BETA M332: the courser radio (radio.ts, radio-lines.ts). npx tsx src/app/shimmer/open/radio/radio.test.ts
import { readFileSync } from 'node:fs'
import { STUDIOS, TALK_S, PLACEHOLDER_S, playlist, spotAt, hostLine, receptionAt, nextTune, voiceKey, hash, SIGN_OFF_H, duckTarget, RADIO_DUCK, type Stage, type AlbumLike } from './radio'
import { PENDING_STUDIOS, TUNING, RADIO_OFF, HINT_TUNE, ONLY_STATIC, nowPlaying, WHEN_WORDS, fill } from './radio-lines'
import { setAt, SET_STARTS, ARTISTS } from '../continent/concerts'

let pass = 0, fail = 0
const ok = (c: unknown, m: string) => { if (c) pass++; else { fail++; console.log('FAIL', m) } }

// ── words: every line word for word in the canon files ──
const E = readFileSync('/root/athernyx/CANON/game/shimmer-lines-batch-2026-11-30e.md', 'utf8')
const D = readFileSync('/root/athernyx/CANON/game/shimmer-lines-batch-2026-11-30d.md', 'utf8')
const SPEAKER: Record<string, string> = { lastdark: 'MARTA', duskfall: 'DEZ', 'deep-night': 'AMBROSE' }   // 11-30e labels (SIGNED 12-03: the Duskfall set relabelled DEZ)
// a canon line as the B section writes it (the speaker label is padded to line up: `B1  DEZ:   You found ...`)
const inSet = (k: string, sp: string, t: string) => new RegExp(`^${k} +${sp}: +${t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'm').test(E)
for (const st of STUDIOS) {
  const L = st.lines, sp = SPEAKER[st.id]
  for (const [k, t] of [['B1', L.b1], ['B2', L.b2], ['B3', L.b3], ['B5', L.b5], ['B6', L.b6], ['B7', L.b7], ['B8', L.b8]] as const) ok(inSet(k, sp, t), `${st.id} ${k} word for word`)
  L.b4.forEach((b, j) => ok(inSet(`B4${'abcd'[j]}`, sp, `${b.night ? '[night] ' : ''}${b.text}`), `${st.id} B4${'abcd'[j]} word for word (night tag kept)`))
  ok(E.includes(`**MAIN: ${st.host}**`) || E.includes(`**${st.host}**`), `${st.host} is a host name in 11-30e`)
  ok(E.includes(`\`${st.voice.name}\`, \`--rate=${st.voice.rate} --pitch=${st.voice.pitch}\``) || st.id === 'duskfall' && E.includes(`\`${st.voice.name}\`, \`--rate=${st.voice.rate} --pitch=${st.voice.pitch}\``), `${st.id} voice settings as 11-30e A`)
  ok(D.includes(`| **${st.station}** |`) && D.includes(`\`${st.blurb}\``), `${st.station} name + blurb SIGNED 11-30d`)
  ok(E.includes(`**${st.sign}**`) && E.includes(`\`${st.plaque}\``), `${st.id} sign + plaque (11-30e C)`)
  ok(st.acts.every(a => ARTISTS.some(x => x.id === a)), `${st.id} plays real acts`)
}
ok(['Marta Lowe', 'Dez Harlow', 'Ambrose Vantry'].join() === STUDIOS.map(s => s.host).join(), 'the hosts Alex picked 11-30 16:2x')
ok(E.includes('**Dez Harlow**'), 'Dez Harlow is lark\'s Duskfall name')
for (const t of [TUNING, RADIO_OFF, ONLY_STATIC]) ok(D.includes(`\`${t}\``), `HUD chrome "${t}" SIGNED 11-30d`)
ok(D.includes(`\`${HINT_TUNE}\``) && D.includes('`` `${track} · ${act}` ``') && nowPlaying('A', 'B') === 'A · B', 'E2 + E5 as signed')
// every act belongs to exactly one studio (a new act joins its genre's studio)
ok(ARTISTS.every(a => STUDIOS.filter(s => s.acts.includes(a.id)).length === 1), 'every act in one studio')

// Magii c064acb: the roster grows as data; Highsun waits for a host; Foxglove Works (the score) is never on a station
ok(STUDIOS.map(s => s.roster.join('|')).join() === 'Clover & Cinder,Dottie Dynamite,Hollow Nave', 'roster: Clover & Cinder / Dottie Dynamite / Hollow Nave')
ok(PENDING_STUDIOS.length === 1 && PENDING_STUDIOS[0].station === 'Highsun' && !STUDIOS.some(s => s.station === 'Highsun'), 'Highsun on the roster, not on air (no host yet)')
ok(!JSON.stringify([STUDIOS, PENDING_STUDIOS]).includes('Foxglove'), 'Foxglove Works never on a station')
// ── the programme: a pure function of wall time ──
const ALB: AlbumLike[] = [
  { title: 'A1', act: 'lantern-hour', actName: 'Lantern Hour', tracks: [{ title: 'One' }, { title: 'Two' }, { title: 'Three' }] },
  { title: 'A2', act: 'ivory-ash', actName: 'Ivory Ash', tracks: [{ title: 'Keys' }, { title: 'Tab' }] },
  { title: 'A3', act: 'juniper-wells', actName: 'Juniper Wells', tracks: [{ title: 'Box' }, { title: 'Wind', file: '/x.ogg', secs: 100 }] },
]
const pl = STUDIOS.map(s => playlist(s, ALB))
ok(pl[0].map(t => t.title).join() === 'One,Two,Three' && pl[2].length === 2, 'a studio plays only its acts')
const T = Date.UTC(2026, 10, 30, 20, 0, 0)
const a = spotAt(0, pl[0], T)!, b = spotAt(0, pl[0], T)!
ok(JSON.stringify(a) === JSON.stringify(b), 'same moment, same spot (any page)')
ok(spotAt(0, pl[0], T + 1000)!.k === a.k || spotAt(0, pl[0], T + 1000)!.k === a.k + 1, 'a second later: the same block or the next')
const cyc = 3 * (TALK_S + PLACEHOLDER_S) * 1000
ok(spotAt(0, pl[0], T + cyc)!.i === a.i && spotAt(0, pl[0], T + cyc)!.k === a.k + 3, 'one cycle later: the same track, three blocks on')
// walk a cycle in 1 s steps: talk then track, blocks advance by one, t0 is the block start
let prev = spotAt(0, pl[0], T)!, steps = 0, bad = 0
for (let s = 1; s < 3 * (TALK_S + PLACEHOLDER_S); s++) { const q = spotAt(0, pl[0], T + s * 1000)!; if (q.k !== prev.k && q.k !== prev.k + 1) bad++; if (q.k === prev.k + 1) { steps++; if (!q.talk || q.at > 1.01) bad++ } prev = q }
ok(bad === 0 && steps === 3, `a cycle walks 3 blocks, each opening with the talk (bad ${bad}, steps ${steps})`)
const sp = spotAt(0, pl[0], T)!, back = spotAt(0, pl[0], sp.t0)!
ok(back.k === sp.k && back.talk && back.at < 0.001, 't0 is the block\'s first moment')
ok(spotAt(2, pl[2], T + 0)!.track.act === 'juniper-wells', 'Deep Night plays Juniper Wells')
// the real take's length counts (the second Deep Night track has a file + secs)
const dn = Array.from({ length: 800 }, (_, s) => spotAt(2, pl[2], T + s * 1000)!).filter(q => q.i === 1 && !q.talk)
ok(dn.length > 0 && Math.max(...dn.map(q => q.at)) < 100 && Math.max(...dn.map(q => q.at)) > 98, 'a real take holds its own length')
ok(spotAt(0, [], T) === null, 'no tracks, no programme')

// ── the host's lines ──
const stage: Stage = { setAt: h => setAt(h, 0), starts: SET_STARTS }   // game day 0 (the rotation moves by day)
// a fake clock: wall ms -> game hour, 1 game hour per 1000 ms
const clock = (ms: number) => ({ hour: ((ms / 1000) % 24 + 24) % 24, night: ((ms / 1000) % 24) < 5 || ((ms / 1000) % 24) > 19 })
const L = (st: number, k: number, i: number, h: number, hp: number) => hostLine(STUDIOS[st], pl[st], { k, i, t0: h * 1000 }, hp * 1000, clock, stage)
ok(L(0, 5, 0, 5.2, 4.8)!.kind === 'b8' && L(0, 5, 0, 5.2, 4.8)!.text === STUDIOS[0].lines.b8, 'the Lastdark -> first light turn: the sign-off')
ok(L(1, 6, 0, 5.6, 5.2) === null, 'the first light hour: the host is quiet, the songs run on')
ok(L(1, 4, 0, 6.2, 5.8)!.kind !== 'b8' && L(1, 4, 0, 6.2, 5.8) !== null, 'back on air after it')
// B6: Ivory Ash goes live at Duskfall (18): Dez says it, the other hosts do not (G4: own acts only)
const b6 = L(1, 7, 0, 18.1, 17.9)!
ok(b6.kind === 'b6' && b6.text === 'Ivory Ash just took the stage at the Ember Bowl. Go on, I will keep your stool.', `Dez announces Ivory Ash going live (${b6.text})`)
ok(L(0, 7, 0, 18.1, 17.9)!.kind !== 'b6' && L(2, 7, 0, 18.1, 17.9)!.kind !== 'b6', 'other hosts never announce another studio\'s act')
ok(L(1, 7, 0, 18.3, 18.1)!.kind !== 'b6', 'B6 fires once')
// B5: Juniper Wells at Highsun (12) comes within the next slot: Ambrose says it with the calendar word
const b5 = L(2, 9, 0, 9.5, 7.9)!
ok(b5.kind === 'b5' && b5.text === 'Juniper Wells, live at the Ember Bowl, come Highsun. Stand close. You will feel it.', `Ambrose: B5 with the word (${b5.text})`)
ok(L(2, 9, 0, 10, 9.5)!.kind !== 'b5', 'B5 fires once per set')
const ld = L(0, 9, 0, 0.5, 23.6)!
ok(ld.kind === 'b5' && ld.text.includes('come Lastdark'), `Marta: Lantern Hour at Lastdark (${ld.text})`)
// M332 s2: across midnight the coming set is TOMORROW's (day 1's deep night = Lantern Hour, day 0's was Juniper Wells)
const dn0 = L(0, 9, 0, 22, 19.9)
ok(dn0?.kind === 'b5' && dn0.text.includes('come deep night') && dn0.text.includes('Lantern Hour'), `Marta: tomorrow's deep night set (${dn0?.text})`)
ok(L(2, 9, 0, 22, 19.9)?.kind !== 'b5', 'Ambrose: not his act tomorrow at deep night')
// every when the stage can produce is one of the six words, and every B5 fill is clean
ok(SET_STARTS.every(s => (WHEN_WORDS as readonly string[]).includes(s.when)), 'every set start is one of the six words')
for (const st of STUDIOS) for (const w of WHEN_WORDS) ok(!/\$\{/.test(fill(st.lines.b5, { act: 'X', when: w })), `${st.id} B5 fills with ${w}`)
// the plain breaks: B1 on every 4th, bits never twice in a row, night bits only at night, Ambrose's music box only before Juniper Wells
ok(L(0, 8, 0, 14, 13.8)!.kind === 'b1', 'every 4th break: the station ID')
let lastBit = '', twice = 0, nightInDay = 0, kinds = new Set<string>()
for (let k = 1; k < 400; k++) {
  const day = hostLine(STUDIOS[0], pl[0], { k, i: k % 3, t0: 14000 }, 13900, clock, stage)!, night = hostLine(STUDIOS[0], pl[0], { k, i: k % 3, t0: 22000 }, 21900, clock, stage)!
  kinds.add(day.kind)
  if (day.kind === 'b4' && STUDIOS[0].lines.b4.find(b => b.text === day.text)?.night) nightInDay++
  if (night.kind === 'b4') { if (night.text === lastBit) twice++; lastBit = night.text } else lastBit = ''
}
ok(nightInDay === 0, 'a [night] bit never plays by day')
ok(twice === 0, 'never the same bit twice in a row')
ok(['b1', 'b2', 'b3', 'b4'].every(k => kinds.has(k)), `all plain kinds occur (${[...kinds]})`)
ok(!/\$\{/.test(JSON.stringify([...Array(60)].map((_, k) => hostLine(STUDIOS[1], pl[1], { k, i: k % 2, t0: 14000 }, 13900, clock, stage)))), 'no slot left unfilled')

// ── reception, the tuner, the voice keys ──
ok(receptionAt('paved') === 1 && receptionAt('road') === 1 && receptionAt(null) === 1, 'heartland: clear')
ok(receptionAt('trail') === 0 && receptionAt('pass') === 0, 'the frontier: static')
ok(nextTune(-1) === 0 && nextTune(0) === 1 && nextTune(2) === -1, 'T: off -> Lastdark -> Duskfall -> Deep Night -> off')
ok(voiceKey(STUDIOS[0], 'x') !== voiceKey(STUDIOS[1], 'x') && voiceKey(STUDIOS[0], 'x') !== voiceKey(STUDIOS[0], 'y'), 'a voice file per host per line')
ok(hash('a') === 0xe40c292c, 'FNV-1a')
// M332 s2: the area music ducks under a playing station, and comes back off / on foot
ok(duckTarget(true, 0) === RADIO_DUCK && duckTarget(true, 2) === RADIO_DUCK && RADIO_DUCK > 0 && RADIO_DUCK < 0.6, 'a station on in the courser: the area music laid low')
ok(duckTarget(true, -1) === 1 && duckTarget(false, 1) === 1, 'radio off, or on foot: the area music back to full')
// M332 s2 (Magii #20812): the first light SET is gone; the sign-off turn stays at first light (dawn 05), between Lastdark and Highsun
ok(SIGN_OFF_H === 5 && !SET_STARTS.some(s => s.h === SIGN_OFF_H), 'the sign-off turn is first light (no set starts there)')

console.log(`radio: ${pass} pass, ${fail} fail`)
if (fail) process.exit(1)
