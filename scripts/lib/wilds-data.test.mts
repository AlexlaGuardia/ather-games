// BETA M446: no check reads the v1 Wilds data (public/open/wilds) by accident. v1 answers only `?wilds1=1` since M396 s2, so a check
// standing on v1 coords stands in empty v2 land and fails for no game reason. Read WILDS_DIR / WILDS_URL (./wilds-data.mts) instead.
// Exempt: bake-* (they write v1) and m396* (they compare v1 against v2 on purpose). Run: npx tsx scripts/lib/wilds-data.test.mts
import { readdirSync, readFileSync } from 'node:fs'
import { WILDS_DIR, WILDS_URL } from './wilds-data.mts'
let fails = 0
const ok = (c: boolean, m: string) => { console.log(c ? '  ok  ' : '  FAIL', m); if (!c) fails++ }
ok(WILDS_URL === '/open/ather2' && WILDS_DIR === 'public/open/ather2/', `live Wilds root = ${WILDS_URL} (${WILDS_DIR})`)
const exempt = (n: string) => n.startsWith('bake-') || n.startsWith('m396') || n === 'wilds-data.test.mts'
const hits: string[] = []
for (const dir of ['scripts', 'scripts/lib']) for (const n of readdirSync(dir)) {
  if (!/\.m?ts$/.test(n) || exempt(n)) continue
  readFileSync(`${dir}/${n}`, 'utf8').split('\n').forEach((l, i) => {
    const code = l.replace(/\/\/.*$/, ''); if (/^\s*\*/.test(l)) return
    if (/open\/wilds\//.test(code)) hits.push(`${dir}/${n}:${i + 1}`)
  })
}
ok(hits.length === 0, `no check reads v1 open/wilds/ (${hits.length}${hits.length ? ': ' + hits.slice(0, 8).join(' ') : ''})`)
console.log(fails ? `${fails} FAIL` : 'ALL PASS'); process.exit(fails ? 1 : 0)
