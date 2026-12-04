// The six orbs map to canon: the 4 elements (Mana/Storm/Earth/Water) + Ather
// (the raw substance) + Love. Colours unchanged; `rune` picks the mark, `mark`
// is its colour (light on dark orbs, ink on the pale Ather orb). Order is fixed —
// the index is the board's colour id, so renames must stay in place.
// (Lifted out of page.tsx in M416 s4 so the home orb cluster draws the same orbs.)
import type { RuneId } from './runes'

export type Piece = { name: string; base: string; light: string; edge: string; rune: RuneId; mark: string }
export const PIECES: Piece[] = [
  { name: 'Storm', base: '#f0a526', light: '#ffd884', edge: '#9c6510', rune: 'storm', mark: 'rgba(255,255,255,0.9)' },
  { name: 'Water', base: '#37a3e6', light: '#a6d8f7', edge: '#1d5f8e', rune: 'water', mark: 'rgba(255,255,255,0.92)' },
  { name: 'Mana', base: '#9b5ad2', light: '#d8b3f2', edge: '#5e3088', rune: 'mana', mark: 'rgba(255,255,255,0.92)' },
  { name: 'Earth', base: '#48b56f', light: '#a4e7bb', edge: '#236e3f', rune: 'earth', mark: 'rgba(255,255,255,0.9)' },
  { name: 'Love', base: '#e8554e', light: '#f9a8a2', edge: '#9c2f2a', rune: 'love', mark: 'rgba(255,255,255,0.92)' },
  { name: 'Ather', base: '#c9d2e6', light: '#ffffff', edge: '#7e879b', rune: 'ather', mark: 'rgba(64,68,92,0.9)' },
]

export const orbBackground = (p: Piece) => `radial-gradient(circle at 32% 28%, ${p.light}, ${p.base} 58%, ${p.edge})`
