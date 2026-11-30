// ElevenLabs SFX pipeline (M337). Usage:
//   npx tsx scripts/elevenlabs-sfx.mts [--budget N] [--dry] id[:seconds] ...
// Reads ELEVENLABS_API_KEY from /root/guardia-core/.env at call time (never printed).
// Writes public/sfx/el/<id>-el-<n>.mp3 and records each take on the sounds.json row as a 'proposed' take.
// Rows with source 'synth' (e.g. courser-*) are NOT touched: the take goes on a sibling row `<id>-el`.
// The key lacks user_read, so credits are tallied from response headers (character-cost). Stops on 401/402/429.
import fs from 'node:fs'
import path from 'node:path'

const ROOT = path.resolve(import.meta.dirname, '..')
const JSON_PATH = path.join(ROOT, 'src/app/shimmer/open/shared/sounds.json')
const OUT_DIR = path.join(ROOT, 'public/sfx/el')
const SUFFIX = 'game sound effect, clean, no music, no voice'
const DEFAULT_SECS: Record<string, number> = {
  'gun-repeater-fire': 0.8, 'gun-repeater-reload': 1.8, 'gun-repeater-empty': 0.5,
  'gun-spitter-fire': 0.8, 'gun-spitter-reload': 1.8, 'gun-spitter-empty': 0.5,
  'gun-lance-fire': 1.2, 'gun-lance-reload': 2, 'gun-lance-empty': 0.5,
  'courser-engine': 3, 'courser-tyre-squeal': 1.5, 'courser-impact': 1,
}
// prompt overrides where the row desc is too abstract for the model
const PROMPT: Record<string, string> = {
  'courser-engine': 'steady idling sports car engine loop, low rumble, smooth and seamless',
  'courser-tyre-squeal': 'car tyres squealing in a hard drift on tarmac',
  'courser-impact': 'car hitting a wall or guard rail, a low heavy thump with a short metal crunch',
}

const LOOP = new Set(['courser-engine']) // sent with loop:true (seamless loop)
const args = process.argv.slice(2)
let budget = 2000, dry = false, replace = false
const ids: { id: string; secs?: number }[] = []
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--budget') budget = Number(args[++i])
  else if (args[i] === '--dry') dry = true
  else if (args[i] === '--replace') replace = true // overwrite take 1 in place instead of adding a new take
  else { const [id, s] = args[i].split(':'); ids.push({ id, secs: s ? Number(s) : undefined }) }
}
const envTxt = fs.readFileSync('/root/guardia-core/.env', 'utf8')
const key = envTxt.match(/^ELEVENLABS_API_KEY=(.*)$/m)?.[1].trim().replace(/^["']|["']$/g, '')
if (!key) throw new Error('no ELEVENLABS_API_KEY')

fs.mkdirSync(OUT_DIR, { recursive: true })
let rows: any[] = JSON.parse(fs.readFileSync(JSON_PATH, 'utf8'))
let spent = 0
for (const { id, secs } of ids) {
  const base = rows.find(r => r.id === id)
  if (!base) { console.error('no row', id); continue }
  const synth = base.source === 'synth'
  const rowId = synth ? `${id}-el` : id
  const duration = secs ?? DEFAULT_SECS[id] ?? 1.5
  const prompt = `${PROMPT[id] ?? base.desc}, ${SUFFIX}`
  if (spent >= budget) { console.error(`budget ${budget} reached (${spent}); stopping`); break }
  if (dry) { console.log(id, duration, prompt); continue }
  const res = await fetch('https://api.elevenlabs.io/v1/sound-generation?output_format=mp3_44100_128', {
    method: 'POST', headers: { 'xi-api-key': key, 'Content-Type': 'application/json' },
    body: JSON.stringify({ text: prompt, duration_seconds: duration, prompt_influence: 0.4, ...(LOOP.has(id) ? { loop: true } : {}) }),
  })
  const cost = Number(res.headers.get('character-cost') ?? res.headers.get('x-character-count') ?? 0)
  if ([401, 402, 429].includes(res.status)) { console.error(`HTTP ${res.status} on ${id}; stopping`, (await res.text()).slice(0, 200)); break }
  if (!res.ok) { console.error(`HTTP ${res.status} on ${id}`, (await res.text()).slice(0, 200)); continue }
  spent += cost
  rows = JSON.parse(fs.readFileSync(JSON_PATH, 'utf8')) // re-read: other agents may edit
  let row = rows.find(r => r.id === rowId)
  const prev = row?.files?.filter((f: string) => f.includes('-el-')) ?? []
  const n = replace && prev.length ? 1 : prev.length + 1
  const rel = `/sfx/el/${id}-el-${n}.mp3`
  fs.writeFileSync(path.join(ROOT, 'public', rel), Buffer.from(await res.arrayBuffer()))
  const note = `M337: ElevenLabs take ${n} (${duration}s${replace ? ', regenerated on Creator plan' : ''}${LOOP.has(id) ? ', loop' : ''})`
  if (!row) {
    const at = rows.findIndex(r => r.id === id)
    row = { id: rowId, area: base.area, status: 'proposed', note: `${note}; alternative to the ${id} synth, which stays`, desc: base.desc, source: 'elevenlabs', bus: 'sfx', files: [] }
    rows.splice(at + 1, 0, row)
  } else {
    row.note = [row.note, note].filter(Boolean).join(' | ')
  }
  if (row.status === 'needed') row.status = 'proposed'
  row.source = 'elevenlabs'; row.bus = row.bus ?? 'sfx'; row.licence = 'ElevenLabs Creator plan (commercial)'
  row.files = [...new Set([...(row.files ?? []), rel])]
  fs.writeFileSync(JSON_PATH, JSON.stringify(rows, null, 1) + '\n')
  console.log(`${id} -> ${rel} cost=${cost} total=${spent}/${budget}`)
}
console.log('spent', spent)
