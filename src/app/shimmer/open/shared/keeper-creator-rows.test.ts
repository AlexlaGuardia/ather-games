// BETA M300 (Alex 11-29 "nail char creation down"): the creator's ONE option list. Run: npx tsx src/app/shimmer/open/shared/keeper-creator-rows.test.ts
import { readFileSync } from 'fs'
import { CREATOR_ROWS, CREATOR_COLOURS, CREATOR_KEYS, DEFAULT_LOOK, OPT, creatorValue, parseLook, pickCreator, packLook, unpackLook, isFemaleTorso, type Look } from './keeper-look'
import { buildKeeper } from './keeper-figure'
let pass = 0
const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }

// 1. exactly these rows, in this order; no head / face / brows / ears / torso-shape row
ok(JSON.stringify(CREATOR_ROWS.map(r => r.id)) === JSON.stringify(['size', 'gender', 'hair', 'eyes', 'mouth', 'scarf', 'belt']), `rows: not size, gender, hair, eyes, mouth, scarf, belt (${CREATOR_ROWS.map(r => r.id)})`)
ok(!CREATOR_KEYS.some(k => ['head', 'face', 'brows', 'ears'].includes(k)), 'rows: a removed choice (head / face / brows / ears) is offered again')
ok(CREATOR_ROWS.find(r => r.id === 'size')!.opts === OPT.frame && CREATOR_ROWS.find(r => r.id === 'gender')!.opts.length === 2, 'size = the three frames, gender = two')
// colours stay: every colour the look had is still pickable (hair, scarf on their rows; skin, body, hands + feet after)
const colours = [...CREATOR_ROWS.flatMap(r => r.colour ? [r.colour.key] : []), ...CREATOR_COLOURS.map(c => c.key)]
ok(JSON.stringify([...colours].sort()) === JSON.stringify(['accent', 'hair', 'scarf', 'skin', 'topColor']), `colours: a colour was dropped or added (${colours})`)
// the defaults a new keeper takes for the removed rows: the Classic head, no face set
ok(DEFAULT_LOOK.head === 0 && DEFAULT_LOOK.face === 0 && DEFAULT_LOOK.torso === 0, 'defaults: a new keeper does not start on the Classic head / A male')

// 2. every pick changes the keeper's look record AND the built figure (a row that does nothing is a lie)
const sig = (l: Look) => { const k = buildKeeper(l); k.group.updateMatrixWorld(true); let s = ''; k.group.traverse(o => { const m = o as unknown as { isMesh?: boolean; geometry?: { attributes: { position: { count: number } } }; matrixWorld: { elements: number[] }; material?: { color?: { getHexString(): string } } }; if (m.isMesh) s += `${m.geometry!.attributes.position.count}|${m.matrixWorld.elements.map(e => e.toFixed(3)).join(',')}|${m.material?.color?.getHexString() ?? ''};` }); return s + k.height.toFixed(4) }
for (const r of CREATOR_ROWS) {
  const base = sig(DEFAULT_LOOK)
  for (let i = 0; i < r.opts.length; i++) {
    const l = pickCreator(DEFAULT_LOOK, r.id, i)
    ok(creatorValue(l, r.id) === i, `${r.id} ${i}: the pick did not land`)
    if (creatorValue(DEFAULT_LOOK, r.id) !== i) ok(sig(l) !== base, `${r.id} ${i} (${r.opts[i]}): the keeper looks the same`)
  }
}
// gender flips the torso's male / female half and keeps an old B / C letter
ok(pickCreator(DEFAULT_LOOK, 'gender', 1).torso === 1 && isFemaleTorso(1), 'gender: Female is not A female')
ok(pickCreator({ ...DEFAULT_LOOK, torso: 4 }, 'gender', 1).torso === 5 && pickCreator({ ...DEFAULT_LOOK, torso: 3 }, 'gender', 0).torso === 2, 'gender: an old B / C keeper lost its torso letter')
ok(pickCreator(DEFAULT_LOOK, 'eyes', 99) === DEFAULT_LOOK && pickCreator(DEFAULT_LOOK, 'gender', 2) === DEFAULT_LOOK, 'pick: an out-of-range index was taken')

