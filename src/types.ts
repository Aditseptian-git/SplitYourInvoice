import type { CurrencyCode } from './lib/money'

export type Step = 'scan' | 'items' | 'assign' | 'summary'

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
  /** Index into the palette in lib/people.ts. */
  colorIndex: number
}

/**
 * Bill-level amounts that are not tied to any single item. Each is stored in
 * minor units and spread across people in proportion to their item subtotal.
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

export interface Bill {
  currency: CurrencyCode
  items: ReceiptItem[]
  people: Person[]
  adjustments: Adjustments
  /** Subtotal read off the receipt, used only to warn about parse mismatches. */
  parsedSubtotal: number | null
  /** Total read off the receipt, same purpose. */
  parsedTotal: number | null
  /** Raw OCR text, kept so the user can eyeball what the engine actually saw. */
  rawText: string
  updatedAt: number
}

export function emptyAdjustments(): Adjustments {
  return { tax: 0, service: 0, discount: 0, rounding: 0, tipPercent: 0 }
}

export function emptyBill(): Bill {
  return {
    currency: 'IDR',
    items: [],
    people: [],
    adjustments: emptyAdjustments(),
    parsedSubtotal: null,
    parsedTotal: null,
    rawText: '',
    updatedAt: Date.now(),
  }
}

export function newId(): string {
  return Math.random().toString(36).slice(2, 10)
}
