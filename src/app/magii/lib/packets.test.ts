// Magi packets roll + odds (BETA M389 s1) — run: npx tsx src/app/magii/lib/packets.test.ts
import { PACKET, POOL, rollPacket, finishFor, oddsLine, poolCard, ODDS_TEMPLATE } from './packets'
import { readFileSync } from 'node:fs'
import { COLLECTIONS } from './data'
import { makeRng } from './rng'

let failures = 0, passes = 0
const ok = (c: boolean, label: string) => { if (c) passes++; else { failures++; console.log(`  FAIL  ${label}`) } }

// the pool: every distinct card across the collections, once
const all = new Set<string>()
for (const e of COLLECTIONS) for (const s of e.collection.runes) for (const sp of s.spirits) all.add(`${s.element}-${s.rune}-${sp}`.toLowerCase())
ok(POOL.length === all.size && new Set(POOL.map(c => c.id)).size === POOL.length, `ONE pool: ${POOL.length} distinct cards, no duplicates`)
ok(POOL.length > 24 * 2, 'the pool spans more than one collection')
ok(!!poolCard('storm-lightning-fox') && !poolCard('storm-lightning-dragon'), 'poolCard knows pool cards only')

// finish thresholds
ok(finishFor(0) === 'shimmer' && finishFor(PACKET.odds.shimmer - 1e-9) === 'shimmer', 'below shimmer odds = shimmer')
ok(finishFor(PACKET.odds.shimmer) === 'gleam' && finishFor(PACKET.odds.shimmer + PACKET.odds.gleam - 1e-9) === 'gleam', 'next band = gleam')
ok(finishFor(PACKET.odds.shimmer + PACKET.odds.gleam) === 'plain' && finishFor(0.999999) === 'plain', 'the rest = plain')

// a packet holds PACKET.cards pool cards
const p = rollPacket(makeRng('m389-a'))
ok(p.length === PACKET.cards && p.every(c => !!poolCard(c.id)), `a packet = ${PACKET.cards} pool cards`)
ok(JSON.stringify(rollPacket(makeRng('m389-a'))) === JSON.stringify(p), 'same rng seed = same packet (the roll is a function of the rng only)')

// measured odds over many packets match the config (both sides: not too few, not too many)
const rng = makeRng('m389-odds')
const N = 40_000
const count = { plain: 0, gleam: 0, shimmer: 0 }
const hits = new Map<string, number>()
for (let i = 0; i < N; i++) for (const c of rollPacket(rng)) { count[c.finish]++; hits.set(c.id, (hits.get(c.id) ?? 0) + 1) }
const cards = N * PACKET.cards
const near = (got: number, want: number, tol: number) => Math.abs(got / cards - want) < tol
ok(near(count.shimmer, PACKET.odds.shimmer, 0.001) && near(count.shimmer, 0.005, 0.001), `shimmer rate ${(count.shimmer / cards).toFixed(4)} ~ ${PACKET.odds.shimmer}`)
ok(near(count.gleam, PACKET.odds.gleam, 0.002) && near(count.gleam, 0.03, 0.002), `gleam rate ${(count.gleam / cards).toFixed(4)} ~ ${PACKET.odds.gleam}`)
ok(near(count.plain, 1 - PACKET.odds.gleam - PACKET.odds.shimmer, 0.002) && near(count.plain, 0.965, 0.002), `plain rate ${(count.plain / cards).toFixed(4)}`)
const each = cards / POOL.length
ok(hits.size === POOL.length && [...hits.values()].every(h => h > each * 0.85 && h < each * 1.15), 'every pool card equally likely (±15%)')

// SIGNED canon: the template is the packet.odds ALT cell, word for word (Alex 12-03, athernyx b87dc70)
{
  const canon = readFileSync('/root/athernyx/CANON/game/shimmer-lines-batch-2026-12-03f.md', 'utf8')
  const row = canon.split('\n').find(l => l.startsWith('| `packet.odds`'))!
  const alt = row.split('|').map(c => c.trim()).filter(Boolean).pop()
  ok(alt === ODDS_TEMPLATE, `odds template = the signed ALT word for word: ${alt}`)
  ok(/SIGNED by Alex/.test(canon.split('\n')[0]) && /packet\.odds takes the ALT/.test(canon.split('\n')[0]), 'the canon file is signed with the ALT for packet.odds')
}
// the odds line names the real numbers
const line = oddsLine()
// Alex 12-09: halved (was gleam 6% / shimmer 1%)
ok(line.includes('a shimmer card 0.5%.') && line.includes('a gleam card 3%,') && line.includes('plain 96.5%,')
  && PACKET.odds.gleam === 0.03 && PACKET.odds.shimmer === 0.005 && line.includes(`${POOL.length}`), `odds line: ${line}`)

console.log(failures ? `\n${failures} FAILED, ${passes} passed` : `\nALL PASS (${passes})`)
process.exit(failures ? 1 : 0)
