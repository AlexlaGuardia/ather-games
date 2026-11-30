// 11-30 (sprites-icons found it on prod): the paper the game hands a keeper (Kael's invite, on load; Kael's journal page; Yarrow's
// Bait Page) drew the 3-letter name fallback in the bag ('a n'). Each now wears a drawn icon, a real file on disk.
// Run: npx tsx src/app/shimmer/open/shared/note-icons.test.ts
import { existsSync } from 'node:fs'
import { itemDef, BAIT_PAGE } from './inventory'
import { KAEL_INVITE, KAEL_PAGE } from './opening-chain'
let fails = 0
const ok = (c: boolean, m: string) => { if (!c) fails++; console.log(c ? '  ok  ' : '  FAIL', m) }
for (const [id, icon] of [[KAEL_INVITE, '/open/icons/kael-invite.svg'], [KAEL_PAGE, '/open/icons/journal-page.svg'], [BAIT_PAGE, '/open/icons/journal-page.svg']] as const) {
  const d = itemDef(id)
  ok(d.icon === icon, `${id} (${d.name}) wears ${icon} (${d.icon || 'none: the name fallback'})`)
  ok(existsSync(`public${icon}`), `${icon} is on disk`)
}
console.log(fails ? `${fails} FAIL` : 'note-icons: all ok'); process.exit(fails ? 1 : 0)
