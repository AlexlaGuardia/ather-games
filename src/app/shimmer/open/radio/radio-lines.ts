// ── COURSER RADIO: THE STUDIOS AND THEIR HOSTS' WORDS (BETA M332, 11-30) ── pure data, no imports ────────────────────────────────
// Canon: athernyx CANON_GAPS › [RULED] stations are STUDIOS with hosts (4d72ff3) + [RULED-AFK] lark 11-30e G1/G4 (3e72ab0).
// Station names + blurbs + HUD chrome: SIGNED lark batch 11-30d (Alex 11-30 15:5x, MAIN), word for word.
// Hosts + on-air lines + studio signs: lark batch 11-30e, SIGNED by Alex 12-03 eve (athernyx 8077130, BETA M410): Marta Lowe, Dez
// Harlow (the Duskfall set relabelled from Augie), Ambrose Vantry; the venue is the Ember Bowl in every B5/B6 (c9b1f5d); ALTs Marta B5,
// Dez B4a, Ambrose B8 swapped in; signs MAIN. Every line is a template with slots, so a signed change swaps text here and `scripts/m332-radio-render.mts` re-renders the voice. radio.test.ts diffs every
// line against the canon file.
//   Slots: ${title} a track · ${act} an act · ${album} an album · ${when} one of the six calendar words (first light, Highsun, Lowsun,
//   Duskfall, deep night, Lastdark; lower-case mid-line as 11-30e writes them).

/** a host's on-air set (11-30e B): b1 station ID, b2 intro, b3 outro, b4 between-song bits, b5 concert coming, b6 concert now,
 *  b7 new Sorbz in the shops, b8 sign-off. A bit tagged night plays only while the day phase is night (11-30e `[night]`). */
export interface LineSet {
  b1: string; b2: string; b3: string
  b4: readonly { text: string; night?: true; /** only before this act's track (11-30e note: Ambrose B4a = the music box) */ before?: string }[]
  b5: string; b6: string; b7: string; b8: string
}
/** a studio: its station (11-30d), its sign (11-30e C), its host (11-30e A, Alex's pick) and the acts it plays (an act joins the
 *  studio of its genre: add its id to `acts`, the roster is data). */
export interface Studio {
  id: string
  /** E1, the station's name on the HUD (SIGNED 11-30d A) */
  station: string
  /** the tuning blurb, shown once per drive under the name (SIGNED 11-30d A) */
  blurb: string
  /** the sign over the studio's door, and the plaque by it (11-30e C, MAIN) */
  sign: string; plaque: string
  host: string
  /** edge-tts voice + its settings (11-30e A) */
  voice: { name: string; rate: string; pitch: string }
  /** the concerts.ts act ids this studio plays */
  acts: readonly string[]
  /** acts on this studio's roster with no record or stage set yet (Magii c064acb; names may change: data only). They join the
   *  playlist when an album of theirs lands in shared/sorbz.ts ALBUMS (with its act id added to `acts`). */
  roster: readonly string[]
  lines: LineSet
}

