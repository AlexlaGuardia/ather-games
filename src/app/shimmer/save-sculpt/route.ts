// BETA M301 s1: save Alex's SCULPT BENCH pieces (open/shared/sculpts.json) as per-vertex offsets from the base pill (sculpt.ts).
//
// ★ NAMED `save-sculpt` TO INHERIT THE OWNER GATE: `proxy.ts` hard-403s `/shimmer/save-*` without the owner cookie. The route
//   checks the cookie itself too, so it holds without the proxy.
// The bench reads this route's GET, so a save shows at once on reload. Nothing in the game reads sculpts.json yet (the in-game
// torso is a later slice), so a save changes nothing a player sees.
import { NextRequest, NextResponse } from 'next/server'
import { readFile } from 'fs/promises'
import { join } from 'path'
import { safeWriteFile as writeFile } from '../lib/backup'
import { sameOriginPost } from '@/lib/accounts/save-guards'
import { PILL_ID, cleanOffsets, isPiece, parseSculpts, type SculptFile } from '../open/shared/sculpt'

const FILE = join(process.cwd(), 'src/app/shimmer/open/shared/sculpts.json')
const NOSTORE = { 'cache-control': 'no-store' }
const err = (error: string, status: number) => NextResponse.json({ error }, { status, headers: NOSTORE })
const isOwner = (req: NextRequest) => {
  const c = req.cookies.get('ather_owner')?.value
  return !!c && !!process.env.OWNER_KEY && c === process.env.OWNER_KEY
}
async function all(): Promise<SculptFile> {
  try { return parseSculpts(JSON.parse(await readFile(FILE, 'utf-8'))) } catch { return {} }
}

export async function GET(req: NextRequest) {
  if (!isOwner(req)) return err('Owner only', 403)
  return NextResponse.json({ base: PILL_ID, sculpts: await all() }, { headers: NOSTORE })
}

/** POST { piece: 'torso', base: PILL_ID, offsets: [[i, dx, dy, dz], ...] } saves a piece; { piece, remove: true } = back to the pill */
export async function POST(req: NextRequest) {
  if (!isOwner(req)) return err('Owner only', 403)
  if (!sameOriginPost(req)) return err('Cross-site request refused', 403)
  let body: Record<string, unknown>
  try { const b = await req.json(); if (!b || typeof b !== 'object' || Array.isArray(b)) throw 0; body = b } catch { return err('Body must be JSON', 400) }
  if (!isPiece(body.piece)) return err('Unknown piece', 400)
  const cur = await all()
  if (body.remove === true) delete cur[body.piece]
  else {
    if (body.base !== PILL_ID) return err(`Base must be ${PILL_ID}`, 400)
    const offsets = cleanOffsets(body.offsets)
    if (offsets.length) cur[body.piece] = { base: PILL_ID, offsets }
    else delete cur[body.piece]
  }
  // one offset per line: a sculpt diffs as the vertices that moved
  const lines = Object.keys(cur).sort().map(k => {
    const p = cur[k as keyof SculptFile]!
    return ` ${JSON.stringify(k)}: {\n  "base": ${JSON.stringify(p.base)},\n  "offsets": [${p.offsets.map(o => `\n   ${JSON.stringify(o)}`).join(',')}${p.offsets.length ? '\n  ' : ''}]\n }`
  })
  const text = lines.length ? `{\n${lines.join(',\n')}\n}\n` : '{}\n'
  try { await writeFile(FILE, text) } catch (e) { return err(e instanceof Error ? e.message : 'Write failed', 500) }
  const saved = cur[body.piece]
  return NextResponse.json({ ok: true, piece: body.piece, moved: saved?.offsets.length ?? 0, sculpt: saved ?? null }, { headers: NOSTORE })
}
