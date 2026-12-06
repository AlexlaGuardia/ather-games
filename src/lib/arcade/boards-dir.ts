// M484: where the arcade leaderboard route keeps its per-game JSON boards.
// Prod (pm2 ather-games) leaves ARCADE_BOARDS_DIR unset and gets <cwd>/data/leaderboards, unchanged.
// Dev servers (tools/devwin.sh, tools/devshared.sh) share prod's cwd, so they export a dev-only dir;
// without it a dev POST would write the PUBLIC boards.
import { join, resolve } from 'path'

export function boardsDir(env: Record<string, string | undefined> = process.env, cwd: string = process.cwd()): string {
  const v = env.ARCADE_BOARDS_DIR?.trim()
  return v ? resolve(cwd, v) : join(cwd, 'data', 'leaderboards')
}
