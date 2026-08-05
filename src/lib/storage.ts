import { emptyAdjustments, emptyBill, newId, type Bill, type SplitMode } from '../types'
import { createExampleBill, EXAMPLE_BILL_ID } from './exampleBill'
import { CURRENCIES, type CurrencyCode } from './money'

const KEY = 'scan-split:bills:v2'
/** Single-bill store used before Home and history existed. */
const LEGACY_KEY = 'scan-split:bill:v1'

/** Old bills are worth keeping, but not without bound. */
const MAX_BILLS = 50

/**
 * Bills survive a refresh or an accidental back-swipe. Anything malformed is
 * discarded on read rather than crashing the app on load.
 */
export function loadBills(): Bill[] {
  const stored = read(KEY)
  if (stored.length > 0) return withExample(stored)

  // A bill saved by the previous version still deserves to show up once.
  const legacy = read(LEGACY_KEY)
  if (legacy.length > 0) {
    saveBills(legacy)
    try {
      localStorage.removeItem(LEGACY_KEY)
    } catch {
      /* Nothing to do. */
    }
  }
  return withExample(legacy)
}

/**
 * The worked example is a permanent fixture: edits to it stick, but deleting it
 * only clears it for the session and it is back on the next load. Appended, so
 * it never outranks a bill the user actually made.
 */
function withExample(bills: Bill[]): Bill[] {
  if (bills.some((bill) => bill.id === EXAMPLE_BILL_ID)) return bills
  return [...bills, createExampleBill()]
}

function read(key: string): Bill[] {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return []
    const parsed = JSON.parse(raw) as unknown
    const list = Array.isArray(parsed) ? parsed : [parsed]
    return list.flatMap((entry) => {
      const bill = sanitize(entry)
      return bill ? [bill] : []
    })
  } catch {
    return []
  }
}

export function saveBills(bills: Bill[]): void {
  try {
    const trimmed = [...bills]
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .slice(0, MAX_BILLS)
    localStorage.setItem(KEY, JSON.stringify(trimmed))
  } catch {
    /* Private mode or a full quota; the bills just will not persist. */
  }
}

export function clearBills(): void {
  try {
    localStorage.removeItem(KEY)
    localStorage.removeItem(LEGACY_KEY)
  } catch {
    /* Nothing to do. */
  }
}

function num(value: unknown, fallback = 0): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback
}

function str(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback
}

function sanitize(input: unknown): Bill | null {
  if (!input || typeof input !== 'object') return null
  const raw = input as Record<string, unknown>
  const base = emptyBill()

  const currency = str(raw.currency) as CurrencyCode
  const people = Array.isArray(raw.people)
    ? raw.people.flatMap((entry) => {
        if (!entry || typeof entry !== 'object') return []
        const p = entry as Record<string, unknown>
        if (!p.id) return []
        return [{ id: str(p.id), name: str(p.name), colorIndex: num(p.colorIndex) }]
      })
    : []
  const personIds = new Set(people.map((p) => p.id))

  const items = Array.isArray(raw.items)
    ? raw.items.flatMap((entry) => {
        if (!entry || typeof entry !== 'object') return []
        const i = entry as Record<string, unknown>
        if (!i.id) return []
        const assignedTo = Array.isArray(i.assignedTo)
          ? i.assignedTo.filter((id): id is string => typeof id === 'string' && personIds.has(id))
          : []
        return [
          {
            id: str(i.id),
            name: str(i.name),
            qty: Math.max(1, Math.round(num(i.qty, 1))),
            unitPrice: Math.round(num(i.unitPrice)),
            confidence: num(i.confidence, 100),
            assignedTo,
          },
        ]
      })
    : []

  if (items.length === 0 && people.length === 0) return null

  const rawAdjustments = (raw.adjustments ?? {}) as Record<string, unknown>
  const splitMode = str(raw.splitMode) as SplitMode
  const createdAt = num(raw.createdAt, num(raw.updatedAt, Date.now()))

  return {
    ...base,
    id: str(raw.id) || newId(),
    merchant: str(raw.merchant),
    currency: currency in CURRENCIES ? currency : base.currency,
    items,
    people,
    adjustments: {
      ...emptyAdjustments(),
      tax: Math.round(num(rawAdjustments.tax)),
      service: Math.round(num(rawAdjustments.service)),
      discount: Math.round(num(rawAdjustments.discount)),
      rounding: Math.round(num(rawAdjustments.rounding)),
      tipPercent: num(rawAdjustments.tipPercent),
    },
    splitMode: splitMode === 'equal' || splitMode === 'items' ? splitMode : base.splitMode,
    settled: raw.settled === true,
    parsedSubtotal: typeof raw.parsedSubtotal === 'number' ? raw.parsedSubtotal : null,
    parsedTotal: typeof raw.parsedTotal === 'number' ? raw.parsedTotal : null,
    rawText: str(raw.rawText),
    createdAt,
    updatedAt: num(raw.updatedAt, createdAt),
  }
}
