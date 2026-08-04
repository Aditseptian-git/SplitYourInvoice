import { useMemo, useState } from 'react'
import type { Adjustments, Bill, Person, ReceiptItem, SplitMode } from '../types'
import type { CurrencyCode } from '../lib/money'
import { formatMoney } from '../lib/money'
import { computeSplit, type SplitResult } from '../lib/split'
import { formatBillDate, merchantEmoji, merchantLabel } from '../lib/merchant'
import { Button, Card, TextButton, TextInput } from './ui'
import { ChevronLeftIcon, PencilIcon, ShareIcon, TrashIcon } from './icons'
import { ItemsSection } from './ItemsSection'
import { MembersSection } from './MembersSection'

interface Props {
  bill: Bill
  onBack: () => void
  onPatch: (changes: Partial<Bill>) => void
  onDelete: () => void
}

function buildText(bill: Bill, split: SplitResult): string {
  const { currency } = bill
  const lines: string[] = [merchantLabel(bill.merchant), '']

  for (const share of split.shares) {
    lines.push(`${share.person.name}: ${formatMoney(share.total, currency)}`)
    if (bill.splitMode === 'items') {
      for (const entry of share.items) {
        const label =
          entry.sharedWith > 1
            ? `${entry.item.name} (1/${entry.sharedWith})`
            : entry.item.name || 'Item'
        const qty = entry.item.qty > 1 ? `${entry.item.qty}x ` : ''
        lines.push(`  - ${qty}${label}: ${formatMoney(entry.amount, currency)}`)
      }
    }
    const extras = share.tax + share.service + share.tip + share.rounding - share.discount
    if (extras !== 0) lines.push(`  - tax, service & co: ${formatMoney(extras, currency)}`)
    lines.push('')
  }

  lines.push(`Total: ${formatMoney(split.grandTotal, currency)}`)
  return lines.join('\n')
}

const CAN_SHARE = typeof navigator !== 'undefined' && 'share' in navigator

export function SplitScreen({ bill, onBack, onPatch, onDelete }: Props) {
  const [editingItems, setEditingItems] = useState(false)
  const [editingMerchant, setEditingMerchant] = useState(false)
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const [copied, setCopied] = useState(false)

  const split = useMemo(() => computeSplit(bill), [bill])
  const text = useMemo(() => buildText(bill, split), [bill, split])

  const ready = bill.people.length >= 2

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
    <div className="flex min-h-full flex-col">
      <header className="pt-safe bg-bg/85 sticky top-0 z-10 px-4 pb-2 backdrop-blur">
        <div className="flex items-center gap-2 py-2">
          <button
            type="button"
            aria-label="Back"
            onClick={onBack}
            className="text-text hover:bg-surface-2 -ml-2 flex size-10 items-center justify-center rounded-full transition-colors"
          >
            <ChevronLeftIcon className="size-5" />
          </button>
          <h1 className="text-text flex-1 text-center text-[15px] font-semibold">
            Recognized Items
          </h1>
          <button
            type="button"
            aria-label="Delete bill"
            onClick={() => setConfirmingDelete(true)}
            className="text-text-muted hover:bg-surface-2 hover:text-danger -mr-2 flex size-10 items-center justify-center rounded-full transition-colors"
          >
            <TrashIcon className="size-5" />
          </button>
        </div>
      </header>

      <main className="flex-1 space-y-3 px-4 pb-4">
        {confirmingDelete ? (
          <Card className="space-y-3">
            <p className="text-text text-sm font-medium">Delete this bill?</p>
            <p className="text-text-muted text-sm">
              The scan and everything split off it will be gone for good.
            </p>
            <div className="flex gap-2">
              <Button className="flex-1" onClick={() => setConfirmingDelete(false)}>
                Keep it
              </Button>
              <Button variant="primary" className="flex-1" onClick={onDelete}>
                Delete
              </Button>
            </div>
          </Card>
        ) : null}

        <Card className="text-center">
          <span aria-hidden="true" className="text-2xl">
            {merchantEmoji(bill.merchant)}
          </span>
          {editingMerchant ? (
            <div className="mt-2 flex gap-2">
              <TextInput
                value={bill.merchant}
                autoFocus
                placeholder="Where was this?"
                aria-label="Merchant name"
                onChange={(e) => onPatch({ merchant: e.target.value })}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') setEditingMerchant(false)
                }}
              />
              <Button variant="primary" className="shrink-0 px-4" onClick={() => setEditingMerchant(false)}>
                Done
              </Button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setEditingMerchant(true)}
              className="mt-1 flex w-full items-center justify-center gap-1.5"
            >
              <span className="text-text text-lg font-semibold">{merchantLabel(bill.merchant)}</span>
              <PencilIcon className="text-text-subtle size-3.5" />
            </button>
          )}
          <p className="text-text-subtle mt-0.5 text-xs">
            Scanned on {formatBillDate(bill.createdAt)}
          </p>
        </Card>

        <ItemsSection
          bill={bill}
          editing={editingItems}
          onEditingChange={setEditingItems}
          onItemsChange={(items: ReceiptItem[]) => onPatch({ items })}
          onAdjustmentsChange={(adjustments: Adjustments) => onPatch({ adjustments })}
          onCurrencyChange={(currency: CurrencyCode) => onPatch({ currency })}
        />

        <MembersSection
          bill={bill}
          split={split}
          onPeopleChange={(people: Person[]) => onPatch({ people })}
          onItemsChange={(items: ReceiptItem[]) => onPatch({ items })}
          onSplitModeChange={(splitMode: SplitMode) => onPatch({ splitMode })}
        />

        {bill.rawText ? <RawText text={bill.rawText} /> : null}
      </main>

      <div className="pb-safe bg-bg/85 sticky bottom-0 space-y-2 px-4 pt-2 pb-3 backdrop-blur">
        <Button variant="primary" size="lg" className="w-full" disabled={!ready} onClick={share}>
          <ShareIcon className="size-4.5" />
          {copied ? 'Copied to clipboard' : ready ? 'Send to members' : 'Add members to split'}
        </Button>
        <button
          type="button"
          onClick={() => onPatch({ settled: !bill.settled })}
          className="text-text-subtle hover:text-text-muted min-h-10 w-full text-[13px] transition-colors"
        >
          {bill.settled ? 'Reopen this bill' : 'Mark as settled'}
        </button>
      </div>
    </div>
  )
}

function RawText({ text }: { text: string }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="pt-1 text-center">
      <TextButton onClick={() => setOpen((v) => !v)} className="mx-auto">
        {open ? 'Hide' : 'Show'} what the scanner read
      </TextButton>
      {open ? (
        <pre className="border-border bg-surface text-text-muted rounded-control mt-2 max-h-64 overflow-auto border p-3 text-left font-mono text-[11px] leading-relaxed whitespace-pre-wrap">
          {text}
        </pre>
      ) : null}
    </div>
  )
}
