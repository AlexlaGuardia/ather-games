// BETA M421: the Veyra candidates hold her LOCKED canon colours (read from the canon file, not copied by hand), and the
// folk builder's new fields are additive: a folk without them builds the same geometry as before.
//   npx tsx src/app/shimmer/open/shared/veyra-looks.test.ts
import { readFileSync, existsSync } from 'node:fs'
import { VEYRA_OPTIONS } from './veyra-looks'
import { folkFigure } from './folk-figure'
import { folkLook } from './folk-model'
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`  ${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) fails++ }
const CANON = '/root/athernyx/CANON/characters/veyra.md'
if (existsSync(CANON)) {
  const md = readFileSync(CANON, 'utf8'), hex = (row: string) => new RegExp(`\\| ${row} \\|[^|]*\\| (#[0-9A-Fa-f]{6}) \\|`).exec(md)?.[1]?.toLowerCase()
  const eye = hex('Eyes'), scarf = hex('Cloak/Scarf'), mark = hex('Mana/Fire/Marks'), cost = hex('Costume')
  ok(!!eye && !!scarf && !!mark && !!cost, `canon colour table read: eye ${eye} scarf ${scarf} marks ${mark} costume ${cost}`)
  for (const o of VEYRA_OPTIONS.filter(o => o.id !== 'current')) {
    ok(o.look.eye === eye && o.look.scarf === scarf && o.look.marks === mark && o.look.shirt === cost, `${o.id}: canon eye + scarf + marks + charcoal`)
    ok(!!o.look.hairLong && !!o.look.streak && !!o.look.bracer && !!o.look.lash, `${o.id}: long streaked hair, bracers, lashes`)
  }
} else console.log('  SKIP canon read (no athernyx tree here)')
// M421 wired (Alex picked B 12-04): the game draws option B for Veyra, no longer the id-drawn colours
ok(JSON.stringify(folkLook('veyra')) === JSON.stringify(VEYRA_OPTIONS.find(o => o.id === 'b')?.look), "the game draws option B (folkLook('veyra') = the harbor-master's coat)")
ok(folkLook('veyra').hat !== VEYRA_OPTIONS.find(o => o.id === 'current')?.look.hat, 'the old id-drawn cap is gone')
// a position signature (every 7th coordinate, 0.1 mm) over every joint's toon + ink; pinned from the PRE-M421 builder
// (git show HEAD~:folk-figure.ts, measured 12-04), so a change that moves a plain folk's geometry goes red here
const sig = (f: ReturnType<typeof folkFigure>) => { let h = 0; for (const j of Object.values(f.joints) as unknown as { toon?: { attributes: { position: { array: ArrayLike<number> } } }; ink?: { attributes: { position: { array: ArrayLike<number> } } } }[]) for (const g of [j.toon, j.ink]) { const a = g?.attributes.position.array; if (a) for (let k = 0; k < a.length; k += 7) h = (h * 31 + Math.round(a[k] * 1e4)) | 0 } return h }
ok(sig(folkFigure(folkLook('gregory'))) === -524513012, 'Gregory (named look) builds exactly as before M421')
ok(sig(folkFigure(folkLook('runesmith-rune-hold'))) === 1948876848, 'a plain folk builds exactly as before M421')
const A = VEYRA_OPTIONS[1].look
ok(sig(folkFigure(A)) !== sig(folkFigure({ ...A, hairLong: false, scarf: undefined, cloak: undefined, plates: undefined, bracer: undefined })), 'the M421 garb changes the figure (hair, scarf, cloak, plates, bracers)')
console.log(fails ? `FAIL (${fails})` : 'PASS'); process.exit(fails ? 1 : 0)
