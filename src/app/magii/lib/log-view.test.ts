// M414: the bottom-left log keeps the last 3 moves, newest brightest. run: npx tsx src/app/magii/lib/log-view.test.ts
import { lastMoves } from './log-view'
let fail = 0
const check = (m: string, c: boolean, d = '') => { if (!c) { fail++; console.log(`FAIL ${m} ${d}`) } else console.log(`ok ${m}`) }
const log = ['a', 'b', 'c', 'd', 'e']
const r = lastMoves(log)
check('exactly 3', r.length === 3, JSON.stringify(r))
check('the last three, oldest first', r.map(x => x.msg).join('') === 'cde')
check('newest > middle > oldest', r[2].opacity > r[1].opacity && r[1].opacity > r[0].opacity, JSON.stringify(r))
check('newest is full', r[2].opacity === 1)
const one = lastMoves(['x'])
check('a short log: its one line is the newest', one.length === 1 && one[0].opacity === 1)
check('empty', lastMoves([]).length === 0)
console.log(fail ? `FAIL ${fail}` : 'PASS')
process.exit(fail ? 1 : 0)
