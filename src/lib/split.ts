import type { Adjustments, Bill, Person, ReceiptItem } from '../types'

export interface ItemShare {
  item: ReceiptItem
  /** This person's slice of the item, in minor units. */
  amount: number
  /** How many people share the item. */
  sharedWith: number
}

export interface PersonShare {
  person: Person
  items: ItemShare[]
  itemsSubtotal: number
  tax: number
  service: number
  tip: number
  rounding: number
  discount: number
  total: number
}

export interface SplitResult {
  itemsSubtotal: number
  tax: number
  service: number
  tip: number
  rounding: number
  discount: number
  grandTotal: number
  shares: PersonShare[]
  unassigned: ReceiptItem[]
  unassignedTotal: number
}

export function itemTotal(item: ReceiptItem): number {
  return Math.round(item.unitPrice * item.qty)
}

/**
 * Splits `amount` across `weights` so the parts are proportional and sum back
 * to exactly `amount`. Plain rounding leaks a unit or two; the largest-remainder
 * method hands the leftovers to whoever was rounded down hardest.
 */
export function allocate(amount: number, weights: number[]): number[] {
  const n = weights.length
  if (n === 0) return []
  if (amount === 0) return new Array<number>(n).fill(0)

  const sign = amount < 0 ? -1 : 1
  const target = Math.abs(Math.round(amount))

  const totalWeight = weights.reduce((sum, w) => sum + Math.max(0, w), 0)
  const effective = totalWeight > 0 ? weights.map((w) => Math.max(0, w)) : new Array<number>(n).fill(1)
  const effectiveTotal = totalWeight > 0 ? totalWeight : n

  const exact = effective.map((w) => (target * w) / effectiveTotal)
  const parts = exact.map(Math.floor)
  let leftover = target - parts.reduce((sum, p) => sum + p, 0)

  const order = exact
    .map((value, index) => ({ index, fraction: value - Math.floor(value) }))
    .sort((a, b) => b.fraction - a.fraction || a.index - b.index)

  for (let i = 0; leftover > 0; i = (i + 1) % n) {
    parts[order[i].index] += 1
    leftover -= 1
  }

  return parts.map((p) => p * sign)
}

/** Stable per-item offset so the odd leftover unit does not always hit person #1. */
function rotationFor(id: string): number {
  let hash = 0
  for (let i = 0; i < id.length; i++) hash = (hash * 31 + id.charCodeAt(i)) >>> 0
  return hash
}

/** Divides one item equally between its assignees, to the last minor unit. */
export function splitItem(item: ReceiptItem, assigneeCount: number): number[] {
  const total = itemTotal(item)
  const base = Math.floor(total / assigneeCount)
  const parts = new Array<number>(assigneeCount).fill(base)
  let leftover = total - base * assigneeCount
  const start = rotationFor(item.id) % assigneeCount
  for (let i = 0; leftover > 0; i++) {
    parts[(start + i) % assigneeCount] += 1
    leftover -= 1
  }
  return parts
}

export function computeSplit(bill: Bill): SplitResult {
  const { items, people, adjustments } = bill
  const peopleIds = people.map((p) => p.id)
  const index = new Map(peopleIds.map((id, i) => [id, i]))

  const perPersonItems: ItemShare[][] = people.map(() => [])
  const itemsSubtotals = new Array<number>(people.length).fill(0)
  const unassigned: ReceiptItem[] = []

  // Equal mode ignores who ordered what: every item belongs to everybody, which
  // then falls through the same per-item division and leaves no remainder
  // stranded on one person.
  const shareWithAll = bill.splitMode === 'equal' && people.length > 0

  for (const item of items) {
    const assignees = shareWithAll ? peopleIds : item.assignedTo.filter((id) => index.has(id))
    if (assignees.length === 0) {
      unassigned.push(item)
      continue
    }
    const parts = splitItem(item, assignees.length)
    assignees.forEach((personId, i) => {
      const slot = index.get(personId)!
      perPersonItems[slot].push({ item, amount: parts[i], sharedWith: assignees.length })
      itemsSubtotals[slot] += parts[i]
    })
  }

  const itemsSubtotal = itemsSubtotals.reduce((sum, v) => sum + v, 0)
  const tip = Math.round((itemsSubtotal * adjustments.tipPercent) / 100)

  const spread = (amount: number) => allocate(amount, itemsSubtotals)
  const taxes = spread(adjustments.tax)
  const services = spread(adjustments.service)
  const tips = spread(tip)
  const roundings = spread(adjustments.rounding)
  const discounts = spread(adjustments.discount)

  const shares: PersonShare[] = people.map((person, i) => {
    const total =
      itemsSubtotals[i] + taxes[i] + services[i] + tips[i] + roundings[i] - discounts[i]
    return {
      person,
      items: perPersonItems[i],
      itemsSubtotal: itemsSubtotals[i],
      tax: taxes[i],
      service: services[i],
      tip: tips[i],
      rounding: roundings[i],
      discount: discounts[i],
      total,
    }
  })

  return {
    itemsSubtotal,
    tax: adjustments.tax,
    service: adjustments.service,
    tip,
    rounding: adjustments.rounding,
    discount: adjustments.discount,
    grandTotal:
      itemsSubtotal + adjustments.tax + adjustments.service + tip + adjustments.rounding -
      adjustments.discount,
    shares,
    unassigned,
    unassignedTotal: unassigned.reduce((sum, item) => sum + itemTotal(item), 0),
  }
}

/** Sum of every item on the bill, assigned or not. */
export function billItemsTotal(items: ReceiptItem[]): number {
  return items.reduce((sum, item) => sum + itemTotal(item), 0)
}

export function adjustmentsTotal(adjustments: Adjustments, base: number): number {
  const tip = Math.round((base * adjustments.tipPercent) / 100)
  return adjustments.tax + adjustments.service + tip + adjustments.rounding - adjustments.discount
}
