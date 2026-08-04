import type { CurrencyCode } from './lib/money'

export type Tab = 'home' | 'scan'
export type View = 'home' | 'scan' | 'split'

export interface ReceiptItem {
  id: string
  name: string
  qty: number
  /** Price of a single unit, in minor units. */
  unitPrice: number
  /** OCR confidence 0-100 for the line this came from; 100 when hand-entered. */
  confidence: number
  /** Person ids sharing this item. Empty means unassigned. */
  assignedTo: string[]
}

export interface Person {
  id: string
  name: string
  /** Index into the `--person-N` tokens declared in index.css. */
  colorIndex: number
}

/**
 * Bill-level amounts that are not tied to any single item. Each is stored in
 * minor units and spread across people in proportion to what they owe.
 */
export interface Adjustments {
  tax: number
  service: number
  /** Positive number; subtracted from the bill. */
  discount: number
  /** Cash rounding, can be negative. */
  rounding: number
  /** Applied to the item subtotal, e.g. 10 for 10%. */
  tipPercent: number
}

/**
 * Equal splits the whole bill by head count and ignores assignments; items
 * divides each line among the people attached to it.
 */
export type SplitMode = 'equal' | 'items'

export interface Bill {
  id: string
  /** Read off the top of the receipt, editable afterwards. */
  merchant: string
  currency: CurrencyCode
  items: ReceiptItem[]
  people: Person[]
  adjustments: Adjustments
  splitMode: SplitMode
  /** Settled bills move out of Active and into Recent activity. */
  settled: boolean
  /** Subtotal read off the receipt, used only to warn about parse mismatches. */
  parsedSubtotal: number | null
  /** Total read off the receipt, same purpose. */
  parsedTotal: number | null
  /** Raw OCR text, kept so the user can eyeball what the engine actually saw. */
  rawText: string
  createdAt: number
  updatedAt: number
}

export function emptyAdjustments(): Adjustments {
  return { tax: 0, service: 0, discount: 0, rounding: 0, tipPercent: 0 }
}

export function newId(): string {
  return Math.random().toString(36).slice(2, 10)
}

export function emptyBill(): Bill {
  const now = Date.now()
  return {
    id: newId(),
    merchant: '',
    currency: 'IDR',
    items: [],
    people: [],
    adjustments: emptyAdjustments(),
    splitMode: 'items',
    settled: false,
    parsedSubtotal: null,
    parsedTotal: null,
    rawText: '',
    createdAt: now,
    updatedAt: now,
  }
}
