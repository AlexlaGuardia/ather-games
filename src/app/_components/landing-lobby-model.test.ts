// M411 s1 landing lobby model. Run: npx tsx src/app/_components/landing-lobby-model.test.ts
import { showLobby, lobbyKeepers, CHORD_SLOTS_PER_SIDE } from './landing-lobby-model'
import type { Roster } from '@/lib/keeper-roster'

let pass = 0
const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }

// gate: signed-in AND owner, nothing else
ok(showLobby('u_a', true) === true, 'signed-in owner sees the lobby')
ok(showLobby(null, true) === false, 'signed-out owner cookie alone does not')
ok(showLobby('u_a', false) === false, 'signed-in non-owner does not')
ok(showLobby(null, false) === false, 'signed-out visitor does not')
ok(showLobby('', true) === false, 'empty owner id does not')

const roster: Roster = { v: 1, keepers: [{ id: 'k1', created_at: 1 }, { id: 'k2', created_at: 2 }, { id: 'k3', created_at: 3 }], active: 'k2' }
const names: Record<string, string> = { k1: 'Bram' }
const runes: Record<string, string> = { k1: 'Manalic', k2: 'Tidal' }
const cards = lobbyKeepers(roster, id => names[id] ?? null, id => runes[id] ?? null)
ok(cards.length === 3, 'one card per keeper')
ok(cards[0].id === 'k2' && cards[0].active, 'the active keeper comes first (the default card)')
ok(cards.filter(c => c.active).length === 1, 'exactly one active')
ok(cards.find(c => c.id === 'k1')!.label === 'Bram', 'given name wins')
ok(cards.find(c => c.id === 'k2')!.label === 'Tidal', 'rune name when unnamed')
ok(cards.find(c => c.id === 'k3')!.label === 'not yet born' && cards.find(c => c.id === 'k3')!.rune === null, 'unborn fallback')
ok(cards.slice(1).map(c => c.id).join() === 'k1,k3', 'the rest keep roster order')
ok(CHORD_SLOTS_PER_SIDE >= 1, 'at least one chord slot each side')

if (fails.length) { console.error(`FAIL ${fails.length}:\n  ${fails.join('\n  ')}`); process.exit(1) }
console.log(`landing-lobby-model: ${pass}/0`)
