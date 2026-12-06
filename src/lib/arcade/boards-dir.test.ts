// M484: dev boards isolated from prod's. Run: npx tsx src/lib/arcade/boards-dir.test.ts
import assert from 'node:assert/strict'
import { boardsDir } from './boards-dir'

let n = 0
const t = (name: string, f: () => void) => { f(); n++; console.log(`ok ${name}`) }

t('unset env = prod path, unchanged', () => {
  assert.equal(boardsDir({}, '/srv/app'), '/srv/app/data/leaderboards')
  assert.equal(boardsDir({ ARCADE_BOARDS_DIR: '' }, '/srv/app'), '/srv/app/data/leaderboards')
  assert.equal(boardsDir({ ARCADE_BOARDS_DIR: '   ' }, '/srv/app'), '/srv/app/data/leaderboards')
})

t('env set = that dir (absolute or cwd-relative), never the prod one', () => {
  assert.equal(boardsDir({ ARCADE_BOARDS_DIR: '/tmp/dev-boards' }, '/srv/app'), '/tmp/dev-boards')
  assert.equal(boardsDir({ ARCADE_BOARDS_DIR: 'data/leaderboards-dev' }, '/srv/app'), '/srv/app/data/leaderboards-dev')
  assert.notEqual(boardsDir({ ARCADE_BOARDS_DIR: 'data/leaderboards-dev' }, '/srv/app'), boardsDir({}, '/srv/app'))
})

console.log(`${n} passed`)
