// BETA M340: Alex's LOOK REVIEW verdicts (Keep / Fix / Later / Kill) from /shimmer/dev/looks, into ONE file board/reviews.json
// ({M#: {verdict, note?, at}}). The hub applies them to the board rows; this route never edits a row.
//
// ★ NAMED `save-look-review` TO INHERIT THE OWNER GATE: `proxy.ts` hard-403s `/shimmer/save-*` without the owner cookie. The route
//   checks the cookie itself too, so it holds without the proxy. Reads + writes the SHARED TREE at request time (cwd).
import { NextRequest, NextResponse } from 'next/server'
import { safeWriteFile as writeFile } from '../lib/backup'
import { sameOriginPost } from '@/lib/accounts/save-guards'
import { REVIEWS, applyReview, loadCards, loadReviews } from '../dev/looks/looks'

const NOSTORE = { 'cache-control': 'no-store' }
const err = (error: string, status: number) => NextResponse.json({ error }, { status, headers: NOSTORE })
const isOwner = (req: NextRequest) => {
  const c = req.cookies.get('ather_owner')?.value
  return !!c && !!process.env.OWNER_KEY && c === process.env.OWNER_KEY
}

/** GET: every alex-look row as a card + the saved reviews. */
export async function GET(req: NextRequest) {
  if (!isOwner(req)) return err('Owner only', 403)
  try { return NextResponse.json({ cards: await loadCards(), reviews: await loadReviews() }, { headers: NOSTORE }) }
  catch (e: unknown) { return err(e instanceof Error ? e.message : 'Unknown error', 500) }
}

/** POST {id, verdict: keep|fix|later|kill|clear, note?}: save (or clear) one verdict. */
export async function POST(req: NextRequest) {
  if (!isOwner(req)) return err('Owner only', 403)
  if (!sameOriginPost(req)) return err('Cross-site request refused', 403)
  let body: Record<string, unknown>
  try { const b = await req.json(); if (!b || typeof b !== 'object' || Array.isArray(b)) throw 0; body = b } catch { return err('Body must be JSON', 400) }
  const next = applyReview(await loadReviews(), body, new Date().toISOString())
  if (typeof next === 'string') return err(next, 400)
  const sorted = Object.fromEntries(Object.keys(next).sort((a, b) => (parseInt(a.slice(1)) || 0) - (parseInt(b.slice(1)) || 0)).map(k => [k, next[k]]))
  await writeFile(REVIEWS(), JSON.stringify(sorted, null, 1) + '\n')
  return NextResponse.json({ ok: true, id: body.id, review: next[body.id as string] ?? null }, { headers: NOSTORE })
}
