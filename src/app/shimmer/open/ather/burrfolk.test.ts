// BETA M112 s1: the Burrfolk's stall; M159: sold for dewls. npx tsx src/app/shimmer/open/ather/burrfolk.test.ts
import { readFileSync } from 'node:fs'
import { CAMP_POSTS, CAMP_STOCK, isCampPost, idleDue, EARSHOT, EARSHOT_OUT, isNewStock, sawStock, parseSeen, stockSig } from './burrfolk'
import { campStalls } from './gleaner'
import { burrfolkOf, buyWare, BURR_KIND, WARES, BURRFOLK_BARKS, BURR_LABEL, BURR_RESERVED, stallSpot, stallStock, isBurr, TRADE_BONUS, SHELF, withShelf, type WareKey } from './burrfolk'
import { folkOf, CANON_POOL } from './settlement-folk'
import { folkSpots } from './folk-spots'
import { folkTalk, ASK, type FolkTalkActs, type FolkTalkState } from './folk-talk'
import { freshTrust } from './settlement-folk'
import { newInv, give, countOf, itemDef, SLOTS, type Inv } from '../shared/inventory'
import { dewls, DEWL } from './dewl'
import type { Settlement } from './network'
let fails = 0, n = 0
const ok = (c: boolean, m: string) => { n++; if (!c) { fails++; console.log(`✗ ${m}`) } }
const bag = (o: Record<string, number>): Inv => Object.entries(o).reduce((i, [id, k]) => give(i, id, k).inv, { ...newInv(0), slots: Array(SLOTS).fill(null) } as Inv)

// ── the SIGNED barks, word for word against the canon file (batch 11-23b › D5) ──
const lines = readFileSync('/root/athernyx/CANON/game/shimmer-lines-batch-2026-11-23b.md', 'utf8')
ok(/✅ SIGNED 2026-11-23/.test(lines), 'the batch is signed')
const b25 = readFileSync('/root/athernyx/CANON/game/shimmer-lines-batch-2026-11-25b.md', 'utf8')
ok(/^\*\*✅ SIGNED 2026-11-25/.test(b25), 'batch 25b is signed')
for (const [k, line] of Object.entries(BURRFOLK_BARKS)) {
  const row = new RegExp(`\\|\\s*\\d\\s*\\|\\s*\`burrfolk:${k}\`[^|]*\\|\\s*(.+?)\\s*\\|`).exec(lines)
  if (k === 'stall') { ok(new RegExp(`\\| \`burrfolk:stall\`[^|]*\\|[^|]*\\| \\*\\*(.+?)\\*\\* \\|`).exec(b25)?.[1] === line, 'stall = signed 25b B'); continue }
  ok(!!row && row[1] === line, `bark ${k} is the signed text (${row?.[1]})`)
}

