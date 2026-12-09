// ── THE MAGI DAILY PACKET + 7-DAY STREAK (BETA M503 s8). Server side of lib keep.ts (the ladder, Alex 12-09).
// ONE table, one row per claim: magi_daily (user_id, day) PRIMARY KEY, so an account claims ONCE per store day; a double tap or a
// second tab hits the row (or the PK) and is refused, nothing granted twice. Where the ladder stands = dailyState(newest row).
// A claim is ONE transaction: the row + the grant through the paths the store already uses (a packet = magi-collection
// grantPacketInTx, the same roll + grant + log as a bought packet, price 0; Marks = purse creditInTx). Any throw rolls all back.
// The client names only the store day it is looking at: a stale screen (yesterday's day) is refused, never granted today's.
// Run: npx tsx src/lib/accounts/magi-daily.test.ts
import { accountsDb } from './db'
import { purseReady, creditInTx, balanceInTx, getPurse } from './purse'
import { collectionReady, getCollection, grantPacketInTx, serverRng, type CollectionView } from './magi-collection'
import { dayKey } from '../../app/magii/lib/store'
import { dailyState, rewardFor, type LastClaim, type Reward } from '../../app/magii/lib/keep'
import type { Pulled } from '../../app/magii/lib/packets'
import type { Rng } from '../../app/magii/lib/rng'

export type Result<T> = { ok: true; value: T } | { ok: false; error: string; code?: 'claimed' | 'stale' }

let _ready: unknown = null
function db() {
  purseReady(); collectionReady()
  const d = accountsDb()
  if (_ready === d) return d
  d.exec(`
    CREATE TABLE IF NOT EXISTS magi_daily (
      user_id TEXT NOT NULL,
      day TEXT NOT NULL,
      ladder INTEGER NOT NULL,
      reward TEXT NOT NULL,
      at INTEGER NOT NULL,
      PRIMARY KEY (user_id, day)
    );`)
  _ready = d
  return d
}

export interface DailyView { day: string; ladder: number; claimed: boolean }

function last(d: ReturnType<typeof db>, user_id: string): LastClaim | null {
  const r = d.prepare('SELECT day, ladder FROM magi_daily WHERE user_id = ? ORDER BY day DESC LIMIT 1').get(user_id) as { day: string; ladder: number } | undefined
  return r ? { day: r.day, ladder: Number(r.ladder) } : null
}

export function getDaily(user_id: string, now: number = Date.now()): DailyView {
  const day = dayKey(now)
  return { day, ...dailyState(last(db(), user_id), day) }
}

export interface Claimed { reward: Reward; cards: Pulled[]; marks: number; collection: CollectionView; daily: DailyView }

export function claimDaily(user_id: string, day: unknown, now: number = Date.now(), rng: Rng = serverRng): Result<Claimed> {
  const today = dayKey(now)
  if (day !== today) return { ok: false, error: 'A new day has started. Look again.', code: 'stale' }
  const d = db()
  d.exec('BEGIN IMMEDIATE')
  let reward: Reward, cards: Pulled[] = [], marks: number
  try {
    const st = dailyState(last(d, user_id), today)
    if (st.claimed || d.prepare('SELECT 1 FROM magi_daily WHERE user_id = ? AND day = ?').get(user_id, today)) { d.exec('ROLLBACK'); return { ok: false, error: 'Already claimed today.', code: 'claimed' } }
    reward = rewardFor(st.ladder)
    d.prepare('INSERT INTO magi_daily (user_id, day, ladder, reward, at) VALUES (?, ?, ?, ?, ?)').run(user_id, today, st.ladder, JSON.stringify(reward), now)
    if (reward.kind === 'packet') for (let i = 0; i < reward.n; i++) cards = cards.concat(grantPacketInTx(d, user_id, rng, 0))
    else creditInTx(d, user_id, reward.n)
    marks = balanceInTx(d, user_id)
    d.exec('COMMIT')
  } catch (e) { d.exec('ROLLBACK'); throw e }
  return { ok: true, value: { reward, cards, marks, collection: getCollection(user_id), daily: getDaily(user_id, now) } }
}

/** the purse balance (for a refusal body) */
export const marksOf = (user_id: string) => getPurse(user_id).marks