// 3. an OLD keeper (cartoon head, face set, brows, ears, torso C) loads exactly as saved, survives the pack, and keeps it
//    all until a pick; a hair / eyes / mouth pick drops it to the Classic head so the pick shows
const old = parseLook({ v: 1, frame: 2, torso: 5, head: 7, face: 3, brows: 2, ears: 0, hairStyle: 4, eyes: 6, mouth: 3, scarfStyle: 2, belt: 4 })!
ok(old.head === 7 && old.face === 3 && old.brows === 2 && old.ears === 0 && old.torso === 5, `old keeper: a removed row was dropped on load (${JSON.stringify(old)})`)
ok(JSON.stringify(unpackLook(packLook(old))) === JSON.stringify(old), 'old keeper: the presence pack lost a removed row')
ok(sig(old) === sig(parseLook(JSON.parse(JSON.stringify(old)))!), 'old keeper: does not build the same after a save + reload')
const sized = pickCreator(old, 'size', 0)
ok(sized.head === 7 && sized.face === 3 && sized.torso === 5, 'old keeper: a size pick changed its head / face / torso')
const scarfed = pickCreator(old, 'belt', 1)
ok(scarfed.head === 7, 'old keeper: a belt pick dropped its head')
const eyed = pickCreator(old, 'eyes', 1)
ok(eyed.head === 0 && eyed.face === 0 && eyed.eyes === 1 && eyed.brows === 2 && eyed.torso === 5, 'old keeper: an eyes pick did not drop to the Classic head (or touched more than it should)')
ok(sig(pickCreator(eyed, 'eyes', 2)) !== sig(eyed), 'old keeper: after the drop the eyes row does nothing')

// 4. the creator and the bench render THIS list (no second hand-kept list)
const creator = readFileSync('src/app/shimmer/open/keeper-creator.tsx', 'utf8'), bench = readFileSync('src/app/shimmer/dev/keeper-body/page.tsx', 'utf8')
for (const [n, src] of [['creator', creator], ['bench', bench]] as const) {
  ok(/CREATOR_ROWS\.map\(/.test(src) && /CREATOR_COLOURS\.map\(/.test(src), `${n}: does not render CREATOR_ROWS + CREATOR_COLOURS`)
  ok(!/\bROWS\.(filter|map)\(/.test(src.replace(/CREATOR_ROWS/g, '')) && !/OPT\.(head|face|brows|ears|torso)\b/.test(src), `${n}: still renders a removed row (ROWS / head / face / brows / ears / torso)`)
}

// 10. scarf shape names = the SIGNED M300 table, read from the canon file, with its 11-29 rename applied (scarf-2 is the neckerchief:
//     'Front Point' replaces 'Left Flap', Alex signed); labels only, index unchanged
{
  const canon = '/root/athernyx/CANON/game/shimmer-lines-character-creator-m300.md'
  let txt = ''; try { txt = readFileSync(canon, 'utf8') } catch {}
  if (txt) {
    const names = [...txt.matchAll(/^\| scarf-(\d) \([^)]*\) \| ([^|]+?) \|/gm)].map(m => m[2])
    const ren = txt.match(/SIGNED name by Alex: ([A-Z][A-Za-z ]+?)\*\* \(replaces ([A-Z][A-Za-z ]+?)\)/)
    ok(!!ren && ren[1] === 'Front Point' && ren[2] === 'Left Flap', `scarf rename: the canon file's signed rename not found (${ren?.slice(1)})`)
    const signed = names.map(x => ren && x === ren[2] ? ren[1] : x)
    ok(names.length === 6 && JSON.stringify(OPT.scarfStyle) === JSON.stringify(signed), `scarf names: not the canon file's six (${OPT.scarfStyle} vs ${signed})`)
  }
  ok(JSON.stringify(OPT.scarfStyle) === JSON.stringify(['Right Flap', 'Long Tail', 'Front Point', 'Round Knot', 'Half Tail', 'Twin Tails']), 'scarf names: not Right Flap, Long Tail, Front Point, Round Knot, Half Tail, Twin Tails')
  ok(!(OPT.scarfStyle as readonly string[]).includes('Left Flap'), 'scarf names: the retired Left Flap is still offered')
  ok(CREATOR_ROWS.find(r => r.id === 'scarf')!.opts === OPT.scarfStyle && !OPT.scarfStyle.some(n => /male/i.test(n)), 'scarf names: the creator row uses them, no A male placeholder left')
}

console.log(`${pass} passed, ${fails.length} failed`)
for (const f of fails) console.log('  FAIL ' + f)
if (fails.length) process.exit(1)
