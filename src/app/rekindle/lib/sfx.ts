// REKINDLE — sound. Cozy retro-vector machine: soft rotate clicks, a warm hum
// when flow connects, a rising whoom when a core catches, a little chord on a
// finished machine. Built on the shared arcade SFX engine.
import { SfxManager, type Patch } from '@/lib/arcade/sfx'

// M494 s3: events with no synth cue (silent today) play only their sounds.json row's take, once Alex votes it yay.
type Id = 'rotate' | 'connect' | 'rekindle' | 'complete' | 'mud' | 'unlock' | 'no-charge' | 'select'

const patch: Partial<Patch<Id>> = {
  // a dry mechanical click — a conduit turning in its socket
  rotate: (E, t) => {
    E.noise(t, { dur: 0.05, peak: 0.11, filter: 2600, filterType: 'bandpass', q: 2.5 })
    E.tone(t, 320, { type: 'triangle', dur: 0.05, peak: 0.05 })
  },
  // warm rising hum — Ather reaches a little further
  connect: (E, t) => {
    E.tone(t, 294, { glideTo: 441, dur: 0.16, type: 'sine', peak: 0.11, detune: 6, filter: 1400 })
  },
  // the core catches — a swelling whoom with a noise bloom
  rekindle: (E, t) => {
    E.tone(t, 174, { glideTo: 392, dur: 0.55, type: 'sine', peak: 0.18, detune: 9, vibHz: 5, vibDepth: 12 })
    E.noise(t, { dur: 0.45, peak: 0.09, filter: 500, sweepTo: 3200, filterType: 'lowpass' })
  },
  // machine fully lit — a small ascending chord
  complete: (E, t) => {
    ;[392, 523, 659, 784].forEach((f, i) =>
      E.tone(t + i * 0.085, f, { type: 'triangle', dur: 0.32, peak: 0.13, detune: 5 }),
    )
  },
}

export const sfx = new SfxManager<Id>(patch, {
  throttle: { rotate: 25, connect: 45 },
  storageKey: 'rekindle.sfx',
  takes: 'rekindle', // M494 s3: arcade-rekindle-* rows, yay only
  attract: true, // M494 s4: + arcade-rekindle-attract (area arcade-attract), the title-screen loop; page arms it on the title
})
