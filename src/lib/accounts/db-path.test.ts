// M488 oracle: ACCOUNTS_DB_PATH redirects the accounts store, so a dev server can never write the live
// data/accounts.db. run: npx tsx src/lib/accounts/db-path.test.ts
//
// DB_PATH is read once at module load, so the env is set BEFORE a dynamic import. The target sits in a
// directory that does not exist yet: the store must create it (devshared points at data/, but a fresh
// box or a custom path must not crash the first sign-in).

import { existsSync, mkdtempSync, rmSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'

const scratch = mkdtempSync(join(tmpdir(), 'm488-'))
const target = join(scratch, 'nested', 'dir', 'accounts-dev.db')
const prod = join(process.cwd(), 'data', 'accounts.db')
const prodBefore = existsSync(prod) ? statSync(prod).mtimeMs : null

process.env.ACCOUNTS_DB_PATH = target

let failures = 0
function check(label: string, ok: boolean, detail = '') {
  if (ok) { console.log(`  ok  ${label}`); return }
  failures++
  console.log(`  FAIL ${label} ${detail}`)
}

async function main() {
  const db = await import('./db')
  const acct = db.upsertGoogleAccount('m488-test-sub', null, null)
  check('account written through the store', !!acct?.user_id)
  check('db file created at ACCOUNTS_DB_PATH (parent dirs made)', existsSync(target), target)
  check('the store reads back from that same file', db.getAccount(acct.user_id)?.google_sub === 'm488-test-sub')
  const prodAfter = existsSync(prod) ? statSync(prod).mtimeMs : null
  check('live data/accounts.db not touched', prodAfter === prodBefore, `${prodBefore} -> ${prodAfter}`)
  rmSync(scratch, { recursive: true, force: true })
  if (failures) { console.log(`${failures} failure(s)`); process.exit(1) }
  console.log('db-path: all ok')
}

main().catch(e => { console.error(e); rmSync(scratch, { recursive: true, force: true }); process.exit(1) })
