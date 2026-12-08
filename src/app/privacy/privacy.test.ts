// Run: npx tsx src/app/privacy/privacy.test.ts
// ★ The privacy page says it is "TRUE of the code as it actually is". It drifted once: it said signing
// in uploads nothing while /api/saves had been keeping the Shimmer save for two months. So every table
// in the accounts schema must be named here with the phrase the page uses for it, and a NEW table with
// no entry is red until somebody writes it onto the page (and here).
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

let pass = 0
const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }
const root = process.cwd()
const page = readFileSync(join(root, 'src/app/privacy/page.tsx'), 'utf8').replace(/\s+/g, ' ')
const schema = readFileSync(join(root, 'src/lib/accounts/db.ts'), 'utf8')

/** table → a phrase the page must carry for it. */
const NAMED: Record<string, string> = {
  accounts: 'your Google account id',
  friends: 'the friends you add',
  saves: 'a copy of your Shimmer save is kept on our server',
  clusters: 'which cluster you are in',
  cluster_members: 'which corner is yours',
  cluster_offers: 'the invitations and yeses that are waiting',
  cluster_consents: 'the invitations and yeses that are waiting',
  cluster_plots: 'a picture of the blocks you have built in your garden',
  cluster_gardens: 'your open-world garden as your cluster-mates see it',
  cluster_seen: 'when you were last in the world',
  // lark 12-07b (SIGNED all MAIN, athernyx aa2652f): the batch's own per-table phrases
  cluster_ledgers: "shared Wilds ledger",
  brewings: 'a brewing at the Chordstone',
  brewing_seats: 'a seat on someone',
  exchange_orders: 'each order you have open',
  exchange_fills: 'a record of every trade that filled',
  exchange_claims: 'waits in your claim box',
  exchange_config: 'settings for its clerks',
  fair_smash: 'your best hit',
  fair_smash_tries: 'your tries each day',
  fair_dash: 'your best time',
  fair_dash_tries: 'your tries each day',
  fair_clash: 'each tent you have won',
}
const tables = [...schema.matchAll(/CREATE TABLE IF NOT EXISTS (\w+)/g)].map(m => m[1])
ok(tables.length >= 8, `found the schema's tables (${tables.length})`)
for (const t of tables) {
  ok(t in NAMED, `★ table \`${t}\` is on the page's list — a new server store must be written onto /privacy`)
  if (NAMED[t]) ok(page.includes(NAMED[t]), `the page names \`${t}\`: "${NAMED[t]}"`)
}
ok(!/Signing in does not upload it/.test(page), '★ the old false line is gone')
ok(/a copy of your keepers and your garden is kept on our\s+server/.test(page), "★ the open world's cloud save (saves row game 'open', M12) is named")
ok(/picture of your garden, all from our server/.test(page), 'deletion lists the cluster picture')

// M393: the Magi section is lark batch 12-07a §5 (SIGNED 2026-12-07, MAIN recommended split), word for word.
{
  let md: string | null = null
  try { md = readFileSync('/root/athernyx/CANON/game/shimmer-lines-batch-2026-12-07a.md', 'utf8') } catch { /* canon repo absent: skip */ }
  if (md) {
    ok(/^\*\*SIGNED/.test(md), 'canon batch 12-07a is SIGNED')
    const sec = md.split('**Body, MAIN (recommended, no semicolons):**')[1]?.split('**ALT')[0] ?? ''
    const paras = sec.split('\n').filter(l => l.startsWith('> ') && l.length > 3).map(l => l.slice(2).trim())
    ok(paras.length === 4, `found the 4 signed Magi paragraphs (${paras.length})`)
    for (const p of paras) ok(page.includes(p), `★ /privacy carries the signed Magi line: "${p.slice(0, 50)}..."`)
  }
  ok(page.includes('<Section title="Magi">'), 'the Magi section title is the signed MAIN title')
  // The last signed line is only true while deleteAccount erases every magi_*/purse* table (G4, M496).
  const lazy = schema.match(/LAZY_PLAYER_TABLES = \[([\s\S]*?)\]/)?.[1] ?? ''
  for (const t of ['magi_cards', 'magi_decks', 'magi_deck_current', 'magi_deck_list', 'magi_packets', 'magi_store_buys', 'magi_sleeves', 'magi_profile',
    'purses', 'purse_tables', 'purse_moves', 'purse_migrations', 'purse_anomalies'])
    ok(lazy.includes(`'${t}'`), `★ deleteAccount erases \`${t}\` (the page promises it)`)
}

// M393: lark batch 12-07b (SIGNED 2026-12-07, all MAIN): every MAIN quote (§1-4) and the §5 deletion clause, word for word.
{
  let md: string | null = null
  try { md = readFileSync('/root/athernyx/CANON/game/shimmer-lines-batch-2026-12-07b.md', 'utf8') } catch { /* canon repo absent: skip */ }
  if (md) {
    ok(/^\*\*SIGNED/.test(md), 'canon batch 12-07b is SIGNED')
    const text = page.replace(/&apos;/g, "'").replace(/&quot;/g, '"')
    const quotes: string[] = []
    for (const sec of md.split(/\*\*(?:Bullet|Added sentence|Body), MAIN[^*]*\*\*/).slice(1))
      for (const l of sec.split(/\*\*ALT/)[0].split('\n')) if (l.startsWith('> ') && l.length > 3) quotes.push(l.slice(2).trim())
    ok(quotes.length === 8, `found the 8 signed MAIN quotes (${quotes.length})`)
    for (const q of quotes) ok(text.includes(q), `★ /privacy carries the signed 12-07b line: "${q.slice(0, 50)}..."`)
    const clause = md.match(/Suggested added clause, MAIN: \*"([^"]+)"\*/)?.[1] ?? ''
    ok(clause.length > 20 && text.includes(clause), `★ the deletion list carries the signed clause: "${clause.slice(0, 50)}..."`)
    for (const t of ['Brewings', 'The Grand Exchange', 'The Thistledown Fair']) ok(page.includes(`<Section title="${t}">`), `section title "${t}" (MAIN)`)
  }
}

if (fails.length) { for (const f of fails) console.log('  FAIL ', f); console.log(`privacy: ${pass} passed, ${fails.length} FAILED`); process.exit(1) }
console.log(`privacy: ${pass}/0`)
