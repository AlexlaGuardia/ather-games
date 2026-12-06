// M485: one line, two devices (docs/lines/arcade-ui-2026-12-06.md "Device rule"). DESK = (hover: hover) and
// (pointer: fine), the query ArcadeCabinet's desktop block uses; PHONE = everything else. CSS only (both spans render,
// one is display:none), so the server HTML and the first client render agree and nothing flashes on hydrate.
// ArcadeCabinet's DESKTOP_MEDIA_CSS repeats the swap on data-dev, so a check that copies that one desktop block in
// (m462 / m481: headless Chrome matches no fine pointer) sees the DESK twin, as a real desktop does.
import type { ReactNode } from 'react'

export const DESK_ONLY = 'hidden [@media(hover:hover)_and_(pointer:fine)]:inline'
export const PHONE_ONLY = '[@media(hover:hover)_and_(pointer:fine)]:hidden'

export default function DeskPhone({ desk, phone }: { desk: ReactNode; phone: ReactNode }) {
  return (
    <>
      <span data-dev="desk" className={DESK_ONLY}>{desk}</span>
      <span data-dev="phone" className={PHONE_ONLY}>{phone}</span>
    </>
  )
}
