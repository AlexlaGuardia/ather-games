// M495 s3: the one arcade number format. Run: npx tsx src/lib/arcade/format.test.ts
import assert from 'node:assert/strict'
import { fmtScore } from './format'
import { BEST_EVENT, announceBest, onBest } from './best-event'

let n = 0
const t = (name: string, f: () => void) => { f(); n++; console.log(`ok ${name}`) }

t('thousands get a comma, below 1000 untouched', () => {
  assert.equal(fmtScore(0), '0')
  assert.equal(fmtScore(7), '7')
  assert.equal(fmtScore(999), '999')
  assert.equal(fmtScore(1000), '1,000')
  assert.equal(fmtScore(7490), '7,490')
  assert.equal(fmtScore(10465), '10,465')
  assert.equal(fmtScore(123456), '123,456')
  assert.equal(fmtScore(1234567), '1,234,567')
})
t('matches the side panel format (en-US toLocaleString) for every magnitude', () => {
  for (const v of [0, 5, 42, 999, 1000, 1001, 2550, 9999, 10000, 65535, 100000, 999999, 1000000, 31415926]) {
    assert.equal(fmtScore(v), v.toLocaleString('en-US'), String(v))
  }
})
t('negatives, fractions and junk', () => {
  assert.equal(fmtScore(-12000), '-12,000')
  assert.equal(fmtScore(1234.6), '1,235')
  assert.equal(fmtScore(999.5), '1,000')
  assert.equal(fmtScore(NaN), '0')
  assert.equal(fmtScore(Infinity), '0')
})
t('best event: a listener hears announceBest, and stops after unsubscribe', () => {
  const g = globalThis as unknown as { window?: EventTarget }
  const had = g.window
  g.window = new EventTarget()
  try {
    const heard: (string | undefined)[] = []
    const off = onBest((id) => heard.push(id))
    announceBest('squall')
    assert.deepEqual(heard, ['squall'])
    off()
    announceBest('squall')
    assert.deepEqual(heard, ['squall'])
    assert.equal(BEST_EVENT, 'arcade:best')
  } finally { g.window = had }
})
console.log(`${n} passed`)
