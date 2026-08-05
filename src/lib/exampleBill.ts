import { emptyBill, type Bill, type Person, type ReceiptItem } from '../types'

/** Stable, so the fixture can be recognised and reinstated after a delete. */
export const EXAMPLE_BILL_ID = 'example-bill'

/** Index into this list doubles as the identity colour slot. */
const PEOPLE: [id: string, name: string][] = [
  ['ex-p1', 'Steven Joan'],
  ['ex-p2', 'Mad Asad'],
  ['ex-p3', 'Christoper John'],
  ['ex-p4', 'Tysha Varasha'],
  ['ex-p5', 'Vania Angel'],
  ['ex-p6', 'Edward Gilian'],
  ['ex-p7', 'Setia One'],
  ['ex-p8', 'Trista CG'],
]

/** Prices are per unit, in rupiah, which is already the minor unit for IDR. */
const ITEMS: [name: string, qty: number, unitPrice: number, sharedBy: number[]][] = [
  ['Panas Special', 6, 30_000, [0, 2, 3, 4, 6, 7]],
  ['Super Besar 2', 3, 50_000, [1, 4, 5]],
  ['Cola', 8, 10_000, [0, 1, 2, 3, 4, 5, 6, 7]],
  ['Ice Cream', 3, 6_000, [2, 3, 4]],
  ['KFC Bucket Isi 7', 1, 90_000, [1]],
]

/**
 * A worked example so the app has something to show before the first scan:
 * eight people, items shared in different combinations, and charges that have
 * to be spread proportionally. It is a normal bill in every other respect —
 * editable, and rebuilt by `loadBills` if it ever goes missing.
 */
export function createExampleBill(): Bill {
  const now = Date.now()

  const people: Person[] = PEOPLE.map(([id, name], index) => ({
    id,
    name,
    colorIndex: index,
  }))

  const items: ReceiptItem[] = ITEMS.map(([name, qty, unitPrice, sharedBy], index) => ({
    id: `ex-i${index + 1}`,
    name,
    qty,
    unitPrice,
    // Hand-built rather than recognised, so nothing here is in doubt.
    confidence: 100,
    assignedTo: sharedBy.map((slot) => PEOPLE[slot][0]),
  }))

  return {
    ...emptyBill(),
    id: EXAMPLE_BILL_ID,
    merchant: 'Ayam KFC Sebelah Kantor (Example)',
    currency: 'IDR',
    items,
    people,
    adjustments: { tax: 35_000, service: 10_000, discount: 20_000, rounding: 0, tipPercent: 0 },
    splitMode: 'items',
    settled: false,
    parsedSubtotal: 518_000,
    parsedTotal: 543_000,
    rawText: '',
    createdAt: now,
    updatedAt: now,
  }
}
