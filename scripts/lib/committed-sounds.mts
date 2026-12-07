// The sounds.json a build is cut from = the COMMITTED file (coord build snapshots HEAD). The working-tree copy carries
// Alex's live dev-page saves (sounds review votes) that are not on prod until they are committed and built, so a check
// that compares prod against the working tree reads red on every fresh vote (M494 s2 c0, 12-07). Read HEAD; fall back to
// the file only where there is no git (a bare copy).
import { execFileSync } from 'child_process'
import { readFileSync } from 'fs'
export const SOUNDS_PATH = 'src/app/shimmer/open/shared/sounds.json'
export function committedSounds<T = unknown>(): T[] {
  try { return JSON.parse(execFileSync('git', ['show', `HEAD:${SOUNDS_PATH}`], { encoding: 'utf8', maxBuffer: 64 << 20 })) as T[] }
  catch { return JSON.parse(readFileSync(SOUNDS_PATH, 'utf8')) as T[] }
}