// ── the wares are canon's trades table (shimmer-folds-settlements.md › Trades) ──
const spec = readFileSync('/root/athernyx/CANON/game/shimmer-folds-settlements.md', 'utf8')
ok(/THE BURRFOLK[^\n]*RULED 2026-11-23/.test(spec), 'canon: the Burrfolk are ruled')
// ★ M112 s4 (Magii #20482 RULED-AFK, athernyx 0e6a593): the table's "Mana Tonic" is the Mana Elixir under the retired class
//   word, and "The Brewer sells the **Mana Elixir**". The table row stays as canon wrote it; the ruling renames what it means.
const gaps = readFileSync('/root/athernyx/CANON/CANON_GAPS.md', 'utf8')
const RENAMED: Record<string, string> = /Mana Tonic = the Mana Elixir.*The Brewer sells the \*\*Mana Elixir\*\*/.test(gaps) ? { 'Mana Tonic': 'Mana Elixir' } : {}
ok(RENAMED['Mana Tonic'] === 'Mana Elixir', 'canon: the ruling makes the Brewer\'s Mana Tonic the Mana Elixir')
// M382 (RULED ca55677): a trade's BONUS wares (TRADE_BONUS) are Jin's, not its canon product; every other row still is.
const BONUS_ONLY = new Set<string>(Object.values(TRADE_BONUS).flat().filter(k => !['carpenter', 'rinner', 'saptapper', 'digger', 'cook', 'wellminder', 'brewer_b', 'apothecary_b', 'cook_c'].includes(k)))
ok(BONUS_ONLY.size === 9, `M382: nine bonus-only rows (${[...BONUS_ONLY].join()})`)
for (const [k, r] of Object.entries(WARES)) {
  if (BONUS_ONLY.has(k)) continue   // m382-rest-stop.test.ts pins these (a real item of that trade's table)
  const row = new RegExp(`\\|\\s*\\*\\*${r.trade}\\*\\*\\s*\\|\\s*([^|]+?)\\s*\\|\\s*([^|]+?)\\s*\\|`).exec(spec)
  const out = row?.[2] && (RENAMED[row[2]] ?? row[2])
  ok(!!row && itemDef(r.product.id).name.split(' · ')[0] === out,   // M112 s3: a graded ware's name carries its grade
     `${k}: ${out} (canon) = ${itemDef(r.product.id).name}`)
}

ok(!Object.values(WARES).some(r => (r.product.id as string) === 'ather_crystal'), 'M281 s2: no stall sells Ather Crystal')

// ── a stall in every settlement; names from the pool, unique among every living speaker, never reserved ──
const net = JSON.parse(readFileSync('public/open/wilds/network-s1.json', 'utf8')) as { season: number; settlements: Settlement[] }
const bs = net.settlements.map(s => burrfolkOf(s, net.season)!)
ok(bs.length >= 2 && bs.every(Boolean), `a Burrfolk in every settlement (${bs.length})`)
ok(bs.every(b => b.stock.length >= 1 && b.stock.every(k => k in WARES)), 'every stall has at least one canon row')
ok(new Set(bs.map(b => b.stock.join())).size >= 2, 'wares vary by settlement')
ok(bs.every((b, i) => b.stock[0] === stallStock(net.settlements[i], folkOf(net.settlements[i], net.season))[0]), 'stock is deterministic')
for (let season = 1; season <= 40; season++) {
  const ss = net.settlements.map(s => ({ ...s, id: s.id.replace(/^s\d+-/, `s${season}-`) }))
  const folkNames = ss.flatMap(s => folkOf(s, season).map(f => f.name)), burrNames = ss.map(s => burrfolkOf(s, season)!.name)
  const personal = burrNames.filter(x => x !== BURR_KIND), all = [...folkNames, ...personal]
  if (season === 1 || new Set(all).size !== all.length || personal.some(x => BURR_RESERVED.has(x) || !CANON_POOL.includes(x)))
    ok(new Set(all).size === all.length && personal.every(x => !BURR_RESERVED.has(x) && CANON_POOL.includes(x)), `season ${season}: Burrfolk names are pooled, unreserved and unique (${burrNames.join(', ')})`)
  if (season === 1) ok(personal.length === burrNames.length, 'season 1: every stall-keeper has a personal name')
}
ok(burrfolkOf({ id: 'moonwell', name: 'Moonwell Glade', x: 0, z: 0 }, 1) === null, 'no generic stall in the Glade (Gleaner is s2)')
// the stall stands clear of the folk and of the well
for (const s of net.settlements) {
  const p = stallSpot(s), spots = folkSpots(s, folkOf(s, net.season).map(f => f.id))
  ok(spots.every(f => Math.hypot(f.x - p.x, f.z - p.z) > 2) && Math.hypot(p.x - s.x, p.z - s.z) < 20, `${s.id}: stall clear of the folk, inside the green`)
}

