import type { Bill } from '../types'
import { formatMoney } from '../lib/money'
import { formatBillDate, greeting, merchantEmoji, merchantLabel } from '../lib/merchant'
import { computeSplit } from '../lib/split'
import { Avatar, Button, Card, EmojiBadge, SectionTitle } from './ui'
import { ChevronRightIcon, ScanIcon } from './icons'

/** Beyond this the stack of faces stops and turns into a count. */
const AVATARS_SHOWN = 3

interface Props {
  bills: Bill[]
  onOpen: (id: string) => void
  onScan: () => void
}

export function HomeScreen({ bills, onOpen, onScan }: Props) {
  const active = bills.filter((bill) => !bill.settled)
  const recent = bills.filter((bill) => bill.settled)

  return (
    <div className="flex min-h-full flex-col">
      <header className="pt-safe px-4 pt-2 pb-4">
        <h1 className="text-text text-xl font-semibold tracking-tight">
          {greeting()} <span aria-hidden="true">👋</span>
        </h1>
        <p className="text-text-muted mt-0.5 text-sm">Ready to settle some bills?</p>
      </header>

      <main className="flex-1 space-y-6 px-4">
        {bills.length === 0 ? (
          <Card className="flex flex-col items-center gap-3 py-10 text-center">
            <EmojiBadge emoji="🧾" />
            <div>
              <p className="text-text text-sm font-medium">No bills yet</p>
              <p className="text-text-muted mt-0.5 text-sm">
                Scan a receipt and we will pull out the items for you.
              </p>
            </div>
            <Button variant="primary" onClick={onScan}>
              <ScanIcon className="size-4.5" />
              Scan a receipt
            </Button>
          </Card>
        ) : null}

        {active.length > 0 ? (
          <section>
            <SectionTitle>Active bills</SectionTitle>
            {/* Edge-to-edge scroller: the padding is negated so cards can bleed
                past the page gutter and hint that the row keeps going. */}
            <div className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-1">
              {active.map((bill) => (
                <ActiveBillCard key={bill.id} bill={bill} onOpen={() => onOpen(bill.id)} />
              ))}
            </div>
          </section>
        ) : null}

        {recent.length > 0 ? (
          <section>
            <SectionTitle>Recent activity</SectionTitle>
            <Card className="p-1.5">
              <ul className="divide-border divide-y">
                {recent.map((bill) => (
                  <li key={bill.id}>
                    <RecentRow bill={bill} onOpen={() => onOpen(bill.id)} />
                  </li>
                ))}
              </ul>
            </Card>
          </section>
        ) : null}
      </main>
    </div>
  )
}

function billTotal(bill: Bill): string {
  return formatMoney(computeSplit(bill).grandTotal, bill.currency)
}

function ActiveBillCard({ bill, onOpen }: { bill: Bill; onOpen: () => void }) {
  const extra = bill.people.length - AVATARS_SHOWN

  return (
    <button
      type="button"
      onClick={onOpen}
      className="rounded-panel bg-surface shadow-panel hover:bg-surface-2 w-60 shrink-0 snap-start p-4 text-left transition-colors"
    >
      <div className="flex items-center gap-3">
        <EmojiBadge emoji={merchantEmoji(bill.merchant)} size="sm" />
        <div className="min-w-0 flex-1">
          <p className="text-text truncate text-sm font-medium">{merchantLabel(bill.merchant)}</p>
          <p className="text-text-subtle text-xs">{formatBillDate(bill.createdAt)}</p>
        </div>
      </div>

      <div className="mt-4 flex items-end justify-between gap-2">
        <div className="flex items-center">
          {bill.people.slice(0, AVATARS_SHOWN).map((person) => (
            <span key={person.id} className="ring-surface -mr-2 rounded-full ring-2 last:mr-0">
              <Avatar name={person.name} colorIndex={person.colorIndex} size="sm" />
            </span>
          ))}
          {extra > 0 ? (
            <span className="bg-surface-2 text-text-muted ring-surface ml-1 flex size-7 items-center justify-center rounded-full text-[10px] font-semibold ring-2">
              {extra}+
            </span>
          ) : null}
          {bill.people.length === 0 ? (
            <span className="text-text-subtle text-xs">No members yet</span>
          ) : null}
        </div>
        <span className="text-text tabular shrink-0 text-sm font-semibold">{billTotal(bill)}</span>
      </div>
    </button>
  )
}

function RecentRow({ bill, onOpen }: { bill: Bill; onOpen: () => void }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className="hover:bg-surface-2 flex w-full items-center gap-3 rounded-2xl px-2.5 py-2.5 text-left transition-colors"
    >
      <EmojiBadge emoji={merchantEmoji(bill.merchant)} size="sm" />
      <div className="min-w-0 flex-1">
        <p className="text-text truncate text-sm font-medium">{merchantLabel(bill.merchant)}</p>
        <p className="text-text-subtle text-xs">{formatBillDate(bill.createdAt)}</p>
      </div>
      <span className="text-text tabular shrink-0 text-sm font-semibold">{billTotal(bill)}</span>
      <ChevronRightIcon className="text-text-subtle size-4 shrink-0" />
    </button>
  )
}
