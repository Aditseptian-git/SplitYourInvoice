import { useEffect, useState } from 'react'
import { currencyOf, formatNumber, parseMoneyInput, toInputValue, type CurrencyCode } from '../lib/money'
import { cx } from '../lib/cx'

interface Props {
  value: number
  currency: CurrencyCode
  onChange: (minor: number) => void
  className?: string
  placeholder?: string
  'aria-label'?: string
}

/**
 * Shows a grouped value at rest ("30.000") but hands the user plain digits to
 * edit, and keeps their raw string while the field has focus so half-typed
 * values like "15." are not normalised out from under the cursor.
 */
export function MoneyInput({ value, currency, onChange, className, ...rest }: Props) {
  const [draft, setDraft] = useState<string | null>(null)
  const [previousValue, setPreviousValue] = useState(value)

  // Reset the draft when the value changes from the outside, e.g. a re-scan.
  useEffect(() => {
    if (value !== previousValue) {
      setPreviousValue(value)
      setDraft(null)
    }
  }, [value, previousValue])

  const decimals = currencyOf(currency).decimals

  return (
    <input
      {...rest}
      type="text"
      inputMode={decimals > 0 ? 'decimal' : 'numeric'}
      value={draft ?? formatNumber(value, currency)}
      onFocus={(e) => {
        setDraft(toInputValue(value, currency))
        e.currentTarget.select()
      }}
      onChange={(e) => {
        const next = e.target.value
        setDraft(next)
        const parsed = parseMoneyInput(next, currency)
        setPreviousValue(parsed)
        onChange(parsed)
      }}
      onBlur={() => setDraft(null)}
      className={cx(
        'border-border bg-surface-2 text-text tabular min-h-11 rounded-lg border px-3 text-right text-sm',
        'transition-colors outline-none focus:border-accent',
        className,
      )}
    />
  )
}
