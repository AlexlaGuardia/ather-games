// M255: an evolved spirit draws her form everywhere she is drawn, not only on her planter.
// Run: npx tsx src/app/shimmer/open/ather/spirit-keeper-look.test.ts
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { keeperSpiritLook } from './spirit-keeper-look'
import { formLook, spiritModelFor } from './spirit-models'
import { PUBLIC_FORMS } from './spirit-public'
import type { Pot } from './spirit-seeds'
import { parseBook } from './grimoire-book'
import { mealsOf } from './infusions'
import { collectDoc, applyDoc, ROSTER_BASE } from '../../../../lib/open-cloud-core'

let pass = 0
const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }

const pot = (seed: string, extra: Partial<Pot> = {}): Pot => ({ seed, at: 0, bloomed: true, ...extra } as Pot)

// 1. Alex's case: a Noctyx evolved to Mana (Noctara), the owner -> her form, never the base
const noct = pot('mana_seed_bat', { element: 'mana', meals: ['mana', 'mana', 'mana'] })
ok(keeperSpiritLook('bat', noct, true)?.name === 'noctara', `owner's evolved Noctyx draws Noctara (got ${keeperSpiritLook('bat', noct, true)?.name})`)
ok(keeperSpiritLook('bat', noct, true) !== spiritModelFor('bat'), 'owner\'s evolved Noctyx is not her base model')
// a public line: every keeper sees the form
const lep = pot('mana_seed_rabbit', { element: 'water', meals: ['water', 'water', 'water'] })
ok(PUBLIC_FORMS.has('lepnix') && keeperSpiritLook('rabbit', lep, false)?.name === 'lepnix', 'a player\'s evolved Lepara (public line) draws Lepnix')
// the owner-preview gate is unchanged: a form Alex has not OK'd draws her base for a player
ok(PUBLIC_FORMS.has('noctara') && keeperSpiritLook('bat', noct, false)?.name === 'noctara',
  'a player\'s evolved Noctyx draws Noctara (the Noctyx line is public, Alex 11-28)')
const arc = pot('mana_seed_axolotl', { element: 'storm', meals: ['storm', 'storm', 'storm'] })
ok(!PUBLIC_FORMS.has('arclotl') && keeperSpiritLook('axolotl', arc, false) === spiritModelFor('axolotl') && keeperSpiritLook('axolotl', arc, true)?.name === 'arclotl',
  'a form Alex has not OK\'d (Arclotl) still draws her base for a player, her form for the owner')
// a base spirit (no element) draws her base; meals alone never pick a form
ok(keeperSpiritLook('bat', pot('mana_seed_bat', { meals: ['mana', 'mana'] }), true) === spiritModelFor('bat'), 'a base Noctyx with meals draws her base')
ok(keeperSpiritLook(null, noct, true) === null, 'no species = null (the orb)')
// every modelled form: the owner draws exactly formLook for every species/element
for (const sp of ['bat', 'owl', 'rabbit', 'turtle', 'frog', 'axolotl', 'hummingbird', 'water-bear', 'fox', 'firefly'] as const)
  for (const el of ['mana', 'storm', 'earth', 'water'] as const) {
    const f = formLook(sp, el)
    if (f) ok(keeperSpiritLook(sp, pot(`mana_seed_${sp}`, { element: el }), true) === f, `${sp}/${el}: owner draws ${f.name}`)
  }

// 1b. her DATA survives the save paths: reload (parseBook) and a cloud round trip (collectDoc -> JSON -> applyDoc -> parseBook)
const mem = (): Storage => { const m = new Map<string, string>(); return { get length() { return m.size }, key: (i: number) => [...m.keys()][i] ?? null,
  getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, String(v)) }, removeItem: (k: string) => { m.delete(k) }, clear: () => m.clear() } as Storage }
const book = { v: 1, pages: [{ species: 'bat', stage: 'seen', at: 1 }], pots: { n1: { seed: 'mana_seed_bat', at: 5, v: 2, tends: [], bloomed: true, element: 'mana', meals: ['mana', 'mana', 'mana'] } }, met: [] }
const reloaded = parseBook(JSON.parse(JSON.stringify(book))).pots.n1
ok(reloaded?.element === 'mana' && mealsOf(reloaded).length === 3, `reload keeps her form + bar (${JSON.stringify(reloaded)})`)
const A = mem(), O = 'u_test'
A.setItem(`u:${O}:${ROSTER_BASE}`, JSON.stringify({ v: 1, keepers: [{ id: 'k1', created_at: 1 }], active: 'k1' }))
A.setItem(`u:${O}:ather.grimoire.v1`, JSON.stringify(book))
const doc = collectDoc(A, O, 1)
ok(!!doc && 'ather.grimoire.v1' in doc.garden.keys, 'the cloud doc carries the grimoire')
const Bs = mem(); applyDoc(Bs, O, JSON.parse(JSON.stringify(doc)))
const tripped = parseBook(JSON.parse(Bs.getItem(`u:${O}:ather.grimoire.v1`) ?? 'null')).pots.n1
ok(tripped?.element === 'mana' && mealsOf(tripped).length === 3, `cloud round trip keeps her form + bar (${JSON.stringify(tripped)})`)
ok(keeperSpiritLook('bat', tripped, true)?.name === 'noctara', 'after the round trip she still draws Noctara')

// 2. THE CAUSE: the drawers of a keeper's spirit away from her planter used spiritModelFor(species) = always her base.
//    Each must resolve through keeperSpiritLook (the pot's element), never the species alone.
const src = (f: string) => readFileSync(join(__dirname, f), 'utf8')
for (const f of ['wilds-spirits.tsx', 'spirit-talk.tsx']) {
  const s = src(f)
  ok(/keeperSpiritLook\(/.test(s), `${f} draws her through keeperSpiritLook`)
  ok(!/spiritModelFor\(/.test(s), `${f} never picks her look from her species alone (spiritModelFor)`)
}

if (fails.length) { console.error(`FAIL ${fails.length}\n  ` + fails.join('\n  ')); process.exit(1) }
console.log(`spirit-keeper-look: ${pass} pass`)
