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
import { cleanClip, cleanClips, isClipKey, isCustom, customNameError } from '../open/shared/anim-clips'
import { CLIP_IDS } from '../open/shared/keeper-clips'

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

/** BETA M296 s4: a rig's BUILT-IN clip names (a custom clip may not take one): the Keeper's CLIP_IDS, or the glb's own animation
 *  names read from its JSON chunk (glb = 12-byte header, then chunk 0 = JSON). An unreadable glb = no names (the editor checks too). */
async function builtins(rig: string): Promise<string[]> {
  if (rig === 'keeper') return [...CLIP_IDS]
  const m = /^(spirit|manamal):([a-z0-9_-]{1,48})$/.exec(rig); if (!m) return []
  try {
    const b = await readFile(join(process.cwd(), 'public', `open/${m[1]}s`, `${m[2]}.glb`))
    const len = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + len).toString('utf-8')) as { animations?: { name?: string }[] }
    return (j.animations ?? []).map(a => a.name ?? '').filter(Boolean)
  } catch { return [] }
}
const split = (key: string) => { const i = key.indexOf('/'); return [key.slice(0, i), key.slice(i + 1)] as const }

export async function GET(req: NextRequest) {
  if (!isOwner(req)) return err('Owner only', 403)
  return NextResponse.json({ clips: await all(), rigs: await rigs() }, { headers: NOSTORE })
}

/** POST { key: '<rig>/<clip>', clip: {...} } saves one clip; { key, remove: true } deletes it; M296 s4: { key, renameTo: '<rig>/<new>' }
 *  renames a CUSTOM clip. A custom clip (clip.custom) needs a free custom name; a saved custom clip is never overwritten by a built-in
 *  save, nor a saved built-in by a custom one (409). Every write re-reads the file first (read-merge-write): other keys are untouched. */
export async function POST(req: NextRequest) {
  if (!isOwner(req)) return err('Owner only', 403)
  if (!sameOriginPost(req)) return err('Cross-site request refused', 403)
  let body: Record<string, unknown>
  try { const b = await req.json(); if (!b || typeof b !== 'object' || Array.isArray(b)) throw 0; body = b } catch { return err('Body must be JSON', 400) }
  if (!isClipKey(body.key)) return err('Unknown clip key', 400)
  const cur = await all()
  const [rig, name] = split(body.key)
  let out = body.key
  if (body.remove === true) delete cur[body.key]
  else if (body.renameTo !== undefined) {
    if (!isCustom(cur[body.key])) return err('Only a custom clip can be renamed', 409)
    if (!isClipKey(body.renameTo) || split(body.renameTo)[0] !== rig) return err('Rename stays on the same rig', 400)
    const why = customNameError(rig, split(body.renameTo)[1], await builtins(rig), cur, name)
    if (why) return err(why, 409)
    const c = cur[body.key]; delete cur[body.key]; cur[body.renameTo] = c; out = body.renameTo
  } else {
    const c = cleanClip(body.clip), had = cur[body.key]
    if (c.custom) {
      if (had && !isCustom(had)) return err('A built-in clip has that name', 409)
      if (!had) { const why = customNameError(rig, name, await builtins(rig), cur); if (why) return err(why, 409) }
    } else if (had && isCustom(had)) return err('That is a custom clip (save it as custom)', 409)
    cur[body.key] = c
  }
  const sorted = Object.fromEntries(Object.keys(cur).sort().map(k => [k, cur[k]]))
  try { await writeFile(FILE, JSON.stringify(sorted, null, 1) + '\n') } catch (e) { return err(e instanceof Error ? e.message : 'Write failed', 500) }
  return NextResponse.json({ ok: true, key: out, from: body.key, clip: cur[out] ?? null, file: 'src/app/shimmer/open/shared/anim-clips.json', live: 'editor now; game at the next deploy' }, { headers: NOSTORE })
}
