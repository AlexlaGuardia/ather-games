// BETA M332: render every line the radio hosts can say (radio.ts hostLine over the real playlists) with edge-tts (free; the box's
// /usr/local/bin/edge-tts, the voices + settings of 11-30e A) into public/open/radio/<voiceKey>.mp3, and list them in
// src/app/shimmer/open/radio/voices.json (the player plays a line only when its file is listed; else the HUD still shows it).
// Re-run after a line, a voice or a track title changes: files are keyed by voice + words, stale ones are removed.
//   npx tsx scripts/m332-radio-render.mts
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, unlinkSync, writeFileSync } from 'node:fs'
import { STUDIOS, playlist, voiceKey } from '../src/app/shimmer/open/radio/radio'
import { fill, WHEN_WORDS } from '../src/app/shimmer/open/radio/radio-lines'
import { ALBUMS } from '../src/app/shimmer/open/shared/sorbz'
import { ARTISTS } from '../src/app/shimmer/open/continent/concerts'

const OUT = 'public/open/radio', LIST = 'src/app/shimmer/open/radio/voices.json'
mkdirSync(OUT, { recursive: true })
const want = new Map<string, { st: (typeof STUDIOS)[number]; text: string }>()
for (const st of STUDIOS) {
  const L = st.lines, pl = playlist(st, ALBUMS), acts = ARTISTS.filter(a => st.acts.includes(a.id))
  const add = (text: string) => want.set(voiceKey(st, text), { st, text })
  for (const t of [L.b1, L.b8, ...L.b4.map(b => b.text)]) add(t)
  for (const t of pl) { add(fill(L.b2, { title: t.title, act: t.actName })); add(fill(L.b3, { title: t.title, act: t.actName })) }
  for (const a of acts) { add(fill(L.b6, { act: a.name })); for (const w of WHEN_WORDS) add(fill(L.b5, { act: a.name, when: w })) }
  // B7 (a new Sorbz in the shops) waits on a real shop-stock event (none yet): not rendered
}
let made = 0
for (const [k, { st, text }] of want) {
  const f = `${OUT}/${k}.mp3`
  if (existsSync(f)) continue
  execFileSync('edge-tts', ['--voice', st.voice.name, `--rate=${st.voice.rate}`, `--pitch=${st.voice.pitch}`, '--text', text, '--write-media', f], { stdio: 'ignore' })
  made++
}
let gone = 0
for (const f of readdirSync(OUT)) if (f.endsWith('.mp3') && !want.has(f.slice(0, -4))) { unlinkSync(`${OUT}/${f}`); gone++ }
writeFileSync(LIST, JSON.stringify([...want.keys()].sort()) + '\n')
console.log(`radio voices: ${want.size} lines, ${made} rendered, ${gone} stale removed -> ${OUT}, ${LIST}`)
