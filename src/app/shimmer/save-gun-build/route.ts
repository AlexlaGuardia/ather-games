// BETA M150 s6: save Alex's gun BUILD DIALS (open/shared/gun-build.json) from the Gun Tuner (/shimmer/dev/guns). The live game draws the
// six family guns on these (gun-build.ts gameBuild; a gun the file does not name falls back to the bench defaults, BUILD_BAKED).
//
// ★ NAMED `save-gun-build` TO INHERIT THE OWNER GATE: `proxy.ts` hard-403s `/shimmer/save-*` without the owner cookie. The route
//   checks the cookie itself too. Listed in tools/dev-written.txt: `coord build` refuses while a save sits uncommitted.
// ⚠ A SAVED DIAL IS LIVE IN THE GAME AT THE NEXT DEPLOY (gun-build.ts imports the JSON). The bench reads this route's GET.
// ★ NEVER A SILENT OVERWRITE: a POST that would change guns the file already holds must carry `replace: true` (the bench sends it only
//   from the owner's click on "Send my dials to the game"); otherwise 409 with what the file holds, so another device's save is never
//   clobbered by a browser that merely opened the bench.
import { NextRequest, NextResponse } from 'next/server'
import { readFile } from 'fs/promises'
import { join } from 'path'
import { safeWriteFile as writeFile } from '../lib/backup'
import { sameOriginPost } from '@/lib/accounts/save-guards'
import { cleanBuildFile, mergeBuildFile, buildFileText } from '../open/shared/gun-build'

const FILE = join(process.cwd(), 'src/app/shimmer/open/shared/gun-build.json')
const NOSTORE = { 'cache-control': 'no-store' }
const err = (error: string, status: number, extra: Record<string, unknown> = {}) => NextResponse.json({ error, ...extra }, { status, headers: NOSTORE })
const isOwner = (req: NextRequest) => {
  const c = req.cookies.get('ather_owner')?.value
  return !!c && !!process.env.OWNER_KEY && c === process.env.OWNER_KEY
}
async function load(): Promise<unknown> {
  let raw: string
  try { raw = await readFile(FILE, 'utf-8') } catch { return {} }
  return JSON.parse(raw)   // a corrupt file throws: the POST refuses rather than overwrite it
}

/** GET: the game's builds as saved (cleaned) */
export async function GET(req: NextRequest) {
  if (!isOwner(req)) return err('Owner only', 403)
  let builds = {}
  try { builds = cleanBuildFile(await load()) } catch { /* corrupt: show none */ }
  return NextResponse.json({ builds }, { headers: NOSTORE })
}

/** POST { builds: { [gun]: GunBuild }, replace?: true }: merge these guns into the file (each cleaned and clamped). */
export async function POST(req: NextRequest) {
  if (!isOwner(req)) return err('Owner only', 403)
  if (!sameOriginPost(req)) return err('Cross-site request refused', 403)
  let body: Record<string, unknown>
  try { const b = await req.json(); if (!b || typeof b !== 'object' || Array.isArray(b)) throw 0; body = b } catch { return err('Body must be JSON', 400) }
  const incoming = cleanBuildFile(body.builds)
  if (!Object.keys(incoming).length) return err('need builds: { gun: dials }', 400)
  let cur
  try { cur = cleanBuildFile(await load()) } catch { return err('gun-build.json is not valid JSON: refusing to overwrite it', 500) }
  const m = mergeBuildFile(cur, incoming)
  if (m.conflicts.length && body.replace !== true) return err('The game already holds other dials for these guns', 409, { conflicts: m.conflicts, builds: cur })
  try { await writeFile(FILE, buildFileText(m.next)) } catch (e) { return err(e instanceof Error ? e.message : 'Write failed', 500) }
  return NextResponse.json({ ok: true, builds: m.next, changed: m.changed, live: 'game at the next deploy' }, { headers: NOSTORE })
}
