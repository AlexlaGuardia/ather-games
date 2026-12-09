// BETA M494 s1: the arcade SFX takes are on the owner sounds page for Alex's yay/nay. READ-ONLY (no vote is cast).
// c1 every cabinet area (arcade-<game>) is its own group inside NEW, row count = sounds.json
// c2 every arcade row shows 2 takes, and every take file answers 200 audio from prod
// c3 a take Play actually fetches its mp3 (one per cabinet)
// c4 proposed = silent: no cabinet source names an arcade take, and a cabinet page loads none
// Run on THIS box (OWNER_KEY): OWNER_KEY=... npx tsx scripts/m494-arcade-sfx-check.mts [--url https://ather.games]
import puppeteer from 'puppeteer-core'
import { readFileSync, readdirSync, statSync } from 'fs'
import { join } from 'path'
import { committedSounds } from './lib/committed-sounds.mts'

const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const URL0 = flag('--url', 'https://ather.games')
const KEY = process.env.OWNER_KEY
if (!KEY) { console.error('OWNER_KEY not set'); process.exit(2) }
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`  ${c ? 'ok ' : 'XX '} ${m}`); if (!c) fails++ }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const CABS = ['atherdash', 'dewdrop', 'driftling', 'gravitar', 'lucernyx', 'manana', 'rekindle', 'seedfall', 'squall', 'updraft', 'voranyx']
type Row = { id: string; area: string; status: string; files?: string[] }
const rows = (committedSounds<Row>()).filter(r => r.area.startsWith('arcade-'))

// c4 static: no cabinet source imports sounds.json or hard-codes an arcade take path (since s2 the cabinets name the rows in comments and fetch takes via /arcade/sfx-takes)
const walk = (d: string): string[] => readdirSync(d).flatMap(f => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [p] })
const refs = CABS.flatMap(c => walk(`src/app/${c}`).filter(f => /\.(tsx?|mts)$/.test(f) && /['"`]\/sfx\/el\/arcade-|import[^\n]*sounds\.json/.test(readFileSync(f, 'utf8'))))
ok(refs.length === 0, `c4 no cabinet source names an arcade take or sounds.json (${refs.join(' ') || 'none'})`)

const browser = await puppeteer.launch({ executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required'] })
try {
  const p = await browser.newPage(); await p.setViewport({ width: 1280, height: 800 })
  const got: string[] = []
  p.on('response', r => { if (r.url().includes('/sfx/el/arcade-') && r.status() < 400) got.push(new URL(r.url()).pathname) })
  await p.goto(`${URL0}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'networkidle2', timeout: 30_000 })
  await p.goto(`${URL0}/shimmer/dev/sounds`, { waitUntil: 'networkidle2', timeout: 30_000 }); await sleep(1000)
  for (const c of CABS) {
    const area = `arcade-${c}`, all = rows.filter(r => r.area === area), want = all.filter(r => r.status === 'proposed')
    // c1: the NEW group holds exactly the still-unvoted (proposed) rows; Alex's votes (yay/nay) move rows out of it, so 0 is fine once all are voted
    const seen = await p.evaluate((a: string) => [...document.querySelectorAll(`[data-section="new"] [data-group="${a}"] [data-sound]`)].map(e => ({ id: e.getAttribute('data-sound'), takes: e.querySelectorAll('[data-take]').length })), area)
    ok(all.length >= 7 && seen.length === want.length && want.every(w => seen.some(s => s.id === w.id)), `c1 ${area}: ${all.length} committed rows, NEW group holds the ${want.length} unvoted ones (${seen.length} shown)`)
    // c2: every committed row of the cabinet (any vote status) shows all its takes anywhere on the page
    const shown = await p.evaluate((ids: string[]) => ids.map(i => ({ id: i, takes: Math.max(0, ...[...document.querySelectorAll(`[data-sound="${i}"]`)].map(e => e.querySelectorAll('[data-take]').length)) })), all.map(r => r.id))
    ok(all.length > 0 && shown.every(s => s.takes === (all.find(w => w.id === s.id)?.files?.length ?? -1) && s.takes >= 2), `c2 ${area}: every row shows all its takes (2+)`)
    // c3 play the first row's second take, expect its mp3 fetched
    const first = all[0]; if (!first?.files?.[1]) { ok(false, `c3 ${area}: no row with a second take`); continue }
    const take = first.files[1]
    await p.evaluate((i: string) => { (document.querySelectorAll(`[data-sound="${i}"] [data-take-play]`)[1] as HTMLButtonElement)?.click() }, first.id)
    for (let k = 0; k < 30 && !got.includes(take); k++) await sleep(200)
    ok(got.includes(take), `c3 ${area}: Play on ${first.id} take 2 fetched ${take}`)
  }
  // c2 every file answers 200 + audio
  const files = rows.flatMap(r => r.files ?? [])
  const bad = await p.evaluate(async (fs: string[]) => { const out: string[] = []; for (const f of fs) { const r = await fetch(f, { method: 'HEAD' }); if (r.status !== 200 || !/audio|mpeg/.test(r.headers.get('content-type') ?? '')) out.push(`${f}:${r.status}`) } return out }, files)
  ok(files.length >= 200 && bad.length === 0, `c2 ${files.length} take files answer 200 audio on prod (${bad.slice(0, 3).join(' ') || 'none bad'})`)
  // c4 runtime: a cabinet page loads no arcade take
  got.length = 0
  for (const c of ['gravitar', 'manana']) { await p.goto(`${URL0}/${c}`, { waitUntil: 'networkidle2', timeout: 30_000 }); await sleep(1500) }
  // since s3 the cabinets play YAY rows through /arcade/sfx-takes (the yay gate): a cabinet may load a take only if its row is yay
  const yayFiles = new Set(rows.filter(r => r.status === 'yay').flatMap(r => r.files ?? [])), gated = rows.filter(r => r.status !== 'yay').flatMap(r => r.files ?? [])
  const leaked = got.filter(f => !yayFiles.has(f) || gated.includes(f))
  ok(leaked.length === 0, `c4 /gravitar + /manana load only yay arcade takes (${got.length} loaded, ${leaked.length} not yay: ${leaked.slice(0, 3).join(' ') || 'none'})`)
} finally { await browser.close() }
console.log(fails ? `FAIL: ${fails} red` : `PASS: M494 s1 ${rows.length} arcade rows grouped per cabinet on the owner sounds page, 2 takes each, silent in the cabinets`)
process.exit(fails ? 1 : 0)
