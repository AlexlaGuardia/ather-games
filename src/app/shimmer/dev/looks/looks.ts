// BETA M340: the LOOK REVIEW page's server-side reader (/shimmer/dev/looks). Pure + fs helpers, NO 'use client' import: the
// routes import this. Reads board/rows/<M#>.md frontmatter (written by tools/board.py via yaml.safe_dump: flat `key: value`,
// plain or single-quoted scalars) and board/reviews.json (Alex's verdicts; the HUB applies them to the rows, this page never
// edits a row). ★ Both live in the SHARED TREE (process.cwd() = /root/ather-games on prod), read at request time, not bundled.
import { readdir, readFile } from 'fs/promises'
import { existsSync } from 'fs'
import { join, normalize, extname } from 'path'

/** The shared tree. Prod's cwd is the built ARCHIVE (frozen at the last build), so a look/row committed after it would 404:
 *  read from LOOKS_ROOT (default /root/ather-games when it exists), falling back to cwd for dev. */
export const TREE = () => process.env.ATHER_TREE || (existsSync('/root/ather-games/docs/looks') ? '/root/ather-games' : process.cwd())
export const BOARD = () => join(TREE(), 'board')
export const REVIEWS = () => join(BOARD(), 'reviews.json')
export const VERDICTS = ['keep', 'fix', 'later', 'kill'] as const
export type Verdict = (typeof VERDICTS)[number]
export type Review = { verdict: Verdict; note?: string; at: string }
export type Card = { id: string; area: string; title: string; ask: string; look: string; image: boolean; flag: string; sha: string; touched: string }

/** One YAML scalar as board.py writes it: 'single' ('' = '), "double" (JSON escapes), or plain. */
function scalar(v: string): string {
  v = v.trim()
  if (v.startsWith("'") && v.endsWith("'") && v.length >= 2) return v.slice(1, -1).replace(/''/g, "'")
  if (v.startsWith('"') && v.endsWith('"') && v.length >= 2) { try { return JSON.parse(v) as string } catch { return v.slice(1, -1) } }
  return v
}

/** The flat frontmatter of a row file. Nested values (lists) are skipped: the page needs only scalars. */
export function frontmatter(text: string): Record<string, string> {
  const m = /^---\n([\s\S]*?)\n---/.exec(text)
  const out: Record<string, string> = {}
  if (!m) return out
  for (const line of m[1].split('\n')) {
    const kv = /^([a-z_]+):(?: (.*))?$/.exec(line)
    if (kv && kv[2] !== undefined) out[kv[1]] = scalar(kv[2])
  }
  return out
}

const IMG = new Set(['.png', '.jpg', '.jpeg', '.gif', '.webp'])
export const IMG_TYPES: Record<string, string> = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp' }

/** A look path the image route may serve: under docs/looks/, an image extension, no traversal. Returns the clean relative
 *  path or null. */
export function safeLook(p: unknown): string | null {
  if (typeof p !== 'string' || !p || p.length > 300 || p.includes('\0') || p.includes('\\')) return null
  const n = normalize(p)
  if (n !== p || n.startsWith('/') || n.split('/').includes('..') || !n.startsWith('docs/looks/')) return null
  if (!IMG.has(extname(n).toLowerCase())) return null
  return n
}

/** The first `?flag=value` (or bare `?flag`) in an ask: the 'Try it' query for https://ather.games/shimmer. '' = none. */
export function flagOf(ask: string): string {
  const m = /\?([a-zA-Z][\w-]*)(=[^\s,)'`"*;]+)?/.exec(ask)
  if (!m) return ''
  const val = (m[2] ?? '').replace(/[:.]+$/, '')
  return `?${m[1]}${val}`
}

export function toCard(f: Record<string, string>): Card | null {
  if (f.status !== 'alex-look' || !/^M\d+/.test(f.id ?? '')) return null
  const look = f.look ?? ''
  return { id: f.id, area: f.area || 'other', title: f.title ?? '', ask: f.ask ?? '', look, image: !!safeLook(look), flag: flagOf(f.ask ?? ''), sha: f.sha ?? '', touched: f.touched ?? '' }
}

/** Grouped by area (alphabetical), oldest `touched` first inside an area, then by row number. */
export function sortCards(cs: Card[]): Card[] {
  const num = (id: string) => parseInt(id.slice(1), 10) || 0
  return [...cs].sort((a, b) => a.area.localeCompare(b.area) || a.touched.localeCompare(b.touched) || num(a.id) - num(b.id))
}

export async function loadCards(): Promise<Card[]> {
  const dir = join(BOARD(), 'rows')
  const names = (await readdir(dir)).filter(n => /^M\d+[\w-]*\.md$/.test(n))
  const cards: Card[] = []
  for (const n of names) {
    const c = toCard(frontmatter(await readFile(join(dir, n), 'utf-8')))
    if (c) cards.push(c)
  }
  return sortCards(cards)
}

export async function loadReviews(): Promise<Record<string, Review>> {
  try { const j = JSON.parse(await readFile(REVIEWS(), 'utf-8')); return j && typeof j === 'object' && !Array.isArray(j) ? j : {} } catch { return {} }
}

/** Apply one verdict (or `clear`) to the reviews map. Returns an error string or the next map. */
export function applyReview(cur: Record<string, Review>, body: { id?: unknown; verdict?: unknown; note?: unknown }, now: string): string | Record<string, Review> {
  if (typeof body.id !== 'string' || !/^M\d+[\w-]*$/.test(body.id) || body.id.length > 20) return 'need id (M#)'
  const next = { ...cur }
  if (body.verdict === 'clear') { delete next[body.id]; return next }
  if (typeof body.verdict !== 'string' || !(VERDICTS as readonly string[]).includes(body.verdict)) return 'verdict must be keep | fix | later | kill | clear'
  const note = typeof body.note === 'string' ? body.note.slice(0, 1000) : ''
  next[body.id] = { verdict: body.verdict as Verdict, ...(note ? { note } : {}), at: now }
  return next
}
