// M432 s5 F14 + BETA M523 F6: a quoted control in a signed card or hint ("W", "Left Stick", "E") is drawn as a key cap.
// The signed text, read straight through with the quotes back on, is unchanged (tests compare the text word for word).
import React from 'react'

/** a card's text cut into words and key caps: each quoted control is a cap */
export function capParts(card: string): { cap: boolean; text: string }[] {
  const out: { cap: boolean; text: string }[] = []
  const re = /"([^"]+)"/g
  let at = 0, m: RegExpExecArray | null
  while ((m = re.exec(card))) {
    if (m.index > at) out.push({ cap: false, text: card.slice(at, m.index) })
    out.push({ cap: true, text: m[1] }); at = m.index + m[0].length
  }
  if (at < card.length) out.push({ cap: false, text: card.slice(at) })
  return out
}

/** the game's key cap (the opening's cards set the look) */
export const KEY_CAP_STYLE: React.CSSProperties = { display: 'inline-block', minWidth: 26, margin: '0 2px', padding: '1px 7px', borderRadius: 5, background: '#fffaf0', color: '#2a2118', textShadow: 'none', border: '1px solid #8a7458', borderBottomWidth: 3, font: '700 15px system-ui', textAlign: 'center' }

/** `text` with each quoted control drawn as a key cap */
export function CapText({ text }: { text: string }) {
  return <>{capParts(text).map((q, i) => (q.cap ? <kbd key={i} data-cap style={KEY_CAP_STYLE}>{q.text}</kbd> : <span key={i}>{q.text}</span>))}</>
}
