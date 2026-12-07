// M446 s11: read a Wilds NODE-STATE record (forestry / prospecting / gather / loot / the node ledger) under the key the page
// actually keeps it in. Since M396 s2b the v2 Wilds (the live default) keep their own copy `<base>.ather2` (wilds-base.ts
// wildsStateKey); a check that reads the bare v1 base reads undefined, and an `a === b` or `!x` assert between such reads PASSES
// VACUOUSLY (m136-gather 'spent till the reset', s10). readWildsState returns null when the key is ABSENT: callers must fail
// loud on null (wildsStatePresent) before comparing anything.
import { wildsStateKey, WILDS_STATE_KEYS } from '../../src/app/shimmer/open/ather/wilds-base'

/** the storage key for a Wilds node-state base on the live page (no query string = v2) */
export const WK = (base: string): string => wildsStateKey(base, '')
export { WILDS_STATE_KEYS }

/** the parsed record, or null when the page holds no such key */
export const readWildsState = (p: any, base: string): Promise<any> =>
  p.evaluate((k: string) => { const s = localStorage.getItem(k); return s === null ? null : JSON.parse(s) }, WK(base))

/** a loud line for a check's ok(): the record exists, so a compare against it means something */
export const presentMsg = (base: string, rec: unknown): string => `${WK(base)} is ${rec === null || rec === undefined ? 'ABSENT (wrong key? the compare below would be vacuous)' : 'present'}`
