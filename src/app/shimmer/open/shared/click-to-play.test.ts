// BETA M515: the session's first unlocked screen is the 'Click to play' card; after the first click it never shows again that
// session (the resume pill takes over). Run: npx tsx src/app/shimmer/open/shared/click-to-play.test.ts
import { readFileSync } from 'fs'
import { join } from 'path'

let pass = 0, fail = 0
const ok = (c: boolean, m: string) => { if (c) pass++; else { fail++; console.log('  FAIL', m) } }

const mem = new Map<string, string>()
;(globalThis as unknown as { sessionStorage: unknown }).sessionStorage = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => { mem.set(k, v) } }

async function main() {
  const M = await import('./click-to-play-state')
  // 1. the choice
  ok(M.centrePrompt({ unlocked: false, played: false }) === null, 'locked: nothing in the centre')
  ok(M.centrePrompt({ unlocked: false, played: true }) === null, 'locked after play: nothing')
  ok(M.centrePrompt({ unlocked: true, played: false }) === 'card', 'first unlocked screen: the card')
  ok(M.centrePrompt({ unlocked: true, played: true }) === 'resume', 'after the first click: the resume pill, never the card')
  // 2. the session store
  ok(M.clickPlayed() === false, 'a fresh tab has not played')
  M.markClickPlayed()
  ok(M.clickPlayed() === true, 'the first click marks the session')
  ok(mem.get(M.CLICK_PLAYED_KEY) === '1', 'kept in sessionStorage (survives the continent hop / a reload in this tab)')
  M.markClickPlayed()
  ok(M.clickPlayed() === true, 'idempotent')
  M.resetClickPlayedForTest()
  ok(M.clickPlayed() === true, 'a new page in the same tab reads it back: no card again')
  mem.clear(); M.resetClickPlayedForTest()
  ok(M.clickPlayed() === false, 'a new tab (empty session) shows the card again')
  // 3. wiring: the continent page (where a newborn first lands, the opening) draws the card first and the pill only after
  const src = readFileSync(join(__dirname, '../continent/page.tsx'), 'utf8')
  ok(/=== 'card' && <ClickToPlayCard \/>/.test(src), 'continent: the card is drawn when centrePrompt says card')
  ok(/=== 'resume' && \(\s*\n\s*<ResumePill \/>/.test(src), 'continent: the resume pill only when centrePrompt says resume')
  ok(/!optionsOpen && !talk && centrePrompt\(\{ unlocked: true, played: clickPlayed \}\) === 'resume' && \(/.test(src), "M535 s7: continent: no resume pill under a talk (it ghosted through Hollis's bubble)")
  ok(!/rgba\(250,244,232,\.96\)/.test(readFileSync(join(__dirname, 'npc-talk.tsx'), 'utf8')), 'M535 s7: the talk bubble face is opaque (nothing under it shows through)')
  // BETA M537: one shared pill, under the compass + XP bar, never back in the talk/face band (the old top 42%)
  const atherPage = readFileSync(join(__dirname, '../ather/page.tsx'), 'utf8')
  ok(/played && !building && !walkStep && \([^\n]*\n\s*<ResumePill \/>/.test(atherPage), 'ather: the shared pill, still behind M210 !building')
  for (const [name, s] of [['continent', src], ['ather', atherPage]] as const) ok(!/Click to resume<\/div>/.test(s) && !/top: '42%'/.test(s), `${name}: no page-drawn resume pill / nothing at 42%`)
  const RESUME_PILL_TOP = +(/export const RESUME_PILL_TOP = (\d+)/.exec(readFileSync(join(__dirname, "resume-pill.tsx"), "utf8"))?.[1] ?? NaN)   // read from source: the .tsx pulls the hearth kit
  ok(RESUME_PILL_TOP >= 12 + 62 + 30, `M537: the pill clears the compass (top 12, 57 tall) and the XP bar under it (top 74) (${RESUME_PILL_TOP})`)
  ok(RESUME_PILL_TOP + 30 <= 800 * 0.35 * 0.6, `M537: the pill sits high, well above the centre box + talk/face band at 1280x800 (${RESUME_PILL_TOP})`)
  ok(/const click = \(\) => \{ markClickPlayed\(\);/.test(src), 'continent: a click on the game marks the session (headless / a refused lock still counts)')
  ok(/if \(document\.pointerLockElement\) markClickPlayed\(\)/.test(src), 'continent: a pointer lock marks it too')
  ok(/errBirth !== null && centrePrompt/.test(src), 'continent: no card under the creator')
  // 4. s2 look: the card wears the Carved Hearth and carries the title + one subline (words from COPY, placeholders for @lark)
  const card = readFileSync(join(__dirname, 'click-to-play.tsx'), 'utf8')
  ok(/<HearthFrame[^>]*backdrop=\{false\}[^>]*closable=\{false\}[^>]*title=\{COPY\.title\}/.test(card), 's2: the card is a HearthFrame (no backdrop, no close knob), titled COPY.title')
  ok(/\{COPY\.sub\}/.test(card), 's2: the subline is COPY.sub')
  ok(/pointerEvents: 'none'/.test(card), 's2: clicks pass through the card to the game (the click that retires it)')
  ok(!/rgba\(12,16,20/.test(card), 's2: the dark pill styling is gone')
  ok(M.COPY.title.length > 0 && M.COPY.title.length <= 24 && M.COPY.sub.length > 0 && M.COPY.sub.length <= 60, 's2: short title, one short subline')
  // 4b. s3: the plot (ather) page's own first-load box is the same shared card, once a session, never over the builder
  const ather = readFileSync(join(__dirname, '../ather/page.tsx'), 'utf8')
  ok(/<div data-intro-card[^\n]*><ClickToPlayCard \/><\/div>/.test(ather), 's3 ather: the intro card is the shared ClickToPlayCard')
  ok(!/Ather · your plot and the Wilds<\/div>\s*\n\s*Click to play/.test(ather), 's3 ather: the old dark box + controls paragraph is gone')
  ok(/!played && !building && !walkStep && \(\s*\/\*[^\n]*\n\s*<div data-intro-card/.test(ather), 's3 ather: card only while not played, never over the builder (M531 s1b)')
  ok(/const played = lockedOnce \|\| clickPlayed/.test(ather), 's3 ather: played = this page locked OR the tab session already clicked')
  ok(/if \(locked\.current\) \{ setPlayed\(true\); markClickPlayed\(\) \}/.test(ather) && /markClickPlayed\(\); lockPointer\(/.test(ather), 's3 ather: a lock or a canvas click marks the session')
  // 5. s3 words: COPY is the SIGNED lark batch 12-09d, MAIN lines, word for word (read from the canon file)
  const canonP = '/root/athernyx/CANON/game/shimmer-lines-batch-2026-12-09d.md'
  let canon = ''; try { canon = readFileSync(canonP, 'utf8') } catch { /* no canon checkout here */ }
  if (canon) {
    ok(/^\*\*SIGNED by Alex/m.test(canon), 's3: batch 12-09d is signed')
    const main = (key: string) => { const row = canon.split('\n').find(l => l.startsWith(`| \`${key}\``)); return row ? row.split('|').map(c => c.trim())[4] : null }
    ok(main('click-play:title') === M.COPY.title, `s3: title = signed MAIN (${main('click-play:title')})`)
    ok(main('click-play:sub') === M.COPY.sub, `s3: subline = signed MAIN (${main('click-play:sub')})`)
  } else console.log('  (skip s3: canon file not on this box)')
  console.log(`click-to-play: ${pass} pass, ${fail} fail`)
  if (fail) process.exit(1)
}
main()
