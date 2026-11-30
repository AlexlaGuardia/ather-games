// M305: the phone card says the SIGNED canon Main lines word for word.
// Run: npx tsx src/app/desktop-only/copy.test.ts
import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'
import { PHONE_CARD_COPY } from './copy'

const CANON = '/root/athernyx/CANON/game/shimmer-lines-phone-card-m305.md'
if (!existsSync(CANON)) { console.log('skip: canon file not on this box'); process.exit(0) }
const raw = readFileSync(CANON, 'utf8')
assert.match(raw.split('\n')[0], /SIGNED by Alex/, 'canon file is signed')
const mains = [...raw.matchAll(/^- \*\*Main:\*\* (.+)$/gm)].map((m) => m[1].trim())
assert.deepEqual(mains, [PHONE_CARD_COPY.headline, PHONE_CARD_COPY.line1, PHONE_CARD_COPY.line2, PHONE_CARD_COPY.button])
console.log('ok phone card copy = canon Mains (4)')
