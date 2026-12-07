// M482: the side-panel fill preview's data helpers.
// Run: npx tsx src/lib/arcade/panel-best.test.mts
import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'
import { PANEL_BEST, previewTop3, loadPanelBest } from './panel-best'
import { GAMES } from '../games'

let n = 0
const t = async (name: string, f: () => void | Promise<void>) => { await f(); n++; console.log(`ok ${name}`) }

await t('previewTop3 hides jin-check runs (any case) and keeps the next three in order', () => {
  const top = [
    { name: 'jin-check-a', score: 900 }, { name: 'ana', score: 800 }, { name: 'JIN-CHECK', score: 700 },
    { name: 'bo', score: 600 }, { name: 'a jin-check', score: 500 }, { name: 'cy', score: 400 },
  ]
  assert.deepEqual(previewTop3(top).map((e) => e.name), ['ana', 'bo', 'a jin-check'])
  assert.deepEqual(previewTop3([]), [])
})

await t('every registry id is a real game, and board flags match the pages that render <DailyLeaderboard>', () => {
  for (const [id, s] of Object.entries(PANEL_BEST)) {
    assert.ok(GAMES.find((g) => g.id === id), `${id} in games.ts`)
    const page = `src/app/${id}/page.tsx`
    assert.ok(existsSync(page), page)
    const src = readFileSync(page, 'utf8')
    assert.equal(!!s.board, src.includes('<DailyLeaderboard'), `${id} board flag vs page`)
    if (s.daily) assert.ok(src.includes(`loadDailyBest('${id}')`), `${id} daily best is read by the page as loadDailyBest('${id}')`)
  }
})

await t('loadPanelBest: endless then daily, labelled as the cards label them; [] for an unknown id', async () => {
  const mem = new Map<string, string>()
  ;(globalThis as { localStorage?: unknown }).localStorage = {
    getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, String(v)),
    removeItem: (k: string) => void mem.delete(k),
  }
  const { dailyKey } = await import('./daily')
  const { saveBest } = await import('../../app/squall/lib/squall')
  saveBest(1234)
  mem.set(`daily.squall.${dailyKey()}`, '56')
  assert.deepEqual(await loadPanelBest('squall', 340), [{ label: 'endless', value: 1234, unit: undefined }, { label: 'daily #340', value: 56 }])
  assert.deepEqual(await loadPanelBest('nope', 340), [])
  const g = await loadPanelBest('gravitar', 340)
  assert.equal(g.length, 2); assert.equal(g[0].label, 'endless'); assert.equal(g[1].label, 'daily #340') // M465 s4: Gravitar has a Daily
})

console.log(`${n} passed`)