// Magii c064acb: HIGHSUN = a 4th studio (synth city-pop; act Cherry Span, name open), NO host yet: on the roster here, not on air
// until lark writes its host (a station with no host and no record yet would play nothing). Foxglove Works is the game SCORE: never
// on a station.
// ★ M404 s5: lark 12-04b SIGNED MAIN (athernyx 873e88a): the host = JORY HALLORAN and the on-air set B1-B8, word for word (the
// 12-04b file is the test's source). Still OFF AIR: no record yet, the voice + sign are G4/G5 (Alex/Jin). B5 stays a PLACEHOLDER
// (null): 12-04b G1, two concert starts (08, 20) miss the six calendar words, so B5 must not fire until a word is ruled.
export interface PendingStudio { station: string; genre: string; roster: readonly string[]; host?: string; lines?: Omit<LineSet, 'b5'> & { b5: string | null } }
export const PENDING_STUDIOS: readonly PendingStudio[] = [
  { station: 'Highsun', genre: 'synth city-pop', roster: ['Cherry Span'], host: 'Jory Halloran',
    lines: {
      b1: 'Highsun. The road is open and so is the radio.',
      b2: 'Here is ${title}, by ${act}. Keep your foot light.',
      b3: 'That was ${title}, by ${act}. Told you it was good.',
      b4: [
        { text: 'Whoever is out driving, whatever the sky is doing, this is your station.' },
        { text: 'Nothing wrong with a long road and a good song. Here is another.' },
        { text: 'Somebody asked if Highsun ever slows down. Next song.' },
        { text: 'If you are stuck on something, drive past it and come back. Works every time.' },
      ],
      b5: null,
      b6: '${act} is on at the Ember Bowl right now. Go. Go now.',
      b7: 'New in the shops, a Sorbz of ${album}, by ${act}. Take one home.',
      b8: 'That is me for a while. Keep the road wide.',
    } },
]
export const STUDIOS: readonly Studio[] = [
  { id: 'lastdark', station: 'Lastdark', blurb: 'Soft folk for whoever is still up before first light.',
    sign: 'Lastdark Studio', plaque: 'Knock soft. We are on.',
    host: 'Marta Lowe', voice: { name: 'en-IE-EmilyNeural', rate: '-12%', pitch: '-3Hz' }, acts: ['lantern-hour'], roster: ['Clover & Cinder'],
    lines: {
      b1: 'This is Lastdark. Stay up with us a while.',
      b2: 'Here is ${title}, by ${act}. Let it take its time.',
      b3: 'That was ${title}, by ${act}. Nobody hurry.',
      b4: [
        { text: 'Whoever is out on the roads right now, eyes open, hands warm.' },
        { text: 'The moons are up, and so are you. Nothing wrong with that.', night: true },
        { text: 'Nothing to say for a minute. Here is another one.' },
        { text: 'If you are building something, keep at it. Nobody sees the slow part.' },
      ],
      b5: '${act} at the Ember Bowl, come ${when}. Worth staying up for.',
      b6: '${act} is on at the Ember Bowl right now. If you are close, go.',
      b7: 'New in the shops, a Sorbz of ${album}, by ${act}. Take one home.',
      b8: 'That is me for a while. The songs will stay up with you.',
    } },
  { id: 'duskfall', station: 'Duskfall', blurb: 'Bar-room piano, and a rhyme on every bar.',
    sign: 'Duskfall Studio', plaque: 'Live. Wipe your boots.',
    host: 'Dez Harlow', voice: { name: 'en-US-BrianNeural', rate: '+6%', pitch: '-2Hz' }, acts: ['ivory-ash'], roster: ['Dottie Dynamite'],
    lines: {
      b1: 'You found Duskfall. Grab a stool.',
      b2: 'This is ${title}, by ${act}. Hold on to your drink.',
      b3: 'That was ${act}, with ${title}. Next one is already pouring.',
      b4: [
        { text: 'Ivory Ash says the tab is paid. Ivory Ash says a lot of things.' },
        { text: 'If you are driving, both hands on the wheel. If you are dancing, same advice.' },
        { text: 'Duskfall. The piano is out of tune on purpose — mostly.' },
        { text: 'Slow hour, quick hands. Here we go.' },
      ],
      b5: '${act} has the Ember Bowl, come ${when}. Get there early for a seat.',
      b6: '${act} just took the stage at the Ember Bowl. Go on, I will keep your stool.',
      b7: 'Fresh Sorbz in the shops. ${album}, by ${act}. Lasts longer than a drink.',
      b8: 'That is my shift. Play nice and pay your tabs.',
    } },
  { id: 'deep-night', station: 'Deep Night', blurb: 'A music box winds down — then the floor shakes.',
    sign: 'Deep Night Studio', plaque: 'Live. Keep your voice down.',
    host: 'Ambrose Vantry', voice: { name: 'en-GB-ThomasNeural', rate: '-15%', pitch: '-6Hz' }, acts: ['juniper-wells'], roster: ['Hollow Nave'],
    lines: {
      b1: 'Deep Night. Keep your voice down. Now turn it up.',
      b2: '${title}, by ${act}. Lean in.',
      b3: 'That was ${title}, by ${act}. Breathe.',
      b4: [
        { text: 'Hear the music box at the start? Count to three, then hold on to something.', before: 'juniper-wells' },
        { text: 'Look up if you can. The Rings are out, and this next one is heavy.', night: true },
        { text: 'Deep Night. Quiet voices — loud songs.' },
        { text: 'If something in your courser rattles, that is the song. Probably.' },
      ],
      b5: '${act}, live at the Ember Bowl, come ${when}. Stand close. You will feel it.',
      b6: 'It has started. ${act}, live at the Ember Bowl. Go.',
      b7: 'A new Sorbz is in the shops. ${album}, by ${act}. Worth every Mark.',
      b8: 'That is all from me. Keep the music box wound.',
    } },
]

// ── the HUD chrome: SIGNED 11-30d E, word for word ──
/** E3 */ export const TUNING = 'Tuning…'
/** E4 */ export const RADIO_OFF = 'Radio off'
/** E5 */ export const HINT_TUNE = 'tune'
/** E6 (11-30d G4, signed 11-30d) */ export const ONLY_STATIC = 'Only static out here.'
/** E2 */ export const nowPlaying = (track: string, act: string) => `${track} · ${act}`
/** PLACEHOLDER (functional label, owed to @lark): marks a track with no take downloaded yet (Alex picks; the slot plays silence) */
export const NO_TAKE = '(no take yet)'

/** the six calendar words, as 11-30e writes them mid-line (world/calendar.md:132-137) */
export const WHEN_WORDS = ['first light', 'Highsun', 'Lowsun', 'Duskfall', 'deep night', 'Lastdark'] as const
export type WhenWord = (typeof WHEN_WORDS)[number]

/** fill a line's slots; a slot with no value stays as written (a test asserts no line ships with one) */
export const fill = (t: string, s: Partial<Record<'title' | 'act' | 'album' | 'when', string>>) =>
  t.replace(/\$\{(title|act|album|when)\}/g, (m, k: 'title' | 'act' | 'album' | 'when') => s[k] ?? m)
