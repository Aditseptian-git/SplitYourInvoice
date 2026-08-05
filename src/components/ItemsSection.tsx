import type { Adjustments, Bill, Person, ReceiptItem } from '../types'
import { newId } from '../types'
import { CURRENCY_CODES, currencyOf, formatMoney, type CurrencyCode } from '../lib/money'
import { adjustmentsTotal, billItemsTotal, itemTotal } from '../lib/split'
import { initialsOf, personStyle } from '../lib/people'
import { cx } from '../lib/cx'
import { MoneyInput } from './MoneyInput'
import { Button, Card, Notice, SectionTitle, TextButton, TextInput } from './ui'
import { PencilIcon, TrashIcon } from './icons'

/** Below this, Tesseract was guessing; the row gets flagged for review. */
const LOW_CONFIDENCE = 75

interface Props {
  bill: Bill
  editing: boolean
  onEditingChange: (editing: boolean) => void
  onItemsChange: (items: ReceiptItem[]) => void
  onAdjustmentsChange: (adjustments: Adjustments) => void
  onCurrencyChange: (currency: CurrencyCode) => void
}

export function ItemsSection({
  bill,
  editing,
  onEditingChange,
  onItemsChange,
  onAdjustmentsChange,
  onCurrencyChange,
}: Props) {
  const { currency, items, adjustments, people, splitMode } = bill

  const itemsSubtotal = billItemsTotal(items)
  const tip = Math.round((itemsSubtotal * adjustments.tipPercent) / 100)
  const grandTotal = itemsSubtotal + adjustmentsTotal(adjustments, itemsSubtotal)

  const subtotalGap =
    bill.parsedSubtotal !== null && items.length > 0 ? bill.parsedSubtotal - itemsSubtotal : 0
  const lowConfidenceCount = items.filter((i) => i.confidence < LOW_CONFIDENCE).length
  // Chips only earn their space once a per-item split is actually being made.
  const showChips = !editing && splitMode === 'items' && people.length >= 2

  function update(id: string, patch: Partial<ReceiptItem>) {
    onItemsChange(items.map((item) => (item.id === id ? { ...item, ...patch } : item)))
  }

  function add() {
    onItemsChange([
      ...items,
      { id: newId(), name: '', qty: 1, unitPrice: 0, confidence: 100, assignedTo: [] },
    ])
  }

  function toggleAssignee(itemId: string, personId: string) {
    onItemsChange(
      items.map((item) => {
        if (item.id !== itemId) return item
        const has = item.assignedTo.includes(personId)
        return {
          ...item,
          assignedTo: has
            ? item.assignedTo.filter((p) => p !== personId)
            : [...item.assignedTo, personId],
        }
      }),
    )
  }

  function toggleEveryone(itemId: string) {
    const everyone = people.map((p) => p.id)
    onItemsChange(
      items.map((item) =>
        item.id === itemId
          ? { ...item, assignedTo: item.assignedTo.length === everyone.length ? [] : everyone }
          : item,
      ),
    )
  }

  return (
    <Card className="space-y-3">
      <SectionTitle
        action={
          <TextButton className="-mr-2.5" onClick={() => onEditingChange(!editing)}>
            <PencilIcon className="size-3.5" />
            {editing ? 'Done editing' : 'Edit items'}
          </TextButton>
        }
      >
        Items
      </SectionTitle>

      {lowConfidenceCount > 0 && !editing ? (
        <Notice tone="warn">
          {lowConfidenceCount} row{lowConfidenceCount === 1 ? ' is' : 's are'} marked amber — the
          engine was unsure. Worth a quick check.
        </Notice>
      ) : null}

      {items.length === 0 ? (
        <p className="text-text-subtle py-2 text-sm">No items yet. Add them by hand below.</p>
      ) : editing ? (
        <ul className="space-y-2">
          {items.map((item) => (
            <li key={item.id}>
              <EditableRow
                item={item}
                currency={currency}
                onChange={(patch) => update(item.id, patch)}
                onRemove={() => onItemsChange(items.filter((i) => i.id !== item.id))}
              />
            </li>
          ))}
        </ul>
      ) : (
        <ul className="divide-border divide-y">
          {items.map((item) => (
            <li key={item.id} className="py-2.5 first:pt-0.5">
              <ReadRow
                item={item}
                currency={currency}
                people={showChips ? people : []}
                onToggle={(personId) => toggleAssignee(item.id, personId)}
                onToggleEveryone={() => toggleEveryone(item.id)}
              />
            </li>
          ))}
        </ul>
      )}

      {editing ? (
        <>
          <Button className="w-full" onClick={add}>
            + Add item
          </Button>

          <label className="flex items-center justify-between gap-3 pt-1">
            <span className="text-text-muted text-sm">Currency</span>
            <select
              value={currency}
              onChange={(e) => onCurrencyChange(e.target.value as CurrencyCode)}
              className="border-border bg-surface-2 text-text rounded-control min-h-11 border px-3 text-sm"
            >
              {CURRENCY_CODES.map((code) => (
                <option key={code} value={code}>
                  {code} {currencyOf(code).symbol}
                </option>
              ))}
            </select>
          </label>

          <div className="border-border space-y-3 border-t pt-3">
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
            <div className="flex items-center justify-between gap-3">
              <span className="text-text-muted text-sm">Tip</span>
              <div className="flex items-center gap-1">
                {[0, 5, 10, 15].map((percent) => (
                  <button
                    key={percent}
                    type="button"
                    aria-pressed={adjustments.tipPercent === percent}
                    onClick={() => onAdjustmentsChange({ ...adjustments, tipPercent: percent })}
                    className={cx(
                      'min-h-10 min-w-11 rounded-full px-2 text-xs font-medium transition-colors',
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
          </div>
        </>
      ) : null}

      {subtotalGap !== 0 ? (
        <Notice tone="warn">
          The receipt says the subtotal is {formatMoney(bill.parsedSubtotal!, currency)}, but the
          items add up to {formatMoney(itemsSubtotal, currency)} — a gap of{' '}
          {formatMoney(Math.abs(subtotalGap), currency)}. Something was probably misread.
        </Notice>
      ) : null}

      <div className="border-border space-y-1.5 border-t pt-3">
        <TotalLine label="Subtotal" value={formatMoney(itemsSubtotal, currency)} />
        {adjustments.tax !== 0 ? (
          <TotalLine label="Tax" value={formatMoney(adjustments.tax, currency)} />
        ) : null}
        {adjustments.service !== 0 ? (
          <TotalLine label="Service" value={formatMoney(adjustments.service, currency)} />
        ) : null}
        {tip !== 0 ? (
          <TotalLine label={`Tip ${adjustments.tipPercent}%`} value={formatMoney(tip, currency)} />
        ) : null}
        {adjustments.discount !== 0 ? (
          <TotalLine label="Discount" value={`-${formatMoney(adjustments.discount, currency)}`} />
        ) : null}
        {adjustments.rounding !== 0 ? (
          <TotalLine label="Rounding" value={formatMoney(adjustments.rounding, currency)} />
        ) : null}
        <div className="text-text flex items-baseline justify-between pt-1 text-[15px] font-semibold">
          <span>Total</span>
          <span className="tabular">{formatMoney(grandTotal, currency)}</span>
        </div>
      </div>
    </Card>
  )
}

function TotalLine({ label, value }: { label: string; value: string }) {
  return (
    <div className="text-text-muted flex items-baseline justify-between text-sm">
      <span>{label}</span>
      <span className="tabular">{value}</span>
    </div>
  )
}

function ReadRow({
  item,
  currency,
  people,
  onToggle,
  onToggleEveryone,
}: {
  item: ReceiptItem
  currency: CurrencyCode
  people: Person[]
  onToggle: (personId: string) => void
  onToggleEveryone: () => void
}) {
  const uncertain = item.confidence < LOW_CONFIDENCE
  const unassigned = people.length > 0 && item.assignedTo.length === 0

  return (
    <div>
      <div className="flex items-baseline gap-3">
        <span className={cx('min-w-0 flex-1 truncate text-sm', uncertain ? 'text-warning' : 'text-text')}>
          {item.name || 'Unnamed item'}
        </span>
        <span className="text-text-subtle tabular shrink-0 text-xs">{item.qty} x</span>
        <span className="text-text tabular w-20 shrink-0 text-right text-sm font-medium">
          {formatMoney(itemTotal(item), currency)}
        </span>
      </div>

      {people.length > 0 ? (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {people.map((person) => {
            const active = item.assignedTo.includes(person.id)
            return (
              <button
                key={person.id}
                type="button"
                aria-pressed={active}
                aria-label={`${active ? 'Remove' : 'Add'} ${person.name}`}
                style={personStyle(person.colorIndex)}
                onClick={() => onToggle(person.id)}
                className={cx(
                  'min-h-8 rounded-full border px-2.5 text-[11px] font-semibold transition-colors',
                  active
                    ? 'person-solid'
                    : 'border-border bg-surface-2 text-text-subtle hover:bg-surface-3',
                )}
              >
                {initialsOf(person.name)}
              </button>
            )
          })}
          <button
            type="button"
            onClick={onToggleEveryone}
            className="border-border-strong text-text-subtle hover:text-text-muted min-h-8 rounded-full border border-dashed px-2.5 text-[11px] transition-colors"
          >
            All
          </button>
          {unassigned ? <span className="text-warning self-center text-[11px]">unassigned</span> : null}
        </div>
      ) : null}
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

function EditableRow({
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
      className={cx('rounded-control bg-surface-2/60 border p-2.5', uncertain ? '' : 'border-border')}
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
          className="bg-surface"
          onChange={(e) => onChange({ name: e.target.value })}
        />
        <Button
          size="sm"
          variant="danger"
          onClick={onRemove}
          aria-label={`Remove ${item.name || 'item'}`}
          className="shrink-0 px-2"
        >
          <TrashIcon className="size-5" />
        </Button>
      </div>

      <div className="mt-2 flex items-center gap-2">
        <div className="flex items-center gap-1">
          <Stepper label="Decrease quantity" onClick={() => onChange({ qty: Math.max(1, item.qty - 1) })}>
            −
          </Stepper>
          <span className="text-text tabular w-7 text-center text-sm">{item.qty}</span>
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
          className="bg-surface min-w-0 flex-1"
        />
        <span className="text-text tabular w-20 shrink-0 text-right text-sm font-medium">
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
      className="bg-surface text-text hover:bg-surface-3 border-border h-11 w-9 rounded-lg border text-lg leading-none transition-colors"
    >
      {children}
    </button>
  )
}
