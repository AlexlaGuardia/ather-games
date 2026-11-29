// A signed-in test keeper (dummy_*) loads her ACCOUNT (cloud) save over whatever the check seeded into localStorage, so a save left
// by an earlier run (stale fav.day, empty pots, old party) comes back and the check goes red for no game reason (11-29: m238 5c7617b1,
// m233-clash 9620250c). Call at START and END of any check that signs in a dummy keeper AND seeds localStorage:
//   import { wipeKeeperSaves } from './lib/keeper-save.mts'   ...   wipeKeeperSaves(accountsDb(), KA.id, KB.id)
// db = the accountsDb() handle the check already loaded (passed in so this file never loads the db before the check's env is set).
// Test keepers only: never a real user id.
export function wipeKeeperSaves(db: { prepare(sql: string): { run(...a: unknown[]): unknown } }, ...userIds: string[]): void {
  const ids = userIds.filter(Boolean); if (!ids.length) return
  db.prepare(`DELETE FROM saves WHERE user_id IN (${ids.map(() => '?').join(',')})`).run(...ids)
}
