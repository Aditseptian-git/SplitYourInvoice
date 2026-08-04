import { useCallback, useEffect, useMemo, useState } from 'react'
import { emptyBill, type Adjustments, type Bill, type Person, type ReceiptItem, type Step } from './types'
import type { CurrencyCode } from './lib/money'
import type { ParsedReceipt } from './lib/parseReceipt'
import { preloadOcr } from './lib/ocr'
import { clearBill, loadBill, saveBill } from './lib/storage'
import { STEP_ORDER } from './lib/steps'
import { StepIndicator } from './components/StepIndicator'
import { ScanStep } from './components/ScanStep'
import { ItemsStep } from './components/ItemsStep'
import { AssignStep } from './components/AssignStep'
import { SummaryStep } from './components/SummaryStep'
import { Button } from './components/ui'

export default function App() {
  const [bill, setBill] = useState<Bill>(emptyBill)
  const [step, setStep] = useState<Step>('scan')
  const [restored, setRestored] = useState<Bill | null>(null)
  const [hydrated, setHydrated] = useState(false)

  useEffect(() => {
    const saved = loadBill()
    if (saved && (saved.items.length > 0 || saved.people.length > 0)) setRestored(saved)
    setHydrated(true)
    // Start fetching the WASM core now so the first scan is not the slow one.
    preloadOcr()
  }, [])

  useEffect(() => {
    if (!hydrated) return
    if (bill.items.length === 0 && bill.people.length === 0) return
    saveBill(bill)
  }, [bill, hydrated])

  const patch = useCallback((changes: Partial<Bill>) => {
    setBill((current) => ({ ...current, ...changes, updatedAt: Date.now() }))
  }, [])

  const handleScanned = useCallback(
    (parsed: ParsedReceipt, rawText: string) => {
      setRestored(null)
      setBill((current) => ({
        ...current,
        currency: parsed.currency,
        items: parsed.items,
        adjustments: parsed.adjustments,
        parsedSubtotal: parsed.subtotal,
        parsedTotal: parsed.total,
        rawText,
        updatedAt: Date.now(),
      }))
      setStep('items')
    },
    [],
  )

  const handleReset = useCallback(() => {
    clearBill()
    setBill(emptyBill())
    setRestored(null)
    setStep('scan')
  }, [])

  const unassignedCount = useMemo(
    () => bill.items.filter((item) => item.assignedTo.length === 0).length,
    [bill.items],
  )

  const stepIndex = STEP_ORDER.indexOf(step)

  const furthest: Step = useMemo(() => {
    const unlocked =
      bill.items.length === 0
        ? 'scan'
        : bill.people.length < 2
          ? 'items'
          : unassignedCount > 0
            ? 'assign'
            : 'summary'
    // Never mark the step the user is standing on as out of reach; they can get
    // here by choosing manual entry before any items exist.
    return STEP_ORDER[Math.max(STEP_ORDER.indexOf(unlocked), stepIndex)]
  }, [bill.items.length, bill.people.length, unassignedCount, stepIndex])

  const next = useMemo(() => {
    switch (step) {
      case 'scan':
        return {
          label: 'Review items',
          disabled: bill.items.length === 0,
          hint: bill.items.length === 0 ? 'Scan a receipt first' : null,
          go: () => setStep('items'),
        }
      case 'items':
        return {
          label: 'Add people',
          disabled: bill.items.length === 0,
          hint: bill.items.length === 0 ? 'Add at least one item' : null,
          go: () => setStep('assign'),
        }
      case 'assign':
        return {
          label: 'See the split',
          disabled: bill.people.length < 2 || unassignedCount > 0,
          hint:
            bill.people.length < 2
              ? 'Add at least two people'
              : unassignedCount > 0
                ? `${unassignedCount} item${unassignedCount === 1 ? '' : 's'} unassigned`
                : null,
          go: () => setStep('summary'),
        }
      default:
        return null
    }
  }, [step, bill.items.length, bill.people.length, unassignedCount])

  return (
    <div className="mx-auto flex min-h-full max-w-lg flex-col">
      <header className="pt-safe border-border bg-bg/90 sticky top-0 z-10 border-b px-4 pb-3 backdrop-blur">
        <div className="mb-2.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            {stepIndex > 0 ? (
              <button
                type="button"
                aria-label="Go back"
                onClick={() => setStep(STEP_ORDER[stepIndex - 1])}
                className="text-text-muted hover:text-text hover:bg-surface-2 -ml-2 flex size-9 items-center justify-center rounded-lg transition-colors"
              >
                <svg
                  viewBox="0 0 24 24"
                  className="h-5 w-5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M15 5l-7 7 7 7" />
                </svg>
              </button>
            ) : null}
            <h1 className="text-text text-base font-semibold tracking-tight">Scan &amp; Split</h1>
          </div>
          {bill.items.length > 0 ? (
            <Button size="sm" variant="ghost" className="-mr-2 px-2 text-xs" onClick={handleReset}>
              Reset
            </Button>
          ) : null}
        </div>
        <StepIndicator current={step} furthest={furthest} onJump={setStep} />
      </header>

      <main className="flex-1 px-4 py-4">
        {step === 'scan' ? (
          <ScanStep
            onScanned={handleScanned}
            hasExistingBill={restored !== null}
            onResume={() => {
              if (!restored) return
              setBill(restored)
              setRestored(null)
              setStep('items')
            }}
            onManualEntry={() => setStep('items')}
          />
        ) : null}

        {step === 'items' ? (
          <ItemsStep
            bill={bill}
            onItemsChange={(items: ReceiptItem[]) => patch({ items })}
            onAdjustmentsChange={(adjustments: Adjustments) => patch({ adjustments })}
            onCurrencyChange={(currency: CurrencyCode) => patch({ currency })}
          />
        ) : null}

        {step === 'assign' ? (
          <AssignStep
            bill={bill}
            onPeopleChange={(people: Person[]) => patch({ people })}
            onItemsChange={(items: ReceiptItem[]) => patch({ items })}
          />
        ) : null}

        {step === 'summary' ? <SummaryStep bill={bill} onReset={handleReset} /> : null}
      </main>

      {next ? (
        <div className="pb-safe border-border bg-bg/90 sticky bottom-0 border-t px-4 pt-3 backdrop-blur">
          {next.hint ? (
            <p className="text-text-subtle mb-2 text-center text-xs">{next.hint}</p>
          ) : null}
          <Button variant="primary" className="w-full" disabled={next.disabled} onClick={next.go}>
            {next.label}
          </Button>
        </div>
      ) : null}
    </div>
  )
}
