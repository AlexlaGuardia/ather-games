// BETA M459: Esc from a focused Options field must reach the window handler (no stopPropagation) and leave the field.
//   npx tsx src/app/shimmer/open/shared/field-keys.test.ts
import assert from 'node:assert/strict'
import { fieldKeys } from './field-keys'
const ev = (key: string) => {
  const r = { stopped: false, blurred: false, entered: 0 }
  const e = { key, stopPropagation: () => { r.stopped = true }, currentTarget: { blur: () => { r.blurred = true } } as unknown as EventTarget }
  return { e, r }
}
{ const { e, r } = ev('Escape'); fieldKeys(e, () => { r.entered++ }); assert.equal(r.stopped, false, 'Esc must reach the window (closes Options)'); assert.equal(r.blurred, true, 'Esc leaves the field'); assert.equal(r.entered, 0) }
{ const { e, r } = ev('Enter'); fieldKeys(e, () => { r.entered++ }); assert.equal(r.stopped, true); assert.equal(r.entered, 1, 'Enter commits'); assert.equal(r.blurred, false) }
for (const k of ['w', 'a', 'o', '1', '.', 'Backspace']) { const { e, r } = ev(k); fieldKeys(e); assert.equal(r.stopped, true, `${k} stays in the field`); assert.equal(r.blurred, false) }
{ const { e } = ev('Escape'); fieldKeys({ ...e, currentTarget: null }) }   // no target: no throw
console.log('field-keys: ok')
