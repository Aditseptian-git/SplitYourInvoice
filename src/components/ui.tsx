import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode } from 'react'
import { cx } from '../lib/cx'
import { initialsOf, personStyle } from '../lib/people'

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger'
type Size = 'lg' | 'md' | 'sm' | 'icon'

// Disabled is a plain fade everywhere except the primary button, which swaps to
// a flat grey: a faded near-black pill still reads as pressable, and the bottom
// bar sits disabled for much of the flow.
const VARIANTS: Record<Variant, string> = {
  primary:
    'bg-accent text-accent-fg hover:bg-accent-hover disabled:bg-surface-3 disabled:text-text-subtle',
  secondary: 'bg-surface-2 text-text hover:bg-surface-3 border border-border disabled:opacity-45',
  ghost: 'text-text-muted hover:text-text hover:bg-surface-2 disabled:opacity-45',
  danger: 'text-danger hover:bg-surface-2 disabled:opacity-45',
}

// Sized for a thumb rather than a cursor: this only ever runs on a phone.
const SIZES: Record<Size, string> = {
  lg: 'min-h-14 px-6 text-[15px] gap-2 rounded-control',
  md: 'min-h-12 px-4 text-sm gap-2 rounded-control',
  sm: 'min-h-10 px-3.5 text-[13px] gap-1.5 rounded-full',
  icon: 'size-11 rounded-full',
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant
  size?: Size
}

export function Button({
  variant = 'secondary',
  size = 'md',
  type = 'button',
  className,
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      {...rest}
      className={cx(
        'inline-flex shrink-0 items-center justify-center font-medium transition-colors select-none',
        'disabled:pointer-events-none',
        VARIANTS[variant],
        SIZES[size],
        className,
      )}
    />
  )
}

export function Card({
  children,
  className,
  as: Tag = 'div',
}: {
  children: ReactNode
  className?: string
  as?: 'div' | 'li' | 'section'
}) {
  return (
    <Tag className={cx('rounded-panel bg-surface shadow-panel p-4', className)}>{children}</Tag>
  )
}

export function SectionTitle({
  children,
  action,
}: {
  children: ReactNode
  action?: ReactNode
}) {
  return (
    <div className="mb-2.5 flex items-center justify-between gap-3 px-0.5">
      <h2 className="text-text text-[15px] font-semibold">{children}</h2>
      {action}
    </div>
  )
}

export function TextInput({ className, ...rest }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      {...rest}
      className={cx(
        'border-border bg-surface-2 text-text rounded-control min-h-11 w-full border px-3.5 text-sm',
        'placeholder:text-text-subtle transition-colors outline-none',
        'focus:border-accent',
        'disabled:pointer-events-none disabled:opacity-45',
        className,
      )}
    />
  )
}

const TONES = {
  info: 'border-border bg-surface-2 text-text-muted',
  warn: 'text-warning',
  error: 'text-danger',
  success: 'text-success',
} as const

export function Notice({
  tone = 'info',
  children,
}: {
  tone?: keyof typeof TONES
  children: ReactNode
}) {
  // The alert tones tint their own border and background from the one semantic
  // colour, so a token change moves all three together.
  const tinted = tone !== 'info'
  return (
    <div
      role="status"
      className={cx('rounded-control border px-3.5 py-2.5 text-[13px]', TONES[tone])}
      style={
        tinted
          ? {
              borderColor: 'color-mix(in oklch, currentColor 30%, transparent)',
              backgroundColor: 'color-mix(in oklch, currentColor 10%, transparent)',
            }
          : undefined
      }
    >
      {children}
    </div>
  )
}

export interface SegmentedOption<T extends string> {
  value: T
  label: string
}

/** Two or three exclusive choices, as the dark pill on a light track. */
export function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T
  options: SegmentedOption<T>[]
  onChange: (value: T) => void
  label: string
}) {
  return (
    <div role="radiogroup" aria-label={label} className="bg-surface-2 flex gap-1 rounded-full p-1">
      {options.map((option) => {
        const active = option.value === value
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(option.value)}
            className={cx(
              'min-h-10 flex-1 rounded-full px-3 text-[13px] font-medium transition-colors',
              active ? 'bg-accent text-accent-fg' : 'text-text-muted hover:text-text',
            )}
          >
            {option.label}
          </button>
        )
      })}
    </div>
  )
}

/**
 * Initials on the person's identity colour. The small size drops to a single
 * letter, since that is the one that overlaps in a stack and two would be half
 * covered by the next face along.
 */
export function Avatar({
  name,
  colorIndex,
  size = 'md',
}: {
  name: string
  colorIndex: number
  size?: 'sm' | 'md'
}) {
  const initials = initialsOf(name)
  return (
    <span
      aria-hidden="true"
      style={personStyle(colorIndex)}
      className={cx(
        'person-solid flex shrink-0 items-center justify-center rounded-full font-semibold',
        size === 'sm' ? 'size-7 text-[11px]' : 'size-9 text-xs',
      )}
    >
      {size === 'sm' ? initials[0] : initials}
    </span>
  )
}

/** The emoji badge standing in for a merchant in a list. */
export function EmojiBadge({ emoji, size = 'md' }: { emoji: string; size?: 'sm' | 'md' }) {
  return (
    <span
      aria-hidden="true"
      className={cx(
        'bg-surface-2 flex shrink-0 items-center justify-center rounded-full',
        size === 'sm' ? 'size-9 text-base' : 'size-11 text-lg',
      )}
    >
      {emoji}
    </span>
  )
}

export function TextButton({
  children,
  className,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      {...rest}
      className={cx(
        'text-text-muted hover:text-text inline-flex items-center gap-1 text-[13px] transition-colors',
        className,
      )}
    >
      {children}
    </button>
  )
}
