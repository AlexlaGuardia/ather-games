// Daily label is CLIENT-ONLY. Run: npx tsx src/lib/arcade/daily-ssr.test.tsx
// 12-07 (play-voranyx): React #418 on Voranyx. Cabinet pages are prerendered at build time, so a daily number
// rendered on the server bakes the BUILD day into the HTML; after UTC midnight the browser computes the next
// day and hydration fails. This fails if (a) <DailyNo/> / useDailyNumber() render a day on the server, or
// (b) any arcade .tsx under src/app calls dailyNumber() in render instead of using them.
import assert from 'node:assert/strict'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { renderToStaticMarkup } from 'react-dom/server'
import { DailyNo, useDailyNumber, useDailyKey } from './DailyNo'
import { dailyNumber } from './daily'

let n = 0
const t = (name: string, f: () => void) => { f(); n++; console.log(`ok ${name}`) }

t('<DailyNo/> renders no day number on the server, but keeps its 3ch slot', () => {
  const html = renderToStaticMarkup(<DailyNo />)
  assert.ok(!/\d/.test(html.replace(/min-width:3ch/, '')), `server HTML carries a digit: ${html}`)
  assert.match(html, /data-daily-no/)
  assert.match(html, /min-width:3ch/)
  assert.ok(!html.includes(String(dailyNumber())))
})

t('useDailyNumber / useDailyKey are null on the server', () => {
  let num: unknown = 'unset', key: unknown = 'unset'
  const Probe = () => { num = useDailyNumber(); key = useDailyKey(); return null }
  renderToStaticMarkup(<Probe />)
  assert.equal(num, null)
  assert.equal(key, null)
})

// the source rule: no arcade render path calls dailyNumber(). The only call left in src/app .tsx is
// ArcadePanelFill's, inside its useEffect (client-only by construction); asserted structurally below.
const ROOT = join(__dirname, '..', '..', 'app')
const tsx: string[] = []
const walk = (d: string) => {
  for (const f of readdirSync(d)) {
    const p = join(d, f)
    if (statSync(p).isDirectory()) { if (f !== 'node_modules' && f !== 'api') walk(p) }
    else if (p.endsWith('.tsx') && !p.endsWith('.test.tsx')) tsx.push(p)
  }
}
walk(ROOT)

t('no arcade .tsx renders dailyNumber() (use <DailyNo/> or useDailyNumber())', () => {
  assert.ok(tsx.length > 20, `walked too few files (${tsx.length}): the scan lost its subject`)
  const offenders: string[] = []
  let panelSeen = false
  for (const p of tsx) {
    const src = readFileSync(p, 'utf8')
    const lines = src.split('\n')
    lines.forEach((l, i) => {
      if (!/\bdailyNumber\(/.test(l) || /^\s*(\/\/|\*)/.test(l)) return
      if (p.endsWith('/_components/ArcadePanelFill.tsx')) {
        // allowed only inside its useEffect: a useEffect( opener within the 4 lines above
        if (lines.slice(Math.max(0, i - 4), i).some((x) => x.includes('useEffect('))) { panelSeen = true; return }
      }
      offenders.push(`${p.slice(ROOT.length + 1)}:${i + 1}: ${l.trim()}`)
    })
  }
  assert.deepEqual(offenders, [], `dailyNumber() in a render path:\n${offenders.join('\n')}`)
  assert.ok(panelSeen, 'ArcadePanelFill no longer calls dailyNumber() in its useEffect: update this test')
})

t('the cabinets that show a daily label use <DailyNo/>', () => {
  const users = tsx.filter((p) => readFileSync(p, 'utf8').includes('<DailyNo />'))
  for (const g of ['voranyx', 'seedfall', 'atherdash', 'ward', 'updraft', 'driftling', 'squall', 'gravitar', 'rekindle', 'vault', 'dewdrop', 'manana']) {
    assert.ok(users.some((p) => p.includes(`/app/${g}/page.tsx`)), `${g} does not use <DailyNo/>`)
  }
})

console.log(`\n${n} passed`)
