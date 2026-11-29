// BETA M302: save the BAKED game versions of Alex's sculpt pieces (open/shared/sculpts-baked.json): per piece a NEAR mesh (~1-2k tris)
// and a FAR mesh (~300-500), made on the bench's Bake panel (open/shared/sculpt-bake.ts) from the DENSE save. His dense sculpts.json is
// never read for writing here, never touched: a bake is a separate file, and each bake carries `src` (the dense save's fingerprint),
// so a re-sculpt makes its bake stale (the game wears the dense piece until he bakes again).
// ★ NAMED `save-sculpt-baked` TO INHERIT THE OWNER GATE (proxy.ts 403s /shimmer/save-* without the owner cookie); checks the cookie too.
// GET = the file (owner only: his own keeper reads it, sculpt-wear.ts). POST { piece, src, q, near, far, sym, sil } saves a bake;
// { piece, remove: true } drops one; { use: true|false } = "Use baked in game".
import { NextRequest, NextResponse } from 'next/server'
import { readFile } from 'fs/promises'
import { join } from 'path'
import { safeWriteFile as writeFile } from '../lib/backup'
import { sameOriginPost } from '@/lib/accounts/save-guards'
import { isPiece } from '../open/shared/sculpt'
import { cleanStored, parseBaked, type BakedFile } from '../open/shared/sculpt-bake'

const FILE = join(process.cwd(), 'src/app/shimmer/open/shared/sculpts-baked.json')
const NOSTORE = { 'cache-control': 'no-store' }
const err = (error: string, status: number) => NextResponse.json({ error }, { status, headers: NOSTORE })
const isOwner = (req: NextRequest) => {
  const c = req.cookies.get('ather_owner')?.value
  return !!c && !!process.env.OWNER_KEY && c === process.env.OWNER_KEY
}
async function read(): Promise<BakedFile> {
  let raw: string
  try { raw = await readFile(FILE, 'utf-8') } catch { return { use: false, pieces: {} } }
  return parseBaked(JSON.parse(raw))   // a corrupt file throws: the POST refuses rather than overwrite it
}

export async function GET(req: NextRequest) {
  if (!isOwner(req)) return err('Owner only', 403)
  let baked: BakedFile
  try { baked = await read() } catch { baked = { use: false, pieces: {} } }
  return NextResponse.json({ baked }, { headers: NOSTORE })
}

export async function POST(req: NextRequest) {
  if (!isOwner(req)) return err('Owner only', 403)
  if (!sameOriginPost(req)) return err('Cross-site request refused', 403)
  let body: Record<string, unknown>
  try { const b = await req.json(); if (!b || typeof b !== 'object' || Array.isArray(b)) throw 0; body = b } catch { return err('Body must be JSON', 400) }
  let cur: BakedFile
  try { cur = await read() } catch { return err('sculpts-baked.json is not valid JSON: refusing to overwrite it', 500) }
  if (typeof body.use === 'boolean' && body.piece === undefined) cur.use = body.use
  else {
    if (!isPiece(body.piece)) return err('Unknown piece', 400)
    if (body.remove === true) delete cur.pieces[body.piece]
    else {
      const near = cleanStored(body.near), far = cleanStored(body.far)
      if (!near || !far) return err('near / far must be meshes { pos, index } (at most 4000 tris)', 400)
      if (typeof body.src !== 'string' || body.src.length > 64) return err('src must be the dense save fingerprint', 400)
      const q = Number(body.q), sil = Number(body.sil)
      cur.pieces[body.piece] = { src: body.src, q: Number.isFinite(q) ? Math.max(0, Math.min(1, q)) : 0.5, near, far, sym: body.sym === true, sil: Number.isFinite(sil) ? Math.round(sil * 1e5) / 1e5 : 0 }
    }
  }
  // one piece per line block, positions + indices on one line each (a re-bake diffs as whole pieces, not 10k lines)
  const keys = Object.keys(cur.pieces).sort()
  const text = `{\n "use": ${cur.use},\n "pieces": {${keys.map(k => { const p = cur.pieces[k]; return `\n  ${JSON.stringify(k)}: {\n   "src": ${JSON.stringify(p.src)}, "q": ${p.q}, "sym": ${p.sym}, "sil": ${p.sil},\n   "near": {\n    "pos": ${JSON.stringify(p.near.pos)},\n    "index": ${JSON.stringify(p.near.index)}\n   },\n   "far": {\n    "pos": ${JSON.stringify(p.far.pos)},\n    "index": ${JSON.stringify(p.far.index)}\n   }\n  }` }).join(',')}${keys.length ? '\n ' : ''}}\n}\n`
  try { await writeFile(FILE, text) } catch (e) { return err(e instanceof Error ? e.message : 'Write failed', 500) }
  const saved = typeof body.piece === 'string' ? cur.pieces[body.piece] : undefined
  return NextResponse.json({ ok: true, use: cur.use, piece: body.piece ?? null, tris: saved ? { near: saved.near.index.length / 3, far: saved.far.index.length / 3 } : null }, { headers: NOSTORE })
}
