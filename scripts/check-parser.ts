import { readFileSync } from 'node:fs'
import { parseReceipt } from '../src/lib/parseReceipt'
import { formatMoney } from '../src/lib/money'
import { allocate, billItemsTotal, computeSplit } from '../src/lib/split'
import { emptyBill, newId, type Bill } from '../src/types'
import type { OcrLine } from '../src/lib/ocr'

function linesFromTsv(path: string): OcrLine[] {
  const rows = readFileSync(path, 'utf8').split('\n').slice(1)
  const groups = new Map<string, { words: string[]; conf: number[]; top: number; bottom: number }>()
  for (const row of rows) {
    const c = row.split('\t')
    if (c.length < 12 || c[0] !== '5') continue
    const text = c[11]
    if (!text || !text.trim()) continue
    const key = `${c[2]}:${c[3]}:${c[4]}`
    const top = Number(c[7])
    const bottom = top + Number(c[9])
    const g = groups.get(key) ?? { words: [], conf: [], top, bottom }
    g.words.push(text)
    g.conf.push(Number(c[10]))
    g.top = Math.min(g.top, top)
    g.bottom = Math.max(g.bottom, bottom)
    groups.set(key, g)
  }
  return [...groups.values()]
    .map((g) => ({
      text: g.words.join(' '),
      confidence: g.conf.reduce((s, v) => s + v, 0) / g.conf.length,
      top: g.top,
      bottom: g.bottom,
    }))
    .sort((a, b) => a.top - b.top)
}

let failures = 0
function check(label: string, condition: boolean, detail = '') {
  if (!condition) failures++
  console.log(`${condition ? 'PASS' : 'FAIL'}  ${label}${detail ? `  ${detail}` : ''}`)
}

for (const [name, expected] of [
  ['idr', { merchant: 'Warung Nusantara', currency: 'IDR', items: 5, subtotal: 220000, total: 228000, tax: 19800, service: 9900, discount: 22000 }],
  ['usd', { merchant: 'The Corner Diner', currency: 'USD', items: 4, subtotal: 6575, total: 7808, tax: 575, service: 658, discount: 0 }],
] as const) {
  console.log(`\n=== ${name.toUpperCase()} receipt (native tesseract 5.5.3 output) ===`)
  const parsed = parseReceipt(linesFromTsv(`scripts/fixtures/${name}.tsv`))
  for (const item of parsed.items) {
    console.log(
      `  ${item.qty}x ${item.name.padEnd(26)} ${formatMoney(item.unitPrice * item.qty, parsed.currency).padStart(12)}  (${Math.round(item.confidence)}%)`,
    )
  }
  console.log('  adjustments', parsed.adjustments, 'subtotal', parsed.subtotal, 'total', parsed.total)

  check(`${name}: merchant`, parsed.merchant === expected.merchant, `got "${parsed.merchant}"`)
  check(`${name}: currency`, parsed.currency === expected.currency, `got ${parsed.currency}`)
  check(`${name}: item count`, parsed.items.length === expected.items, `got ${parsed.items.length}`)
  check(`${name}: subtotal`, parsed.subtotal === expected.subtotal, `got ${parsed.subtotal}`)
  check(`${name}: total`, parsed.total === expected.total, `got ${parsed.total}`)
  check(`${name}: tax`, parsed.adjustments.tax === expected.tax, `got ${parsed.adjustments.tax}`)
  check(`${name}: service`, parsed.adjustments.service === expected.service, `got ${parsed.adjustments.service}`)
  check(`${name}: discount`, parsed.adjustments.discount === expected.discount, `got ${parsed.adjustments.discount}`)
  check(
    `${name}: items sum matches printed subtotal`,
    billItemsTotal(parsed.items) === expected.subtotal,
    `got ${billItemsTotal(parsed.items)}`,
  )
  check(`${name}: no payment noise leaked in`, !parsed.items.some((i) => /tunai|kembali|visa|cash/i.test(i.name)))
}

console.log('\n=== split math ===')
const parsed = parseReceipt(linesFromTsv('scripts/fixtures/idr.tsv'))
const people = ['Andi', 'Budi', 'Citra'].map((name, i) => ({ id: newId(), name, colorIndex: i }))
const bill: Bill = {
  ...emptyBill(),
  currency: parsed.currency,
  items: parsed.items.map((item, i) => ({
    ...item,
    // First item shared by all three (an awkward 3-way divide), rest rotate.
    assignedTo: i === 0 ? people.map((p) => p.id) : [people[i % people.length].id],
  })),
  people,
  adjustments: { ...parsed.adjustments, tipPercent: 7 },
}

const split = computeSplit(bill)
for (const share of split.shares) {
  console.log(`  ${share.person.name.padEnd(6)} ${formatMoney(share.total, bill.currency).padStart(12)}`)
}
const sum = split.shares.reduce((s, share) => s + share.total, 0)
console.log(`  grand total ${formatMoney(split.grandTotal, bill.currency)} / sum of shares ${formatMoney(sum, bill.currency)}`)
check('shares sum exactly to the grand total', sum === split.grandTotal, `${sum} vs ${split.grandTotal}`)
check('no unassigned items', split.unassigned.length === 0)

console.log('\n=== allocate() invariants ===')
let allocOk = true
for (let trial = 0; trial < 3000; trial++) {
  const n = 1 + Math.floor(Math.random() * 6)
  const weights = Array.from({ length: n }, () => Math.floor(Math.random() * 100000))
  const amount = Math.floor((Math.random() - 0.3) * 1000000)
  const parts = allocate(amount, weights)
  const total = parts.reduce((s, p) => s + p, 0)
  if (total !== Math.round(amount) && !(amount === 0 && total === 0)) {
    console.log('  mismatch', { amount, weights, parts, total })
    allocOk = false
    break
  }
}
check('allocate() always sums back to the input (3000 random cases)', allocOk)

console.log(`\n${failures === 0 ? 'All checks passed.' : `${failures} check(s) failed.`}`)
process.exit(failures === 0 ? 0 : 1)
