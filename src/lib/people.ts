import type { CSSProperties } from 'react'

/** Matches the `--person-N` tokens declared in index.css. */
export const PERSON_COLOR_COUNT = 8

/**
 * Identity colour as an inline custom property. The `.person-soft` and
 * `.person-solid` classes read `--person`, so a chip picks its hue by setting
 * this one variable rather than by switching class names.
 */
export function personStyle(colorIndex: number): CSSProperties {
  const slot = (colorIndex % PERSON_COLOR_COUNT) + 1
  return { '--person': `var(--person-${slot})` } as CSSProperties
}

export function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '?'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}
