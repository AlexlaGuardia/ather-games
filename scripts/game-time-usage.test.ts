/**
 * A GAME-TIME WAIT RETURNS AN OBJECT, AND AN OBJECT IS ALWAYS TRUE.
 *
 * scripts/lib/game-time.mts `waitFor` / `walkUntilNoProgress` / `waitGameSeconds` return
 * `{ ok, gameS, realS, ... }`. Every check declares its own `ok = (c: boolean, m) => ...`, and tsx
 * does not typecheck, so `ok(await waitFor(...), msg)` printed PASS whether the wait hit or timed
 * out (M446, 12-09: m422-keys, m446-esc-talk, then 8 asserts of m522-courser-station). This scans
 * every scripts/*.mts that imports one of those waits from game-time and fails on any result that
 * lands in a boolean position without `.ok`:
 *   - direct: `ok(await waitFor(..))`, `if (await waitFor(..))`, `!await ..`, `x && await ..`, `? :`
 *   - held:   `const w = await waitFor(..)` then `w` (not `w.`) in ok(/check(/say(, if (, !, &&, ||, ?
 *   - helper: `const gw = (..) => waitFor(..)` makes `gw` a wait too (one level).
 * Scripts with their OWN boolean `waitFor(f, ms)` (the move-bench family) do not import it and are skipped.
 * Run: npx tsx scripts/game-time-usage.test.ts   (swept: scripts/**.test.ts)
 */
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const WAITS = ['waitFor', 'walkUntilNoProgress', 'waitGameSeconds']

/** blank out comments and the text of string literals (keeps ${...} inside templates), same length */
export function strip(src: string): string {
  let out = '', i = 0
  const tpl: number[] = []   // brace depth stack for template ${ }
  let depth = 0
  while (i < src.length) {
    const c = src[i], d = src[i + 1]
    if (c === '/' && d === '/') { while (i < src.length && src[i] !== '\n') { out += ' '; i++ } continue }
    if (c === '/' && d === '*') { while (i < src.length && !(src[i] === '*' && src[i + 1] === '/')) { out += src[i] === '\n' ? '\n' : ' '; i++ } out += '  '; i += 2; continue }
    if (c === '\'' || c === '"') {
      out += c; i++
      while (i < src.length && src[i] !== c && src[i] !== '\n') { if (src[i] === '\\') { out += ' '; i++ } out += ' '; i++ }
      out += src[i] ?? ''; i++; continue
    }
    if (c === '`' || (c === '}' && tpl.length && tpl[tpl.length - 1] === depth)) {
      if (c === '}') tpl.pop()
      out += c; i++
      while (i < src.length && src[i] !== '`' && !(src[i] === '$' && src[i + 1] === '{')) { if (src[i] === '\\') { out += ' '; i++ } out += src[i] === '\n' ? '\n' : ' '; i++ }
      if (src[i] === '$') { out += '${'; i += 2; tpl.push(depth); continue }
      out += src[i] ?? ''; i++; continue
    }
    if (c === '{') depth++
    if (c === '}') depth--
    out += c; i++
  }
  return out
}

function closeParen(s: string, open: number): number {
  let d = 0
  for (let i = open; i < s.length; i++) { if (s[i] === '(') d++; else if (s[i] === ')' && --d === 0) return i }
  return -1
}

const BOOL_BEFORE = /(?:\b(?:ok|check|say|assert)\s*\(|\bif\s*\(|\bwhile\s*\(|!|&&|\|\||\?|\breturn\s+!)\s*$/
const BOOL_AFTER = /^\s*(?:&&|\|\||\?(?![.?]))/

/** every misuse of a game-time wait result in one file's source; [] = clean */
export function misuses(src: string): string[] {
  const s = strip(src)
  const imp = src.match(/import\s*\{([^}]*)\}\s*from\s*'[^']*game-time\.mts'/)   // raw: strip() blanks the path
  if (!imp) return []
  const names = WAITS.filter(w => new RegExp(`\\b${w}\\b`).test(imp[1]))
  if (!names.length) return []
  // helpers: const gw = (...) => waitFor(  /  const settle = () => waitFor(
  for (const m of s.matchAll(/(?:const|let)\s+(\w+)\s*=\s*(?:async\s*)?\([^\n]*?\)\s*(?::[^=\n]+)?=>\s*(?:await\s+)?(\w+)\s*\(/g)) if (names.includes(m[2]) && !names.includes(m[1])) names.push(m[1])
  const bad: string[] = []
  const lineOf = (i: number) => s.slice(0, i).split('\n').length
  const call = new RegExp(`\\b(${names.join('|')})\\s*\\(`, 'g')
  for (const m of s.matchAll(call)) {
    const at = m.index!, end = closeParen(s, at + m[0].length - 1)
    if (end < 0) continue
    const before = s.slice(Math.max(0, at - 200), at)
    if (/(?:function\s+|\.)$/.test(before) || /(?:const|let)\s+$/.test(before)) continue   // a declaration / a method like p.waitFor
    if (!/\bawait\s*$/.test(before)) continue   // a helper body (`=> waitFor(`) or a returned promise: judged where it is awaited
    const pre = before.replace(/\bawait\s*$/, '')
    const after = s.slice(end + 1, end + 40)
    const wrapped = /(?:^|[^\w$\s)\]]|\breturn)\s*\(\s*$/.test(pre)   // a grouping paren: `ok((await`, not a call/if paren `ok(` / `if (`
    if (wrapped) {
      // (await waitFor(..)).ok is the right shape; (await waitFor(..)) anywhere else is the bug
      const close = after.match(/^\s*\)/)
      if (close && /^\s*\)\s*\.\s*\w/.test(after)) continue
      if (close && !BOOL_BEFORE.test(pre.replace(/\(\s*$/, '')) && !/^\s*\)\s*(?:,|\))/.test(after) && !BOOL_AFTER.test(after.replace(/^\s*\)/, ''))) continue
    }
    const held = pre.match(/(?:const|let)\s+(\w+)\s*=\s*$/) ?? pre.match(/\b(\w+)\s*=\s*$/)
    if (held && !wrapped) {
      const v = held[1], rest = s.slice(end + 1)
      let d = 0, blockEnd = rest.length   // the variable lives to the end of its block: `{ const w = ... }`
      for (let i = 0; i < rest.length; i++) { if (rest[i] === '{') d++; else if (rest[i] === '}' && --d < 0) { blockEnd = i; break } }
      const redecl = rest.slice(0, blockEnd).search(new RegExp(`(?:const|let)\\s+${v}\\b`))
      const scope = rest.slice(0, redecl < 0 ? blockEnd : redecl)
      for (const u of scope.matchAll(new RegExp(`(?<![\\w.$])${v}\\b(?!\\s*(?:\\.|\\?\\.|:|=[^=]))`, 'g'))) {
        const ub = scope.slice(Math.max(0, u.index! - 80), u.index!), ua = scope.slice(u.index! + v.length, u.index! + v.length + 20)
        if (BOOL_BEFORE.test(ub) || BOOL_AFTER.test(ua) || /^\s*\)/.test(ua) && /\b(?:ok|check|say|assert)\s*\(\s*$/.test(ub))
          bad.push(`${lineOf(end + 1 + u.index!)}: '${v}' (a ${m[1]} result) used as a boolean; use ${v}.ok`)
      }
      continue
    }
    if (!wrapped && (BOOL_BEFORE.test(pre) || BOOL_AFTER.test(after) || /\(\s*$/.test(pre) || /,\s*$/.test(pre))) bad.push(`${lineOf(at)}: ${m[1]}(..) result used as a boolean; use (await ${m[1]}(..)).ok`)
    else if (wrapped) bad.push(`${lineOf(at)}: (await ${m[1]}(..)) used as a boolean; add .ok`)
  }
  return bad
}