// ── a sale: dewls only, exact, refused when short or full (nothing changes) ──
const ks = Object.keys(WARES) as WareKey[], prices = ks.map(k => WARES[k].price as number)
ok(Math.min(...prices) === 15 && Math.max(...prices) <= 100, `prices 15 to 100, cheapest 15 (${prices})`)
for (const k of ks) {
  const { price, product: p } = WARES[k]
  const r0 = buyWare(bag({ dewl: price - 1 }), k); ok(!r0.ok && r0.why === 'short', `${k}: one dewl short = refused`)
  const r1 = buyWare(bag({ dewl: price }), k); ok(r1.ok && countOf(r1.inv, 'dewl') === 0 && countOf(r1.inv, p.id) === p.n, `${k}: the exact balance buys it`)
  const start = bag({ dewl: price + 1 }), r2 = buyWare(start, k); ok(r2.ok && countOf(r2.inv, 'dewl') === 1 && countOf(start, 'dewl') === price + 1, `${k}: the change stays, the old bag is untouched`)
  const full = bag({ dewl: price + 1 }); full.slots = full.slots.map((x, i) => x ?? { id: `junk${i}`, n: 1 })
  const rf = buyWare(full, k); ok(price > 99 ? rf.ok : !rf.ok && rf.why === 'full', `${k}: no room = refused (over 99 always empties a slot of dewls)`)
  const tight = bag({ dewl: price }); tight.slots = tight.slots.map((x, i) => x ?? { id: `junk${i}`, n: 1 })
  ok(buyWare(tight, k).ok, `${k}: a full bag whose last dewls pay has the room they leave`)
  const goods = buyWare(bag({ goldwood_log: 20, goldwood_plank: 20, raw_mana_shard: 20, starwillow_branch: 20 }), k)
  ok(!goods.ok && goods.why === 'short', `${k}: goods buy nothing (no item swaps)`)
}
const main = (id: string) => new RegExp(`\\| \`BURR_LABEL.${id}\`[^|]*\\|[^|]*\\| \\*\\*(.+?)\\*\\* \\|`).exec(b25)?.[1]
const fill = (t: string | undefined, k: WareKey) => t?.replace('{ITEM}', itemDef(WARES[k].product.id).name).replace('{N}', String(WARES[k].price))
for (const k of ks) { ok(BURR_LABEL.swap(k) === fill(main('swap'), k), `${k}: ${BURR_LABEL.swap(k)} = signed`); ok(BURR_LABEL.short(k) === fill(main('short'), k), `${k}: ${BURR_LABEL.short(k)} = signed`) }
ok(dewls(1) === '1 dewl' && dewls(2) === '2 dewls' && dewls(0) === '0 dewls', 'one dewl is singular')
ok(!Object.values(WARES).some(r => /mark/i.test(r.product.id)), 'no row sells Marks')

// ── the talk: greet -> stall -> wares; never a room ask (a Burrfolk never follows) ──
const s0 = net.settlements[0], folk = folkOf(s0, net.season), b = burrfolkOf(s0, net.season, folk)!
ok(isBurr(b.id) && !folk.some(f => f.id === b.id), 'the Burrfolk is not one of the folk (no recruit path)')
const calls: string[] = [], said: FolkTalkState[] = []
const act: FolkTalkActs = { go: st => said.push(st), give: () => calls.push('give'), recruit: () => calls.push('recruit'), bye: () => calls.push('bye'), buy: k => calls.push(`buy:${k}`) }
const ctx = { folk, home: folk, trust: freshTrust(), have: () => 0, room: 9, burr: b }
const hello = folkTalk(ctx, { fid: b.id, screen: 'hello' }, act)
ok(hello.line === BURRFOLK_BARKS.greet, 'greet = signed bark 1')
ok(!hello.options.some(o => o.label === ASK.room || o.label === ASK.needs || o.label === ASK.inspect), 'no room ask / needs / card at the stall')
hello.options.find(o => o.label === BURR_LABEL.look)!.pick()
ok(said.at(-1)?.screen === 'stall', 'Have a look opens the stall')
const stall = folkTalk(ctx, { fid: b.id, screen: 'stall' }, act)
ok(stall.line === BURRFOLK_BARKS.stall, 'stall = signed bark 2')
ok(stall.options.filter(o => o.label.includes(' · ')).length === b.stock.length, 'one ware per stock row')
ok(!stall.options.some(o => o.label === ASK.room), 'no room ask on the stall screen')
for (const o of stall.options) if (o.label.includes(' · ')) o.pick()
ok(calls.filter(c => c.startsWith('buy:')).length === b.stock.length && !calls.includes('recruit'), 'wares call buy, never recruit')

