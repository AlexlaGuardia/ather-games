// M494 s2: arcade SFX takes through the yay/nay gate. Run: npx tsx src/lib/arcade/sfx-takes.test.ts
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import registry from '@/app/shimmer/open/shared/sounds.json'
import { arcadeTake, gameTakes, slimRows, rowIdOf, lateTake, isNewBest, ringNear, LATE_TAKE_MS, LoopGate, HALL, ATTRACT_AREA, type ArcadeRow } from './sfx-takes'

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
t('s2b lateTake: a take still decoding plays when it lands soon, drops when late, synth only when the decode failed', () => {
  assert.equal(lateTake(true, 0), 'take')
  assert.equal(lateTake(true, LATE_TAKE_MS), 'take')
  assert.equal(lateTake(true, LATE_TAKE_MS + 1), 'drop')
  assert.equal(lateTake(false, 5), 'synth')
  assert.equal(lateTake(false, 5000), 'synth')
})
t('s2b isNewBest: beats the best held before the run, and a zero never counts', () => {
  assert.equal(isNewBest(5, 0), true)
  assert.equal(isNewBest(5, 5), false)
  assert.equal(isNewBest(4, 5), false)
  assert.equal(isNewBest(0, 0), false)
})
t('s2b ringNear: fires once entering the edge band, re-arms only well inside', () => {
  const R = 1000
  assert.deepEqual(ringNear(500, R, false), [false, false])
  assert.deepEqual(ringNear(R - 200, R, false), [true, true])     // entered the band (warn 260)
  assert.deepEqual(ringNear(R - 200, R, true), [false, true])     // still there: no chatter
  assert.deepEqual(ringNear(R - 300, R, true), [false, true])     // just out of the band: not yet re-armed
  assert.deepEqual(ringNear(R - 400, R, true), [false, false])    // well inside: re-armed
  assert.deepEqual(ringNear(R - 200, R, false), [true, true])     // and fires again
})
t('s4 attract: a cabinet gets its arcade-<g>-attract loop ONLY when it opts in, never another cabinet\'s', () => {
  const at = (g: string, o: Partial<ArcadeRow> = {}) => row({ id: `arcade-${g}-attract`, area: ATTRACT_AREA, files: [`/a-${g}.mp3`], ...o })
  const rows = [at('squall', { status: 'yay' }), at('gravitar', { status: 'yay' }), at('rekindle')]
  assert.equal(gameTakes(rows, 'squall').size, 0)                                  // not opted in: the s2/s3 cabinets are unchanged
  assert.deepEqual([...gameTakes(rows, 'squall', '', { attract: true })], [['attract', { files: ['/a-squall.mp3'], vol: 1 }]])
  assert.equal(gameTakes(rows, 'rekindle', '', { attract: true }).size, 0)        // proposed: no loop
  assert.deepEqual(gameTakes(rows, 'rekindle', '?take=arcade-rekindle-attract:/a-rekindle.mp3', { attract: true }).get('attract')?.files, ['/a-rekindle.mp3'])
  // an attract-named row filed under the cabinet's own area is not the loop's row; another area never leaks in
  assert.equal(gameTakes([row({ id: 'arcade-squall-attract', area: 'arcade-hall', status: 'yay' })], 'squall', '', { attract: true }).size, 0)
})
t('s4 hall: gameTakes(rows, HALL) = the arcade-hall-* rows keyed hover/select/back/board/room, yay or ?take= only', () => {
  const h = (e: string, o: Partial<ArcadeRow> = {}) => row({ id: `arcade-hall-${e}`, area: 'arcade-hall', files: [`/h-${e}.mp3`], ...o })
  const rows = [h('hover', { status: 'yay' }), h('room'), h('select', { status: 'nay' })]
  assert.deepEqual([...gameTakes(rows, HALL).keys()], ['hover'])
  assert.deepEqual([...gameTakes(rows, HALL, '?take=arcade-hall-room:/h-room.mp3').keys()], ['hover', 'room'])
})
t('s4 LoopGate: the attract loop may play on the title, a start stops it and blocks a late restart until the title re-arms', () => {
  const g = new LoopGate()
  assert.equal(g.may('attract'), true)
  assert.equal(g.onEvent('select'), false)
  assert.equal(g.may('attract'), true)       // a mode pick on the title is not a run
  assert.equal(g.onEvent('start'), true)     // the run began: stop it now
  assert.equal(g.may('attract'), false)      // a gesture's deferred start landing after the START click is refused
  assert.equal(g.may('room'), true)          // the hall's room loop is never gated
  g.arm()
  assert.equal(g.may('attract'), true)       // back on the title
})
// s4 + s4b + s4c (dewdrop): the cabinets whose title screen arms the attract loop + s4d (manana: the Home front door)
const ATTRACT_WIRED = ['atherdash', 'gravitar', 'driftling', 'squall', 'rekindle', 'lucernyx', 'seedfall', 'updraft', 'voranyx', 'dewdrop', 'manana']
t('s4 the committed registry: hall + the attract cabinets resolve to ZERO loops/takes until Alex votes yay', () => {
  const slim = slimRows(registry as never)
  assert.equal(slim.filter(r => r.area === 'arcade-hall').length, 5)
  assert.equal(gameTakes(slim, HALL).size, slim.filter(r => r.area === 'arcade-hall' && r.status === 'yay').length)
  for (const g of ATTRACT_WIRED) {
    const a = slim.find(r => r.id === `arcade-${g}-attract`)
    assert.ok(a && a.area === ATTRACT_AREA && (a.files ?? []).length >= 2, g)
    assert.equal(gameTakes(slim, g, '', { attract: true }).has('attract'), a.status === 'yay', g)
  }
})
t('s4b every wired cabinet opts in to its attract row AND arms the loop on its title screen (one without the other = a silent row)', () => {
  for (const g of ATTRACT_WIRED) {
    const cfg = readFileSync(`src/app/${g}/lib/sfx.ts`, 'utf8'), page = readFileSync(`src/app/${g}/page.tsx`, 'utf8')
    assert.match(cfg, /^\s*attract: true,/m, `${g} sfx config opts in`)
    assert.match(page, /useEffect\(\(\) => \([^)]*\? sfx\.armLoop\('attract'\) : undefined\), \[/, `${g} page arms attract under a title condition`)
  }
})
console.log(`${n} passed`)
