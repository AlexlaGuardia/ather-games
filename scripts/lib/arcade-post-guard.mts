// Default-safe arcade checks (chore 12-06, after the regression sweep found checks writing public daily rows).
// Import FIRST in any check that can reach an arcade end card:   import './lib/arcade-post-guard.mts'
//   default         loads scripts/lib/no-arcade-post.mts: every POST to /api/arcade/* is refused in-page (BLOCKED),
//                   so a run writes NO row on a public daily board. Daily legs report n/r (see postLeg / boardLeg).
//   --allow-post    (anywhere on the command line; stripped from process.argv before the check reads it)
//                   lets the POST through and prints a loud warning. Only for a slice that is ABOUT the daily path,
//                   A dev server is NOT a sandbox: next dev runs in this repo and writes the same data/leaderboards/*.json
//                   files prod serves, so an --allow-post run anywhere on this box writes a public row.
// Test players are named 'jin-check-*' (testPlayer), never 'wanderer' (the real anonymous default name).
const G: any = globalThis
const allow = process.argv.includes('--allow-post')
if (allow) {
  for (let i = process.argv.indexOf('--allow-post'); i >= 0; i = process.argv.indexOf('--allow-post')) process.argv.splice(i, 1)
}
if (allow && !G.__noArcadePostArmed) {
  const bar = '!'.repeat(96)
  console.log(`${bar}\n!! --allow-post: arcade POSTs are LIVE. Every daily run in this check writes a real row to the board at the\n!! target URL (a dev server on this box writes prod's own board files too). Only for a slice about the daily path.\n${bar}`)
} else {
  if (allow) console.log('[arcade-post-guard] --allow-post ignored: the no-arcade-post blocker is already armed (no-post-run / --import)')
  await import('./no-arcade-post.mts')
}

/** true = POSTs are refused in-page (the default). */
export const POST_BLOCKED: boolean = !!G.__noArcadePostArmed
/** the bodies the game TRIED to POST (only filled while blocked), oldest first. */
export const blockedPosts = (): any[] => (G.__arcadeBlocked ?? []).map((b: any) => b.body)

type Check = (ok: boolean, msg: string) => void
/** A "the run POSTs <score>" leg. Blocked: judged on the refused body, and a pass reads n/r (no row was written);
 *  a wrong / missing body is still a FAIL (the game did not try to post what it should). */
export function postLeg(check: Check, ok: boolean, msg: string) {
  if (POST_BLOCKED && ok) console.log(`n/r ${msg} [POST blocked by default; the refused body is right; --allow-post to send it]`)
  else check(ok, msg)
}
/** A "the board now has our row" leg: cannot pass while blocked, so it reads n/r and `probe` is not run. */
export async function boardLeg(check: Check, msg: string, probe: () => Promise<boolean>) {
  if (POST_BLOCKED) { console.log(`n/r ${msg} [no POST sent by default; --allow-post to run this leg]`); return }
  check(await probe(), msg)
}
/** localStorage line for page.evaluateOnNewDocument: a recognisable test player, never 'wanderer'. */
export const testPlayer = (tag: string) =>
  `try { localStorage.setItem('arcade.player', JSON.stringify({ id: 'jinchk${tag.replace(/[^a-z0-9]/gi, '')}' + Date.now().toString(36), name: 'jin-check-${tag}'.slice(0, 16) })) } catch {}`
