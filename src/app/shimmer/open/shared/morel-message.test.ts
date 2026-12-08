// node test: npx tsx src/app/shimmer/open/shared/morel-message.test.ts — a folk member's text through Morel (BETA M501 s6)
const mem = new Map<string, string>()
;(globalThis as any).localStorage = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => { mem.set(k, v) }, removeItem: (k: string) => { mem.delete(k) } }
;(globalThis as any).window = globalThis
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
void (async () => {
const { morelMessage, morelMessageText, MOREL_MESSAGE_TTL } = await import('./morel-ping')
const { linesAt, _resetSay, TTL } = await import('./hud-say')
const { markMet } = await import('./met')
const log = () => ((globalThis as any).__morelPing?.log ?? []) as { from: string; line: string }[]
_resetSay()
ok(morelMessage('Gregory', 'hi') === false && linesAt().length === 0 && log().length === 0, 'an UNMET sender cannot text (nothing said, nothing logged)')
markMet('Gregory')
ok(morelMessage('Gregory', 'hi') === true, 'a MET sender can text')
const l = linesAt().at(-1)
ok(l?.kind === 'morel', "the text is MOREL's line (chime + pulse), not a chat line")
ok(l?.text === 'Message from Gregory: hi' && l?.text === morelMessageText('Gregory', 'hi'), 'it carries the sender and their words verbatim')
ok(l?.ttl === MOREL_MESSAGE_TTL && MOREL_MESSAGE_TTL >= TTL.chat, 'it stays up as long as a chat line')
ok(log().length === 1 && log()[0].from === 'Gregory' && log()[0].line === 'hi', 'it lands in the Morel log')
ok(morelMessage('Otto', 'Ha!', true) === true && log().at(-1)?.from === 'Otto', 'an intro sender (Otto, the teacher) texts before a talk marks him met')
ok(morelMessage('Otto', '', true) === false, 'an empty line sends nothing')
ok(!((globalThis as any).__morelPing?.ids ?? []).length, 'a text lights no journal marker')
// the page wiring: Prospecting's milestone lines go through morelMessage, never as an 'Otto: ' chat line any more
const page = (await import('node:fs')).readFileSync(new URL('../ather/page.tsx', import.meta.url), 'utf8')
ok(/teacherLinesBetween\(from, g\.leveledTo\)\) morelMessage\(TEACHER, line, true\)/.test(page), "page.tsx: a milestone sends Otto's line as a Morel text")
ok(!/hudSay\(`\$\{TEACHER\}: /.test(page), "page.tsx: no plain 'Otto: ' chat line left")
console.log(fails ? `FAIL (${fails})` : 'PASS'); process.exit(fails ? 1 : 0)
})()
