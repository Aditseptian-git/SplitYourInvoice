import { emptyAdjustments, emptyBill, type Bill } from '../types'
import { CURRENCIES, type CurrencyCode } from './money'

const KEY = 'scan-split:bill:v1'

/**
 * Bills survive a refresh or an accidental back-swipe. Anything malformed is
 * discarded rather than crashing the app on load.
 */
export function loadBill(): Bill | null {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as unknown
    return sanitize(parsed)
  } catch {
    return null
  }
}

export function saveBill(bill: Bill): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(bill))
  } catch {
    /* Private mode or a full quota; the bill just will not persist. */
  }
}

export function clearBill(): void {
  try {
    localStorage.removeItem(KEY)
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

  const rawAdjustments = (raw.adjustments ?? {}) as Record<string, unknown>

  return {
    ...base,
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
    parsedSubtotal: typeof raw.parsedSubtotal === 'number' ? raw.parsedSubtotal : null,
    parsedTotal: typeof raw.parsedTotal === 'number' ? raw.parsedTotal : null,
    rawText: str(raw.rawText),
    updatedAt: num(raw.updatedAt, Date.now()),
  }
}
