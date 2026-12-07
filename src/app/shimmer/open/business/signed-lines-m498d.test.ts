// SIGNED LINES, WORD FOR WORD (BETA M498 s4, batch 12-07d › A + B, all MAIN): Kael's ledger once the cells are first charged
// (the struck charge line's new margin + the gift, the page's last open line) and the five repair labels in ship-repair.ts LABEL.
// athernyx CANON/game/shimmer-lines-batch-2026-12-07d.md, SIGNED 12-07. "Keep as is." rows = the placeholder column, kept.
// Needs /root/athernyx; elsewhere SKIP.   npx tsx src/app/shimmer/open/business/signed-lines-m498d.test.ts
import { existsSync, readFileSync } from 'node:fs'
import { LABEL, FIRST_CHARGE_SHARDS, LEDGER_CHARGE_LINE, LEDGER_CHARGE_MARGIN, LEDGER_CHARGED_MARGIN, LEDGER_GIFT_LINE } from '../shared/ship-repair'
const BATCH = '/root/athernyx/CANON/game/shimmer-lines-batch-2026-12-07d.md'
if (!existsSync(BATCH)) { console.log('SKIP: athernyx canon not on this machine'); process.exit(0) }
let fails = 0, n = 0
const ok = (c: boolean, m: string) => { n++; if (!c) { fails++; console.log(`✗ ${m}`) } }
const src = readFileSync(BATCH, 'utf8')
ok(/^\*\*SIGNED — Alex, 2026-12-07[^*]*all MAIN\*\*/m.test(src), 'the batch is SIGNED, all MAIN')
const sec = (h: RegExp) => src.split(/^## /m).find(s => h.test(s)) ?? ''
// A · Kael's ledger, MAIN
const aMain = sec(/^A\. Kael's ledger/).split(/\*\*MAIN \(Kael's hand/)[1]?.split(/\*\*ALT/)[0] ?? ''
ok(!!aMain, 'section A MAIN found')
const struck = aMain.match(/^- ~~(.+?)~~ — \*margin:\* (.+)$/m)
ok(struck?.[1] === LEDGER_CHARGE_LINE, `A struck line is the signed charge line ("${struck?.[1]}")`)
ok(struck?.[2].trim() === LEDGER_CHARGED_MARGIN, `A struck margin: game "${LEDGER_CHARGED_MARGIN}" vs canon "${struck?.[2]}"`)
const gift = aMain.match(/^- \*\*(.+?)\*\*\s*$/m)?.[1]
ok(gift === LEDGER_GIFT_LINE, `A gift (open last line): game "${LEDGER_GIFT_LINE}" vs canon "${gift}"`)
ok(LEDGER_CHARGE_MARGIN === 'Empty cells. Should have checked first.', 'A: the open-stage margin stays as signed in 11-23b')
// B · the table's MAIN column ({N} = FIRST_CHARGE_SHARDS; "Keep as is." = the current placeholder column)
const B = sec(/^B\. Repair labels/)
const rows: Record<string, string> = {}
for (const m of B.matchAll(/^\| `(\w+)` \| ([^|]+?) \| ([^|]+?) \| [^|]*? \| [^|]*?\|$/gm)) {
  const main = m[3].trim()
  rows[m[1]] = (/^\*\*Keep as is\.\*\*$/.test(main) ? m[2].trim() : main).replace('{N}', String(FIRST_CHARGE_SHARDS))
}
const wired: [string, string][] = [['fitted', LABEL.fitted], ['chargePrompt', LABEL.chargePrompt], ['charged', LABEL.charged], ['empty', LABEL.empty], ['chargeEntryReady', LABEL.chargeEntryReady]]
ok(Object.keys(rows).length === wired.length, `B: ${Object.keys(rows).length} rows in canon, ${wired.length} wired`)
for (const [k, g] of wired) ok(rows[k] === g, `B ${k}: game "${g}" vs canon MAIN "${rows[k]}"`)
console.log(fails ? `FAIL ${fails}/${n}` : `PASS ${n}/${n}`); process.exit(fails ? 1 : 0)
