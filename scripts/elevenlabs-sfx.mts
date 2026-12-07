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
// Batch mode (M337 s4): --file batch.json = [{id, text, secs, loop?, infl?}]. The text is the full prompt (no suffix added).
// Sibling rule: a row that is yay/nay/synth keeps its status and takes: the EL take goes on a NEW proposed row `<id>-el`,
// so Alex can yay it beside the old one. Any other row (needed/proposed) gets the take added to its own files, its source and
// licence kept (the EL licence is appended). Re-runs skip ids that already have an EL file. --conc N parallel requests.
const args = process.argv.slice(2)
let budget = 2000, dry = false, replace = false, conc = 4, takes = 1
const ids: { id: string; secs?: number; text?: string; loop?: boolean; infl?: number; k?: number }[] = []
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--budget') budget = Number(args[++i])
  else if (args[i] === '--dry') dry = true
  else if (args[i] === '--conc') conc = Number(args[++i])
  else if (args[i] === '--takes') takes = Number(args[++i]) // M494: N takes per id (take k skips once the id has > k EL files)
  else if (args[i] === '--replace') replace = true // overwrite take 1 in place instead of adding a new take
  else if (args[i] === '--file') ids.push(...JSON.parse(fs.readFileSync(args[++i], 'utf8')))
  else { const [id, s] = args[i].split(':'); ids.push({ id, secs: s ? Number(s) : undefined }) }
}
const envTxt = fs.readFileSync('/root/guardia-core/.env', 'utf8')
const key = envTxt.match(/^ELEVENLABS_API_KEY=(.*)$/m)?.[1].trim().replace(/^["']|["']$/g, '')
if (!key) throw new Error('no ELEVENLABS_API_KEY')

fs.mkdirSync(OUT_DIR, { recursive: true })
let rows: any[] = JSON.parse(fs.readFileSync(JSON_PATH, 'utf8'))
const DEF_BUS = (a: string) => (a === 'ui' ? 'ui' : a === 'ambience' ? 'ambience' : a === 'music' ? 'music' : 'sfx')
const EL_LIC = 'ElevenLabs Creator plan (commercial)'
let spent = 0, stop = false, done = 0
async function one({ id, secs, text, loop, infl, k = 0 }: (typeof ids)[number]) {
  if (stop || spent >= budget) return
  const base = rows.find(r => r.id === id)
  if (!base) { console.error('no row', id); return }
  const sibling = base.source === 'synth' || base.status === 'yay' || base.status === 'nay'
  const rowId = sibling ? `${id}-el` : id
  if (!replace && fs.readdirSync(OUT_DIR).filter(f => f.startsWith(`${id}-el-`)).length > k) return
  const duration = secs ?? DEFAULT_SECS[id] ?? 1.5
  const isLoop = loop ?? LOOP.has(id)
  const prompt = text ?? `${PROMPT[id] ?? base.desc}, ${SUFFIX}`
  if (dry) { console.log(id, duration, isLoop ? 'loop' : '', prompt); return }
  const res = await fetch('https://api.elevenlabs.io/v1/sound-generation?output_format=mp3_44100_128', {
    method: 'POST', headers: { 'xi-api-key': key!, 'Content-Type': 'application/json' },
    body: JSON.stringify({ text: prompt, duration_seconds: duration, prompt_influence: infl ?? 0.5, ...(isLoop ? { loop: true } : {}) }),
  })
  const cost = Number(res.headers.get('character-cost') ?? res.headers.get('x-character-count') ?? 0)
  if ([401, 402, 429].includes(res.status)) { stop = true; console.error(`HTTP ${res.status} on ${id}; stopping`, (await res.text()).slice(0, 200)); return }
  if (!res.ok) { console.error(`HTTP ${res.status} on ${id}`, (await res.text()).slice(0, 200)); return }
  spent += cost
  const buf = Buffer.from(await res.arrayBuffer())
  rows = JSON.parse(fs.readFileSync(JSON_PATH, 'utf8')) // re-read: other agents may edit (sync section below has no awaits)
  let row = rows.find(r => r.id === rowId)
  const prev = row?.files?.filter((f: string) => f.includes('-el-')) ?? []
  const n = replace && prev.length ? 1 : prev.length + 1
  const rel = `/sfx/el/${id}-el-${n}.mp3`
  fs.writeFileSync(path.join(ROOT, 'public', rel), buf)
  const note = `M337: ElevenLabs take ${n} (${duration}s${replace ? ', regenerated on Creator plan' : ''}${isLoop ? ', loop' : ''})`
  const b2 = rows.find(r => r.id === id)!
  if (!row) {
    const at = rows.findIndex(r => r.id === id)
    row = { id: rowId, area: b2.area, status: 'proposed', note: `${note}; alternative to ${id}, which stays`, desc: b2.desc, source: 'elevenlabs', bus: b2.bus ?? DEF_BUS(b2.area), ...(b2.vol !== undefined ? { vol: b2.vol } : {}), files: [] }
    rows.splice(at + 1, 0, row)
  } else row.note = [row.note, note].filter(Boolean).join(' | ')
  if (row.status === 'needed') row.status = 'proposed'
  if (!row.source) row.source = 'elevenlabs'
  row.bus = row.bus ?? DEF_BUS(row.area)
  row.licence = row.licence && !row.licence.includes(EL_LIC) ? `${row.licence}; ${EL_LIC}` : EL_LIC
  row.files = [...new Set([...(row.files ?? []), rel])]
  fs.writeFileSync(JSON_PATH, JSON.stringify(rows, null, 1) + '\n')
  done++
  console.log(`${id} -> ${rel} cost=${cost} total=${spent}/${budget}`)
}
// M494 s1b: a batch entry may carry its own k (take k+1), so takes 3-4 can use a different prompt than takes 1-2
const queue = ids.flatMap(e => Array.from({ length: Math.max(1, takes) }, (_, i) => ({ ...e, k: (e.k ?? 0) + i })))
await Promise.all(Array.from({ length: conc }, async () => { for (let e = queue.shift(); e; e = queue.shift()) await one(e) }))
console.log('rows', done, 'spent', spent)
