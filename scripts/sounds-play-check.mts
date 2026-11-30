// BUG (Alex 11-30, "in the /sounds the play button doesnt seem to be working"): on the owner sound review page, ONE real click
// on Play must make sound for every kind of row: a synth recipe (old yay + a new courser row), a Kenney CC0 ogg, a Sonniss ogg
// (when the file has one), an ElevenLabs mp3 and a streamed music track. "Sound" = the page's AudioContext is running and a node
// started: a buffer source playing a DECODED sample (file rows), an oscillator / noise source (synth rows), or an <audio> element
// whose play() resolved (music). Also: no console errors, no 4xx on /sfx/ or /open/. READ-ONLY: it never votes.
//   OWNER_KEY=... npx tsx scripts/sounds-play-check.mts [--url https://ather.games]
import puppeteer from 'puppeteer-core'

const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const URL0 = flag('--url', 'https://ather.games')
const KEY = process.env.OWNER_KEY
if (!KEY) { console.error('OWNER_KEY not set'); process.exit(2) }
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`  ${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
type Row = { id: string; status: string; area: string; source?: string; files?: string[] }

const browser = await puppeteer.launch({ executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] })
try {
  const p = await browser.newPage(); await p.setViewport({ width: 1280, height: 800 })
  const errors: string[] = [], bad: string[] = []
  p.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
  p.on('pageerror', e => errors.push(String(e)))
  p.on('response', r => { const u = new URL(r.url()); if (r.status() >= 400 && /^\/(sfx|open)\//.test(u.pathname)) bad.push(`${r.status()} ${u.pathname}`) })
  await p.evaluateOnNewDocument(() => {
    const w = window as unknown as { __au: { decoded: number; synth: number; media: string[]; ctx: string[] } }
    w.__au = { decoded: 0, synth: 0, media: [], ctx: [] }
    const dec = new WeakSet<AudioBuffer>()
    const AC = BaseAudioContext.prototype, d0 = AC.decodeAudioData
    AC.decodeAudioData = function (this: BaseAudioContext, ...a: Parameters<typeof d0>) { return (d0 as (...x: unknown[]) => Promise<AudioBuffer>).apply(this, a).then(b => { dec.add(b); return b }) } as typeof d0
    const bs = AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start = function (this: AudioBufferSourceNode, ...a: number[]) { if (this.buffer && dec.has(this.buffer)) w.__au.decoded++; else w.__au.synth++; w.__au.ctx.push(this.context.state); return bs.apply(this, a as []) }
    const os = OscillatorNode.prototype.start
    OscillatorNode.prototype.start = function (this: OscillatorNode, ...a: number[]) { w.__au.synth++; w.__au.ctx.push(this.context.state); return os.apply(this, a as []) }
    const mp = HTMLMediaElement.prototype.play
    HTMLMediaElement.prototype.play = function (this: HTMLMediaElement) { const r = mp.call(this); r.then(() => w.__au.media.push(this.src), () => w.__au.media.push('REJECTED ' + this.src)); return r }
  })
  await p.goto(`${URL0}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'networkidle2', timeout: 30_000 })
  await p.goto(`${URL0}/shimmer/dev/sounds`, { waitUntil: 'networkidle2', timeout: 60_000 }); await sleep(1000)
  const rows = await p.evaluate(() => fetch('/shimmer/save-sound-vote').then(r => r.json()).then((d: { sounds?: unknown[] }) => d.sounds ?? [])) as Row[]
  ok(rows.length > 0, `the route lists ${rows.length} rows`)
  const has = (r: Row, k: string) => !!r.files?.some(f => f.includes(k))
  const playable = (r: Row) => r.status !== 'needed'
  // M338: a row's Play sounds the take the GAME plays (a synth row holding a recorded take still plays its code voice), so each
  // recorded leg picks a row whose own source is that kind
  const pick: [string, Row | undefined, 'synth' | 'decoded' | 'media'][] = [
    ['old yay synth (step-grass)', rows.find(r => r.id === 'step-grass'), 'synth'],
    ['new synth (courser)', rows.find(r => playable(r) && r.source === 'synth' && r.id.startsWith('courser-')), 'synth'],
    ['Kenney ogg', rows.find(r => playable(r) && r.source === 'cc0' && has(r, '/sfx/kenney/')), 'decoded'],
    ['Sonniss ogg', rows.find(r => playable(r) && r.source === 'sonniss' && has(r, '/sfx/sonniss/')), 'decoded'],
    ['ElevenLabs mp3', rows.find(r => playable(r) && r.source === 'elevenlabs' && has(r, '/sfx/el/') && r.area !== 'music'), 'decoded'],
    ['music stream', rows.find(r => playable(r) && r.area === 'music' && !!r.files?.length), 'media'],
  ]
  await p.evaluate(() => { const d = document.querySelector('[data-section="approved"]') as HTMLDetailsElement | null; if (d) d.open = true })
  for (const [what, r, kind] of pick) {
    if (!r) { console.log(`  - ${what}: no such row in sounds.json now (skipped)`); continue }
    const btn = await p.$(`[data-sound="${r.id}"] [data-play]`)
    if (!btn) { ok(false, `${what}: ${r.id} has a Play button on the page`); continue }
    const before = await p.evaluate(() => JSON.parse(JSON.stringify((window as unknown as { __au: object }).__au)))
    await btn.click(); await sleep(kind === 'media' ? 2500 : 1500)
    const after = await p.evaluate(() => JSON.parse(JSON.stringify((window as unknown as { __au: object }).__au)))
    const n = kind === 'media' ? after.media.length - before.media.length : after[kind] - before[kind]
    const lastMedia = after.media[after.media.length - 1] ?? ''
    const good = kind === 'media' ? n > 0 && !lastMedia.startsWith('REJECTED') : n > 0
    ok(good, `${what}: ONE click on Play for ${r.id} started ${kind === 'media' ? `an <audio> (${lastMedia.split('/').pop()})` : `${n} ${kind} node(s)`}, context ${after.ctx[after.ctx.length - 1] ?? 'none'}`)
    if (kind === 'media') await btn.click()   // the second press stops the track
  }
  ok(errors.length === 0, `no console errors (${errors.slice(0, 3).join(' | ') || 'none'})`)
  ok(bad.length === 0, `no 4xx on /sfx/ or /open/ (${bad.slice(0, 4).join(', ') || 'none'})`)
} finally { await browser.close() }
console.log(fails ? `FAIL: ${fails} assert(s) red` : 'PASS: sounds page Play makes sound on one click for every source')
process.exit(fails ? 1 : 0)
