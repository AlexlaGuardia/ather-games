// BETA M296 s1: save Alex's ANIMATION CLIPS (open/shared/anim-clips.json), one clip at a time, from the editor /shimmer/dev?mode=anim.
//
// ★ NAMED `save-anim` TO INHERIT THE OWNER GATE: `proxy.ts` hard-403s `/shimmer/save-*` without the owner cookie. The route
//   checks the cookie itself too, so it holds without the proxy.
// ⚠ A SAVED KEEPER CLIP IS LIVE IN THE GAME AT THE NEXT DEPLOY: keeper-clips.ts imports the json and plays the saved clip first.
// GET also lists the rigs the editor can open (every glb under public/open/spirits + public/open/manamals).
import { NextRequest, NextResponse } from 'next/server'
import { readFile, readdir } from 'fs/promises'
import { join } from 'path'
import { safeWriteFile as writeFile } from '../lib/backup'
import { sameOriginPost } from '@/lib/accounts/save-guards'
import { cleanClip, cleanClips, isClipKey } from '../open/shared/anim-clips'

const FILE = join(process.cwd(), 'src/app/shimmer/open/shared/anim-clips.json')
const NOSTORE = { 'cache-control': 'no-store' }
const err = (error: string, status: number) => NextResponse.json({ error }, { status, headers: NOSTORE })
const isOwner = (req: NextRequest) => {
  const c = req.cookies.get('ather_owner')?.value
  return !!c && !!process.env.OWNER_KEY && c === process.env.OWNER_KEY
}
async function all() {
  try { return cleanClips(JSON.parse(await readFile(FILE, 'utf-8'))) } catch { return {} }
}
async function rigs() {
  const out: { rig: string; url: string }[] = []
  for (const kind of ['spirit', 'manamal'] as const) {
    const dir = `open/${kind}s`
    try {
      for (const f of (await readdir(join(process.cwd(), 'public', dir))).sort()) {
        const m = /^([a-z0-9_-]{1,48})\.glb$/.exec(f); if (m) out.push({ rig: `${kind}:${m[1]}`, url: `/${dir}/${f}` })
      }
    } catch { /* no folder: no rigs of that kind */ }
  }
  return out
}

export async function GET(req: NextRequest) {
  if (!isOwner(req)) return err('Owner only', 403)
  return NextResponse.json({ clips: await all(), rigs: await rigs() }, { headers: NOSTORE })
}

/** POST { key: '<rig>/<clip>', clip: {...} } saves one clip; { key, remove: true } deletes it */
export async function POST(req: NextRequest) {
  if (!isOwner(req)) return err('Owner only', 403)
  if (!sameOriginPost(req)) return err('Cross-site request refused', 403)
  let body: Record<string, unknown>
  try { const b = await req.json(); if (!b || typeof b !== 'object' || Array.isArray(b)) throw 0; body = b } catch { return err('Body must be JSON', 400) }
  if (!isClipKey(body.key)) return err('Unknown clip key', 400)
  const cur = await all()
  if (body.remove === true) delete cur[body.key]
  else cur[body.key] = cleanClip(body.clip)
  const sorted = Object.fromEntries(Object.keys(cur).sort().map(k => [k, cur[k]]))
  try { await writeFile(FILE, JSON.stringify(sorted, null, 1) + '\n') } catch (e) { return err(e instanceof Error ? e.message : 'Write failed', 500) }
  return NextResponse.json({ ok: true, key: body.key, clip: cur[body.key] ?? null, file: 'src/app/shimmer/open/shared/anim-clips.json', live: 'editor now; game at the next deploy' }, { headers: NOSTORE })
}