// ── M112 s3: the CAMP's three stalls sell real stock; the idle + newstock TRIGGERS (lines unchanged, signed) ──
{
  ok(CAMP_POSTS.length === campStalls().length && CAMP_POSTS.every(p => isCampPost(p.id)), 'one post per camp stall')
  for (const [k, p] of CAMP_POSTS.entries()) {
    const cb = burrfolkOf(p, 1)!
    ok(!!cb && isBurr(cb.id) && cb.name === BURR_KIND && cb.stock.slice(0, 4).join() === withShelf(cb.stock.slice(0, 4)).slice(0, 4).join() && cb.stock.slice(0, 3).join() === CAMP_STOCK[k].join() && cb.stock.join() === withShelf(cb.stock.slice(0, 4)).join(), `camp stall ${k}: a Burrfolk with three standing rows + the graded pick + the M382 shelf`)   // M112 s4: + a third row each; s3 graded: + a 4th (burr-grades.test.ts)
    ok(folkOf(p, 1).length === 0, `camp stall ${k}: no folk (never a settlement)`)
    const sp = stallSpot(p), c = campStalls()[k]
    ok(Math.hypot(sp.x - c.x, sp.z - c.z) < 0.01 && Math.abs(sp.yaw - c.yaw) < 1e-9, `camp stall ${k}: the talk stands where the stall is drawn`)
    ok(burrfolkOf(p, 2)!.stock.join() === cb.stock.join(), `camp stall ${k}: same stock every season`)
  }
  ok(CAMP_STOCK.flat().includes('apothecary') && CAMP_STOCK.flat().every(k => k in WARES), 'the camp sells the salve, every row a real ware')
  // M112 s4: Alex 11-30 keep s3's stock; the Cook, Well-minder and Brewer are a third row, camp only
  ok(CAMP_STOCK.map(r => r.slice(0, 2).join()).join('|') === 'apothecary,saptapper|rinner,carpenter|digger,apothecary', 's4: the s3 rows are kept as they were')
  ok(['cook', 'wellminder', 'brewer'].every(k => CAMP_STOCK.flat().filter(x => x === k).length === 1), 's4: the camp sells the Spirit Meal, the Dewdrop and the Mana Elixir, once each')
  ok(WARES.cook.product.id === 'simple_spirit_meal' && WARES.wellminder.product.id === 'dewdrop' && WARES.brewer.product.id === 'potion:mana:D' && itemDef(WARES.brewer.product.id).name === 'Mana Elixir · D', 's4: the three products are the real bag items')
  // M382 (RULED ca55677) moved this assert's meaning: s4's 'camp only' ended with the rest stop; the Cook and Well-minder's wares
  // now sell at a settlement of that trade, the Mana Elixir sits on every stall's shelf (m382-rest-stop.test.ts).
  ok(TRADE_BONUS.cook.includes('cook') && TRADE_BONUS.wellminder.includes('wellminder') && SHELF.includes('brewer'), 'M382: the s4 wares now sell at their trade\'s settlements + the shelf')
  for (const k of ['cook', 'wellminder', 'brewer'] as WareKey[]) {
    const rich = give(newInv(12), DEWL, 200).inv, b = buyWare(rich, k)
    ok(b.ok && countOf(b.inv, DEWL) === 200 - WARES[k].price && countOf(b.inv, WARES[k].product.id) === 1, `s4: ${k} sells one for ${WARES[k].price} dewls`)
    ok(!buyWare(give(newInv(12), DEWL, WARES[k].price - 1).inv, k).ok, `s4: ${k} refused one dewl short`)
  }
  ok(itemDef(WARES.apothecary.product.id).name.startsWith('Health Salve') && WARES.apothecary.product.id === 'potion:health:D', 'the Apothecary sells canon\'s Health Salve, graded D')
  for (const k of Object.keys(WARES) as WareKey[]) ok(WARES[k].price >= 15 && WARES[k].price <= 100, `${k} inside Alex's 15 to 100`)
  // the salve buys like any ware: dewls out, salve in; short = nothing changes
  const rich = bag({ dewl: 60 }), r = buyWare(rich, 'apothecary')
  ok(r.ok && countOf(r.inv, 'dewl') === 10 && countOf(r.inv, 'potion:health:D') === 1, 'a salve costs 50 dewls')
  const poor = buyWare(bag({ dewl: 49 }), 'apothecary'); ok(!poor.ok && poor.why === 'short', 'short of dewls: refused')
  // the camp's hello is the plain greet; with new stock, the newstock bark
  const cb = burrfolkOf(CAMP_POSTS[0], 1)!, acts = { go: () => {}, bye: () => {}, give: () => {}, recruit: () => {}, buy: () => {} } as unknown as FolkTalkActs
  const cx = { folk: [], home: [], trust: freshTrust(), have: () => 0, room: 0, burr: cb }
  ok(folkTalk(cx, { fid: cb.id, screen: 'hello' }, acts).line === BURRFOLK_BARKS.greet, 'camp hello = signed greet')
  ok(folkTalk({ ...cx, burrNew: true }, { fid: cb.id, screen: 'hello' }, acts).line === BURRFOLK_BARKS.newstock, 'new stock: hello = signed newstock bark')
  ok(folkTalk({ ...cx, burrNew: true }, { fid: cb.id, screen: 'stall' }, acts).options.filter(o => o.label.includes(' · ')).length === cb.stock.length && cb.stock.length >= 4, 'camp stall screen: a ware per row (the four + the M382 shelf)')   // M112 s4; s3 graded: + the graded pick
  // newstock: never on a first sight, only when the stock differs from what was seen at that stall
  ok(!isNewStock({}, cb), 'first sight is not new')
  const seen = sawStock({}, cb); ok(seen[cb.home] === stockSig(cb.stock) && !isNewStock(seen, cb), 'same stock: not new')
  ok(isNewStock({ [cb.home]: 'digger' }, cb), 'changed stock: new')
  ok(Object.keys(parseSeen({ a: 'x', b: 3, c: null })).join() === 'a' && Object.keys(parseSeen([1])).length === 0 && Object.keys(parseSeen(null)).length === 0, 'parseSeen keeps strings only')
  // idle: once as the keeper walks into earshot, not again until they walk well away
  const armed = new Map<string, boolean>()
  ok(!idleDue(armed, 'x', EARSHOT + 1), 'outside earshot: quiet')
  ok(idleDue(armed, 'x', EARSHOT - 1), 'into earshot: the bark')
  ok(!idleDue(armed, 'x', EARSHOT - 2) && !idleDue(armed, 'x', EARSHOT + 2) && !idleDue(armed, 'x', EARSHOT - 1), 'lingering or stepping just out: no repeat')
  ok(!idleDue(armed, 'x', EARSHOT_OUT + 1) && idleDue(armed, 'x', EARSHOT), 'walked well away and back: the bark again')
}
console.log(fails ? `FAIL ${fails}/${n}` : `PASS ${n}/${n}`); process.exit(fails ? 1 : 0)
