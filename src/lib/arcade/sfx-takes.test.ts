// M494 s2: arcade SFX takes through the yay/nay gate. Run: npx tsx src/lib/arcade/sfx-takes.test.ts
import assert from 'node:assert/strict'
import registry from '@/app/shimmer/open/shared/sounds.json'
import { arcadeTake, gameTakes, slimRows, rowIdOf, type ArcadeRow } from './sfx-takes'

let n = 0
const t = (name: string, f: () => void) => { f(); n++; console.log(`ok ${name}`) }
const A = '/sfx/el/arcade-updraft-flap-el-1.mp3', B = '/sfx/el/arcade-updraft-flap-el-2.mp3'
const row = (o: Partial<ArcadeRow> = {}): ArcadeRow =>
  ({ id: 'arcade-updraft-flap', area: 'arcade-updraft', status: 'proposed', source: 'elevenlabs', files: [A, B], ...o })

t('proposed and nay rows resolve to null (the cabinet keeps its synth)', () => {
  assert.equal(arcadeTake(row()), null)
  assert.equal(arcadeTake(row({ status: 'nay' })), null)
  assert.equal(arcadeTake(row({ status: 'needed' })), null)
  assert.equal(arcadeTake(undefined), null)
})
t('a yay row resolves to its take: the picked one, not take 1 by default', () => {
  assert.deepEqual(arcadeTake(row({ status: 'yay', picks: [B] })), [B])
  assert.deepEqual(arcadeTake(row({ status: 'yay' })), [A, B])                 // no pick: its own takes, random per play
  assert.deepEqual(arcadeTake(row({ status: 'yay', nays: [A] })), [B])         // a nay'd take never plays
  assert.equal(arcadeTake(row({ status: 'yay', nays: [A, B] })), null)         // every take nay'd: the synth
})
t('a proposed row with a pick still stays silent (status gates IF, picks gate WHICH)', () => {
  assert.equal(arcadeTake(row({ picks: [B] })), null)
})
t('a check override (?take=) tries a take; only the row\'s own files', () => {
  assert.deepEqual(arcadeTake(row(), [B]), [B])
  assert.equal(arcadeTake(row(), ['/sfx/el/evil.mp3']), null)
})
t('gameTakes: one cabinet\'s events, keyed by event, override from the query', () => {
  const rows = [row({ status: 'yay', picks: [B] }), row({ id: 'arcade-updraft-pass', files: ['/p1.mp3'] }), { ...row({ status: 'yay' }), id: 'arcade-seedfall-flap', area: 'arcade-seedfall' }]
  assert.deepEqual([...gameTakes(rows, 'updraft')], [['flap', { files: [B], vol: 1 }]])
  const m = gameTakes(rows, 'updraft', `?take=${rowIdOf('updraft', 'pass')}:/p1.mp3`)
  assert.deepEqual(m.get('pass'), { files: ['/p1.mp3'], vol: 1 })
  assert.equal(gameTakes(rows, 'seedfall').get('flap')?.files.length, 2)
})
t('the committed registry: the 5 wired cabinets resolve to ZERO takes until Alex votes yay', () => {
  const slim = slimRows(registry as never)
  assert.ok(slim.length >= 106 && slim.every(r => r.area!.startsWith('arcade-')))
  assert.ok(slim.every(r => !('note' in r) && !('desc' in r)))
  for (const g of ['lucernyx', 'manana', 'seedfall', 'updraft', 'voranyx']) {
    const yay = slim.filter(r => r.area === `arcade-${g}` && r.status === 'yay').length
    assert.equal(gameTakes(slim, g).size, yay, g)
  }
})
console.log(`${n} passed`)
