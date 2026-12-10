// BETA M523 s3 (walk 3 F8): the birth carousel's rune essences carry no em dash; the 19 rewritten lines are lark 12-10a F8
// MAIN word for word (SIGNED Alex 12-10, athernyx d8a63b3). Run: npx tsx src/app/shimmer/play3d/birth/runes-dash.test.ts
import { existsSync, readFileSync } from 'node:fs'
import { RUNES } from './runes.data'

let fails = 0, n = 0
const ok = (c: boolean, m: string) => { n++; if (!c) { fails++; console.log(`✗ ${m}`) } }

const all = RUNES
ok(all.length > 19, `runes read (${all.length})`)
const dashed = all.filter(r => /—/.test(r.essence))
ok(dashed.length === 0, `no em dash in any essence (${dashed.map(r => r.name).join(', ')})`)

const A = '/root/athernyx/CANON/game/shimmer-lines-batch-2026-12-10a.md'
if (existsSync(A)) {
  const md = readFileSync(A, 'utf8'), sec = md.slice(md.indexOf('## F8'), md.indexOf('## Summary'))
  const rows = [...sec.matchAll(/^\| (\d+) \| (\w+) \| (.+?) \| (.+?) \|$/gm)].map(m => ({ name: m[2], main: m[4] }))
  ok(rows.length === 19, `12-10a F8: 19 rows (${rows.length})`)
  for (const r of rows) {
    const rune = all.find(q => q.name === r.name)
    ok(!!rune && rune.essence === r.main, `F8 ${r.name}: "${rune?.essence}" = "${r.main}"`)
  }
} else console.log('(canon file absent: word checks skipped)')

console.log(fails ? `${fails}/${n} FAILED` : `runes-dash: ${n} passed`)
process.exit(fails ? 1 : 0)