// ── self-test: each bad shape is caught, each good shape passes ──
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const IMP = `import { installGameClock, waitFor, walkUntilNoProgress } from './lib/game-time.mts'\n`
const BAD = {
  'ok(await waitFor(..), msg)': `ok(await waitFor(clk, () => true, { gameS: 4 }), 'x')`,
  'ok(await walkUntilNoProgress(..))': `ok(await walkUntilNoProgress(clk, { dist, done }), 'x')`,
  'if (await waitFor(..))': `if (await waitFor(clk, f, { gameS: 1 })) go()`,
  '!await waitFor(..)': `if (!await waitFor(clk, f, { gameS: 1 })) go()`,
  'a && await waitFor(..)': `const both = a && await waitFor(clk, f, { gameS: 1 })`,
  'ok((await waitFor(..)), msg)': `ok((await waitFor(clk, f, { gameS: 1 })), 'x')`,
  'held: ok(w, msg)': `const w = await waitFor(clk, f, { gameS: 1 })\nok(w, 'x')`,
  'held: if (!w)': `const w = await waitFor(clk, f, { gameS: 1 })\nif (!w) throw 1`,
  'held: w && x': `const w = await waitFor(clk, f, { gameS: 1 })\nok(w && x, 'y')`,
  'helper: ok(await gw(..))': `const gw = (pred: () => Promise<boolean>, gameS: number) => waitFor(clk, pred, { gameS })\nok(await gw(f, 3), 'x')`,
}
const GOOD = {
  'ok((await waitFor(..)).ok, msg)': `ok((await waitFor(clk, f, { gameS: 4 })).ok, 'x')`,
  'bare await': `await waitFor(clk, f, { gameS: 4 })\nawait waitFor(clk, f, { gameS: 1 }).catch(() => null)`,
  'held: w.ok / w.gameS / template': "const w = await waitFor(clk, f, { gameS: 1 })\nok(w.ok, `x ${w.gameS}`)\nif (!w.ok) throw 1",
  'held: word in a string/comment': "const up = await waitFor(clk, f, { gameS: 1 })\nok(up.ok, 'x')\n// goes up and over it\nconst s = 'c-up-on.png' && 'up?'",
  'helper: (await gw(..)).ok': `const gw = (g: number) => waitFor(clk, f, { gameS: g })\nif ((await gw(3)).ok) go()`,
  'a local boolean waitFor (no import)': `const waitFor = async (f: () => Promise<boolean>, ms = 60000) => true\nok(await waitFor(f, 9000), 'x')`,
}
for (const [k, v] of Object.entries(BAD)) ok(misuses((k.startsWith('a local') ? '' : IMP) + v).length > 0, `caught: ${k}`)
for (const [k, v] of Object.entries(GOOD)) { const b = misuses((k.startsWith('a local') ? '' : IMP) + v); ok(b.length === 0, `clean: ${k}${b.length ? ` (${b.join('; ')})` : ''}`) }

// ── the real scripts ──
const dir = join(process.cwd(), 'scripts')
let scanned = 0
for (const f of readdirSync(dir).filter(f => f.endsWith('.mts')).sort()) {
  const src = readFileSync(join(dir, f), 'utf8')
  if (!/game-time\.mts'/.test(src)) continue
  scanned++
  const b = misuses(src)
  if (b.length) ok(false, `scripts/${f}:\n    ${b.join('\n    ')}`)
}
ok(scanned >= 20, `scanned ${scanned} scripts that import game-time (an empty scan is not a pass)`)
console.log(fails ? `\n${fails} FAILED` : '\nall clean')
process.exit(fails ? 1 : 0)
