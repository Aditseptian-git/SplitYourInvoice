import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode } from 'react'
import { cx } from '../lib/cx'

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger'
type Size = 'md' | 'sm' | 'icon'

// Disabled is a plain fade everywhere except the primary button. Fading a white
// accent on a dark background lands on mid grey, which still reads as a filled,
// pressable control — and the bottom bar sits disabled for most of the flow, so
// it has to look inert rather than merely dimmed.
const VARIANTS: Record<Variant, string> = {
  primary:
    'bg-accent text-accent-fg hover:bg-accent-hover shadow-sm disabled:bg-surface-2 disabled:text-text-subtle disabled:shadow-none',
  secondary: 'bg-surface-2 text-text hover:bg-surface-3 border border-border disabled:opacity-45',
  ghost: 'text-text-muted hover:text-text hover:bg-surface-2 disabled:opacity-45',
  danger: 'text-danger hover:bg-surface-2 disabled:opacity-45',
}

// Everything here is sized for a thumb rather than a cursor: this app only ever
// runs on a phone, so LetMotion's dense desktop heights would be too small.
const SIZES: Record<Size, string> = {
  md: 'min-h-12 px-4 text-sm gap-2 rounded-lg',
  sm: 'min-h-11 px-3 text-[13px] gap-1.5 rounded-lg',
  icon: 'size-11 rounded-lg',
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

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cx('rounded-panel border border-border bg-surface p-4 shadow-panel', className)}
    >
      {children}
    </div>
  )
}

export function SectionTitle({ children, hint }: { children: ReactNode; hint?: ReactNode }) {
  return (
    <div className="mb-2 flex items-baseline justify-between gap-3 px-0.5">
      <h2 className="text-text-subtle text-xs font-medium tracking-wide uppercase">{children}</h2>
      {hint ? <span className="text-text-subtle text-xs">{hint}</span> : null}
    </div>
  )
}

export function TextInput({ className, ...rest }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      {...rest}
      className={cx(
        'border-border bg-surface-2 text-text min-h-11 w-full rounded-lg border px-3 text-sm',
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
} as const

export function Notice({
  tone = 'info',
  children,
}: {
  tone?: keyof typeof TONES
  children: ReactNode
}) {
  // The two alert tones tint their own border and background from the single
  // semantic colour, so a token change moves all three together.
  const tinted = tone !== 'info'
  return (
    <div
      role="status"
      className={cx('rounded-lg border px-3 py-2 text-sm', TONES[tone])}
      style={
        tinted
          ? {
              borderColor: 'color-mix(in oklch, currentColor 40%, transparent)',
              backgroundColor: 'color-mix(in oklch, currentColor 12%, transparent)',
            }
          : undefined
      }
    >
      {children}
    </div>
  )
}
