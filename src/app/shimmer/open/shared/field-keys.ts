/** BETA M459: a typed field in Options keeps its keys (WASD / O / digits must not walk or toggle while typing), EXCEPT
 *  Escape: that leaves the field (blur, so a draft commits on its onBlur) and passes on to the one window handler
 *  (options.tsx useOptionsKeys), which closes Options the same way a normal Esc does. Before this a focused sens box
 *  swallowed Esc, so only pad B could close Options. */
export type FieldKeyEvent = { key: string; stopPropagation(): void; currentTarget: EventTarget | null }
export function fieldKeys(e: FieldKeyEvent, onEnter?: () => void): void {
  if (e.key === 'Escape') { (e.currentTarget as { blur?: () => void } | null)?.blur?.(); return }
  e.stopPropagation()
  if (e.key === 'Enter') onEnter?.()
}
