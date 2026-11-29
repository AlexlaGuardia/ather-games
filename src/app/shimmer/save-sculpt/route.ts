// BETA M301 s1: save Alex's SCULPT BENCH pieces (open/shared/sculpts.json) as per-vertex offsets from the base pill (sculpt.ts).
//
// ★ NAMED `save-sculpt` TO INHERIT THE OWNER GATE: `proxy.ts` hard-403s `/shimmer/save-*` without the owner cookie. The route
//   checks the cookie itself too, so it holds without the proxy.
// The bench reads this route's GET, so a save shows at once on reload. M301 s2: the OWNER's own keeper reads this GET too (his dev
// skin: sculpt-wear.ts), so a save shows on his keeper on the next load; nobody else can read it (403), so no player sees it.
// Pieces: torso / scarf / belt / shoes (M301 s3: the pair saves once), each on its own base; zz-check-<piece> = a check's scratch key (the checks never touch his).
import { NextRequest, NextResponse } from 'next/server'
import { readFile } from 'fs/promises'
import { join } from 'path'
import { safeWriteFile as writeFile } from '../lib/backup'
import { sameOriginPost } from '@/lib/accounts/save-guards'
import { DEFAULT_XF, PILL_ID, SCULPT_PIECES, baseIdOf, cleanOffsets, cleanXf, countOf, isPiece, pieceOf, sameXf, splitSculpts, type SavedPiece, type SculptFile } from '../open/shared/sculpt'

const FILE = join(process.cwd(), 'src/app/shimmer/open/shared/sculpts.json')
const NOSTORE = { 'cache-control': 'no-store' }
const err = (error: string, status: number) => NextResponse.json({ error }, { status, headers: NOSTORE })
const isOwner = (req: NextRequest) => {
  const c = req.cookies.get('ather_owner')?.value
  return !!c && !!process.env.OWNER_KEY && c === process.env.OWNER_KEY
}
// M301 s4: the file split into what today's bases read (known) and everything else, KEPT verbatim on every write (an old-base save,
// e.g. an s2 band scarf, moves to `<key>.old-<base>`: sculpt.ts splitSculpts). A save never drops his work.
async function read(): Promise<{ known: SculptFile; keep: Record<string, unknown> }> {
  let raw: string
  try { raw = await readFile(FILE, 'utf-8') } catch { return { known: {}, keep: {} } }
  return splitSculpts(JSON.parse(raw))   // a corrupt file throws: the POST refuses rather than overwrite it
}
async function all(): Promise<SculptFile> {
  try { return (await read()).known } catch { return {} }
}

export async function GET(req: NextRequest) {
  if (!isOwner(req)) return err('Owner only', 403)
  return NextResponse.json({ base: PILL_ID, bases: Object.fromEntries(SCULPT_PIECES.map(p => [p, baseIdOf(p)])), sculpts: await all() }, { headers: NOSTORE })
}

/** POST { piece: 'torso' | 'scarf' | 'belt' | 'shoes' | 'zz-check-<piece>', base: that piece's base id, offsets: [[i, dx, dy, dz], ...] } saves a piece; { piece, remove: true } = back to the pill */
export async function POST(req: NextRequest) {
  if (!isOwner(req)) return err('Owner only', 403)
  if (!sameOriginPost(req)) return err('Cross-site request refused', 403)
  let body: Record<string, unknown>
  try { const b = await req.json(); if (!b || typeof b !== 'object' || Array.isArray(b)) throw 0; body = b } catch { return err('Body must be JSON', 400) }
  if (!isPiece(body.piece)) return err('Unknown piece', 400)
  let cur: SculptFile, keep: Record<string, unknown>
  try { ({ known: cur, keep } = await read()) } catch { return err('sculpts.json is not valid JSON: refusing to overwrite it', 500) }
  if (body.remove === true) delete cur[body.piece]
  else {
    const piece = pieceOf(body.piece)!
    if (body.base !== baseIdOf(piece)) return err(`Base must be ${baseIdOf(piece)}`, 400)
    const offsets = cleanOffsets(body.offsets, countOf(piece))
    const xf = piece === 'torso' ? null : cleanXf(body.xf, piece)
    if (offsets.length || (xf && !sameXf(xf, DEFAULT_XF[piece]))) cur[body.piece] = { base: baseIdOf(piece), offsets, ...(xf ? { xf } : {}) }
    else delete cur[body.piece]
  }
  // one offset per line: a sculpt diffs as the vertices that moved
  const lines = Object.keys(cur).sort().map(k => {
    const p = cur[k as keyof SculptFile] as SavedPiece
    return ` ${JSON.stringify(k)}: {\n  "base": ${JSON.stringify(p.base)},${p.xf ? `\n  "xf": ${JSON.stringify(p.xf)},` : ''}\n  "offsets": [${p.offsets.map(o => `\n   ${JSON.stringify(o)}`).join(',')}${p.offsets.length ? '\n  ' : ''}]\n }`
  })
  for (const k of Object.keys(keep).sort()) if (!(k in cur)) lines.push(` ${JSON.stringify(k)}: ${JSON.stringify(keep[k])}`)
  const text = lines.length ? `{\n${lines.join(',\n')}\n}\n` : '{}\n'
  try { await writeFile(FILE, text) } catch (e) { return err(e instanceof Error ? e.message : 'Write failed', 500) }
  const saved = cur[body.piece]
  return NextResponse.json({ ok: true, piece: body.piece, moved: saved?.offsets.length ?? 0, sculpt: saved ?? null }, { headers: NOSTORE })
}
