import { useMemo, useState } from 'react'
import type { Bill } from '../types'
import { formatMoney } from '../lib/money'
import { initialsOf, personStyle } from '../lib/people'
import { computeSplit, type SplitResult } from '../lib/split'
import { Button, Card, Notice, SectionTitle } from './ui'

interface Props {
  bill: Bill
  onReset: () => void
}

function buildText(bill: Bill, split: SplitResult): string {
  const { currency } = bill
  const lines: string[] = ['Bill split', '']

  for (const share of split.shares) {
    lines.push(`${share.person.name}: ${formatMoney(share.total, currency)}`)
    for (const entry of share.items) {
      const label =
        entry.sharedWith > 1
          ? `${entry.item.name} (1/${entry.sharedWith})`
          : entry.item.name || 'Item'
      const qty = entry.item.qty > 1 ? `${entry.item.qty}x ` : ''
      lines.push(`  - ${qty}${label}: ${formatMoney(entry.amount, currency)}`)
    }
    const extras = share.tax + share.service + share.tip + share.rounding - share.discount
    if (extras !== 0) lines.push(`  - tax, service & co: ${formatMoney(extras, currency)}`)
    lines.push('')
  }

  lines.push(`Total: ${formatMoney(split.grandTotal, currency)}`)
  return lines.join('\n')
}

const CAN_SHARE = typeof navigator !== 'undefined' && 'share' in navigator

export function SummaryStep({ bill, onReset }: Props) {
  const [copied, setCopied] = useState(false)
  const split = useMemo(() => computeSplit(bill), [bill])
  const text = useMemo(() => buildText(bill, split), [bill, split])
  const { currency } = bill

  async function share() {
    if (CAN_SHARE) {
      try {
        await navigator.share({ text })
        return
      } catch {
        // The user dismissed the sheet, or the browser refused; fall back.
      }
    }
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      setCopied(false)
    }
  }

  return (
    <div className="space-y-5">
      {split.unassigned.length > 0 ? (
        <Notice tone="warn">
          {split.unassigned.length} unassigned item
          {split.unassigned.length === 1 ? '' : 's'} worth{' '}
          {formatMoney(split.unassignedTotal, currency)} are left out of this split.
        </Notice>
      ) : null}

      <div>
        <SectionTitle hint={`${split.shares.length} people`}>Everyone owes</SectionTitle>
        <ul className="space-y-2">
          {split.shares.map((share) => {
            const extras = share.tax + share.service + share.tip + share.rounding - share.discount
            return (
              <li key={share.person.id}>
                <Card>
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        style={personStyle(share.person.colorIndex)}
                        className="person-solid flex size-9 shrink-0 items-center justify-center rounded-lg text-xs font-semibold"
                      >
                        {initialsOf(share.person.name)}
                      </span>
                      <span className="text-text truncate font-medium">{share.person.name}</span>
                    </div>
                    <span className="text-text tabular shrink-0 text-lg font-semibold">
                      {formatMoney(share.total, currency)}
                    </span>
                  </div>

                  {share.items.length > 0 ? (
                    <ul className="border-border mt-3 space-y-1 border-t pt-3">
                      {share.items.map((entry) => (
                        <li
                          key={entry.item.id}
                          className="text-text-muted flex items-baseline justify-between gap-3 text-xs"
                        >
                          <span className="truncate">
                            {entry.item.qty > 1 ? `${entry.item.qty}× ` : ''}
                            {entry.item.name || 'Item'}
                            {entry.sharedWith > 1 ? (
                              <span className="text-text-subtle"> · 1/{entry.sharedWith}</span>
                            ) : null}
                          </span>
                          <span className="tabular shrink-0">
                            {formatMoney(entry.amount, currency)}
                          </span>
                        </li>
                      ))}
                      {extras !== 0 ? (
                        <li className="text-text-subtle flex items-baseline justify-between gap-3 text-xs">
                          <span>Tax, service &amp; co</span>
                          <span className="tabular">{formatMoney(extras, currency)}</span>
                        </li>
                      ) : null}
                    </ul>
                  ) : (
                    <p className="text-text-subtle mt-2 text-xs">Nothing assigned yet.</p>
                  )}
                </Card>
              </li>
            )
          })}
        </ul>
      </div>

      <Card className="space-y-1.5">
        <Line label="Items" value={formatMoney(split.itemsSubtotal, currency)} />
        {split.tax !== 0 ? <Line label="Tax" value={formatMoney(split.tax, currency)} /> : null}
        {split.service !== 0 ? (
          <Line label="Service" value={formatMoney(split.service, currency)} />
        ) : null}
        {split.tip !== 0 ? (
          <Line label={`Tip ${bill.adjustments.tipPercent}%`} value={formatMoney(split.tip, currency)} />
        ) : null}
        {split.discount !== 0 ? (
          <Line label="Discount" value={`-${formatMoney(split.discount, currency)}`} />
        ) : null}
        {split.rounding !== 0 ? (
          <Line label="Rounding" value={formatMoney(split.rounding, currency)} />
        ) : null}
        <div className="border-border flex items-baseline justify-between border-t pt-2 text-base font-semibold">
          <span>Total</span>
          <span className="tabular">{formatMoney(split.grandTotal, currency)}</span>
        </div>
      </Card>

      <div className="space-y-2">
        <Button variant="primary" className="w-full" onClick={share}>
          {copied ? 'Copied to clipboard' : CAN_SHARE ? 'Share split' : 'Copy split'}
        </Button>
        <Button className="w-full" onClick={onReset}>
          Start a new bill
        </Button>
      </div>
    </div>
  )
}

function Line({ label, value }: { label: string; value: string }) {
  return (
    <div className="text-text-muted flex items-baseline justify-between text-sm">
      <span>{label}</span>
      <span className="tabular">{value}</span>
    </div>
  )
}
