import { useMemo, useState } from 'react'
import type { Adjustments, Bill, ReceiptItem } from '../types'
import { newId } from '../types'
import { CURRENCY_CODES, currencyOf, formatMoney, type CurrencyCode } from '../lib/money'
import { adjustmentsTotal, billItemsTotal, itemTotal } from '../lib/split'
import { MoneyInput } from './MoneyInput'
import { cx } from '../lib/cx'
import { Button, Card, Notice, SectionTitle, TextInput } from './ui'

/** Below this, Tesseract was guessing; the row gets flagged for review. */
const LOW_CONFIDENCE = 75

interface Props {
  bill: Bill
  onItemsChange: (items: ReceiptItem[]) => void
  onAdjustmentsChange: (adjustments: Adjustments) => void
  onCurrencyChange: (currency: CurrencyCode) => void
}

export function ItemsStep({ bill, onItemsChange, onAdjustmentsChange, onCurrencyChange }: Props) {
  const [showRaw, setShowRaw] = useState(false)
  const { currency, items, adjustments } = bill

  const itemsSubtotal = useMemo(() => billItemsTotal(items), [items])
  const grandTotal = itemsSubtotal + adjustmentsTotal(adjustments, itemsSubtotal)

  const subtotalGap =
    bill.parsedSubtotal !== null && items.length > 0 ? bill.parsedSubtotal - itemsSubtotal : 0
  const totalGap = bill.parsedTotal !== null && items.length > 0 ? bill.parsedTotal - grandTotal : 0
  const lowConfidenceCount = items.filter((i) => i.confidence < LOW_CONFIDENCE).length

  function update(id: string, patch: Partial<ReceiptItem>) {
    onItemsChange(items.map((item) => (item.id === id ? { ...item, ...patch } : item)))
  }

  function remove(id: string) {
    onItemsChange(items.filter((item) => item.id !== id))
  }

  function add() {
    onItemsChange([
      ...items,
      { id: newId(), name: '', qty: 1, unitPrice: 0, confidence: 100, assignedTo: [] },
    ])
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <SectionTitle hint={`${items.length} item${items.length === 1 ? '' : 's'}`}>
          Items
        </SectionTitle>
        <select
          value={currency}
          onChange={(e) => onCurrencyChange(e.target.value as CurrencyCode)}
          aria-label="Currency"
          className="border-border bg-surface-2 text-text-muted mb-2 min-h-9 rounded-lg border px-2 text-xs"
        >
          {CURRENCY_CODES.map((code) => (
            <option key={code} value={code}>
              {code} {currencyOf(code).symbol}
            </option>
          ))}
        </select>
      </div>

      {lowConfidenceCount > 0 ? (
        <Notice tone="warn">
          {lowConfidenceCount} row{lowConfidenceCount === 1 ? ' is' : 's are'} marked amber — the
          engine was unsure. Worth a quick check.
        </Notice>
      ) : null}

      {items.length === 0 ? (
        <Card className="text-text-muted text-center text-sm">
          No items yet. Add them by hand below.
        </Card>
      ) : (
        <ul className="space-y-2">
          {items.map((item) => (
            <li key={item.id}>
              <ItemRow
                item={item}
                currency={currency}
                onChange={(patch) => update(item.id, patch)}
                onRemove={() => remove(item.id)}
              />
            </li>
          ))}
        </ul>
      )}

      <Button className="w-full" onClick={add}>
        + Add item
      </Button>

      {subtotalGap !== 0 ? (
        <Notice tone="warn">
          The receipt says the subtotal is {formatMoney(bill.parsedSubtotal!, currency)}, but the
          items above add up to {formatMoney(itemsSubtotal, currency)} — a gap of{' '}
          {formatMoney(Math.abs(subtotalGap), currency)}. Something was probably misread.
        </Notice>
      ) : null}

      <div>
        <SectionTitle hint="split proportionally">Charges</SectionTitle>
        <Card className="space-y-3">
          <AdjustmentRow
            label="Tax"
            value={adjustments.tax}
            currency={currency}
            onChange={(tax) => onAdjustmentsChange({ ...adjustments, tax })}
          />
          <AdjustmentRow
            label="Service"
            value={adjustments.service}
            currency={currency}
            onChange={(service) => onAdjustmentsChange({ ...adjustments, service })}
          />
          <AdjustmentRow
            label="Discount"
            value={adjustments.discount}
            currency={currency}
            onChange={(discount) => onAdjustmentsChange({ ...adjustments, discount })}
          />
          <AdjustmentRow
            label="Rounding"
            value={adjustments.rounding}
            currency={currency}
            onChange={(rounding) => onAdjustmentsChange({ ...adjustments, rounding })}
          />

          <div className="border-border flex items-center justify-between gap-3 border-t pt-3">
            <span className="text-text-muted text-sm">Tip</span>
            <div className="flex items-center gap-1">
              {[0, 5, 10, 15].map((percent) => (
                <button
                  key={percent}
                  type="button"
                  aria-pressed={adjustments.tipPercent === percent}
                  onClick={() => onAdjustmentsChange({ ...adjustments, tipPercent: percent })}
                  className={cx(
                    'min-h-9 min-w-11 rounded-lg px-2 text-xs font-medium transition-colors',
                    adjustments.tipPercent === percent
                      ? 'bg-accent text-accent-fg'
                      : 'bg-surface-2 text-text-muted hover:bg-surface-3',
                  )}
                >
                  {percent}%
                </button>
              ))}
            </div>
          </div>
        </Card>
      </div>

      <Card className="space-y-1.5">
        <Row label="Items subtotal" value={formatMoney(itemsSubtotal, currency)} />
        {adjustments.tipPercent > 0 ? (
          <Row
            label={`Tip ${adjustments.tipPercent}%`}
            value={formatMoney(Math.round((itemsSubtotal * adjustments.tipPercent) / 100), currency)}
          />
        ) : null}
        <div className="border-border flex items-baseline justify-between border-t pt-2 text-base font-semibold">
          <span>Total</span>
          <span className="tabular">{formatMoney(grandTotal, currency)}</span>
        </div>
        {totalGap !== 0 ? (
          <p className="text-warning pt-1 text-xs">
            Receipt total reads {formatMoney(bill.parsedTotal!, currency)} (
            {formatMoney(Math.abs(totalGap), currency)} {totalGap > 0 ? 'more' : 'less'} than this).
          </p>
        ) : null}
      </Card>

      {bill.rawText ? (
        <div>
          <button
            type="button"
            onClick={() => setShowRaw((v) => !v)}
            className="text-text-subtle hover:text-text-muted min-h-11 w-full text-sm underline underline-offset-4 transition-colors"
          >
            {showRaw ? 'Hide' : 'Show'} what the scanner read
          </button>
          {showRaw ? (
            <pre className="border-border bg-bg-inset text-text-muted max-h-64 overflow-auto rounded-lg border p-3 font-mono text-[11px] leading-relaxed whitespace-pre-wrap">
              {bill.rawText}
            </pre>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="text-text-muted flex items-baseline justify-between text-sm">
      <span>{label}</span>
      <span className="tabular">{value}</span>
    </div>
  )
}

function AdjustmentRow({
  label,
  value,
  currency,
  onChange,
}: {
  label: string
  value: number
  currency: CurrencyCode
  onChange: (value: number) => void
}) {
  return (
    <label className="flex items-center justify-between gap-3">
      <span className="text-text-muted text-sm">{label}</span>
      <MoneyInput
        value={value}
        currency={currency}
        onChange={onChange}
        aria-label={label}
        className="w-32"
      />
    </label>
  )
}

function ItemRow({
  item,
  currency,
  onChange,
  onRemove,
}: {
  item: ReceiptItem
  currency: CurrencyCode
  onChange: (patch: Partial<ReceiptItem>) => void
  onRemove: () => void
}) {
  const uncertain = item.confidence < LOW_CONFIDENCE

  return (
    <div
      className={cx('rounded-panel bg-surface border p-3', uncertain ? '' : 'border-border')}
      // The amber outline is derived from the warning token rather than a
      // separate colour, so an uncertain row and its caption always agree.
      style={
        uncertain
          ? { borderColor: 'color-mix(in oklch, var(--warning) 45%, transparent)' }
          : undefined
      }
    >
      <div className="flex items-center gap-2">
        <TextInput
          value={item.name}
          placeholder="Item name"
          aria-label="Item name"
          onChange={(e) => onChange({ name: e.target.value })}
        />
        <Button
          size="sm"
          variant="danger"
          onClick={onRemove}
          aria-label={`Remove ${item.name || 'item'}`}
          className="shrink-0 px-2"
        >
          <TrashGlyph />
        </Button>
      </div>

      <div className="mt-2 flex items-center gap-2">
        <div className="flex items-center gap-1">
          <Stepper
            label="Decrease quantity"
            onClick={() => onChange({ qty: Math.max(1, item.qty - 1) })}
          >
            −
          </Stepper>
          <span className="text-text tabular w-8 text-center text-sm">{item.qty}</span>
          <Stepper label="Increase quantity" onClick={() => onChange({ qty: item.qty + 1 })}>
            +
          </Stepper>
        </div>

        <span className="text-text-subtle text-xs">×</span>
        <MoneyInput
          value={item.unitPrice}
          currency={currency}
          onChange={(unitPrice) => onChange({ unitPrice })}
          aria-label="Unit price"
          className="min-w-0 flex-1"
        />
        <span className="text-text tabular w-24 shrink-0 text-right text-sm font-medium">
          {formatMoney(itemTotal(item), currency)}
        </span>
      </div>

      {uncertain ? (
        <p className="text-warning mt-2 text-[11px]">
          Low confidence ({Math.round(item.confidence)}%) — double-check this row.
        </p>
      ) : null}
    </div>
  )
}

function Stepper({
  children,
  label,
  onClick,
}: {
  children: string
  label: string
  onClick: () => void
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="bg-surface-2 text-text hover:bg-surface-3 h-11 w-9 rounded-lg text-lg leading-none transition-colors"
    >
      {children}
    </button>
  )
}

function TrashGlyph() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-5 w-5"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />
    </svg>
  )
}
