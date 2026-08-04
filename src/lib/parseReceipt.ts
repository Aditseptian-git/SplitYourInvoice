import type { OcrLine } from './ocr'
import { parseMoneyInput, type CurrencyCode } from './money'
import { newId, type Adjustments, type ReceiptItem } from '../types'

export interface ParsedReceipt {
  merchant: string
  currency: CurrencyCode
  items: ReceiptItem[]
  adjustments: Adjustments
  subtotal: number | null
  total: number | null
}

/** A run of digits with optional grouping and up to two decimals. */
const MONEY_TOKEN = /-?\d{1,3}(?:[.,]\d{3})+(?:[.,]\d{1,2})?|-?\d+(?:[.,]\d{1,2})?/g

const CURRENCY_HINTS: [RegExp, CurrencyCode][] = [
  [/\b(?:rp|idr|rupiah)\b|\bRp[.,]?\s*\d/i, 'IDR'],
  [/\b(?:sgd)\b|\bS\$/i, 'SGD'],
  [/\b(?:myr|rm)\b/i, 'MYR'],
  [/\b(?:usd)\b|\$\s*\d/i, 'USD'],
  [/\b(?:eur)\b|€/i, 'EUR'],
  [/\b(?:gbp)\b|£/i, 'GBP'],
  [/\b(?:jpy)\b|¥/i, 'JPY'],
]

const NOISE = [
  /\b(?:thank(?:s| you)|terima\s*kasih|please\s*come|selamat|welcome)\b/i,
  /\b(?:kasir|cashier|server|waiter|pramusaji|operator|struk|invoice|receipt|bill\s*no|no\.?\s*bill)\b/i,
  /\b(?:npwp|nib|tel(?:p|epon)?|phone|fax|jl\.?|jalan|street|address|alamat)\b/i,
  /\b(?:meja|table|guest|pax|customer|member|point|poin)\b/i,
  /\b(?:tunai|cash|kembali(?:an)?|change|debit|credit|kredit|card|kartu|qris|gopay|ovo|dana|shopeepay|transfer|edc|visa|mastercard)\b/i,
  /\bwww\.|@\w+\.\w|https?:/i,
]

const DATE_LIKE = /\b\d{1,2}[/\-.]\d{1,2}[/\-.]\d{2,4}\b|\b\d{1,2}:\d{2}(?::\d{2})?\b/g

/** Order matters: "subtotal" and "total item" both contain "total". */
const TOTAL_KEYWORDS: { key: keyof Adjustments | 'subtotal' | 'total'; pattern: RegExp }[] = [
  { key: 'subtotal', pattern: /\bsub\s*-?\s*total\b|\bsubtotal\b|\bjumlah\s*item\b/i },
  { key: 'rounding', pattern: /\brounding\b|\bpembulatan\b/i },
  { key: 'discount', pattern: /\bdisc(?:ount)?\b|\bdiskon\b|\bpotongan\b|\bpromo\b|\bvoucher\b/i },
  { key: 'service', pattern: /\bservice\b|\bsvc\b|\bs\.?c\.?\b|\blayanan\b|\bservis\b/i },
  { key: 'tax', pattern: /\btax\b|\bpajak\b|\bppn\b|\bpb\s*-?\s*1\b|\bvat\b|\bgst\b/i },
  { key: 'tipPercent', pattern: /\btips?\b|\bgratuity\b/i },
  { key: 'total', pattern: /\b(?:grand\s*)?total\b|\btotal\s*bayar\b|\bamount\s*due\b|\bjumlah\b/i },
]

/** "total item 4" and "total qty 3" are counts, not amounts. */
const COUNT_LINE = /\b(?:total|jumlah)\s*(?:item|qty|quantity|barang|produk)\b/i

/**
 * Repairs the letter/digit swaps Tesseract makes inside price columns. Only
 * applied to tokens that are already mostly numeric, so real words are safe.
 */
function repairDigits(token: string): string {
  return token.replace(/[OoQDlIi|SsBbZzGg]/g, (c) => {
    const map: Record<string, string> = {
      O: '0', o: '0', Q: '0', D: '0',
      l: '1', I: '1', i: '1', '|': '1',
      S: '5', s: '5',
      B: '8', b: '8',
      Z: '2', z: '2',
      G: '6', g: '6',
    }
    return map[c] ?? c
  })
}

function normalizeNumericChunks(text: string): string {
  // A chunk like "15.0O0" or "1S.000" is a mangled price; "Coke" is not.
  return text.replace(/[\dOoQDlIi|SsBbZzGg.,]{3,}/g, (chunk) => {
    const digits = (chunk.match(/\d/g) ?? []).length
    const letters = (chunk.match(/[A-Za-z|]/g) ?? []).length
    if (digits >= 2 && digits >= letters) return repairDigits(chunk)
    return chunk
  })
}

function stripDates(text: string): string {
  return text.replace(DATE_LIKE, ' ')
}

export function detectCurrency(text: string): CurrencyCode {
  for (const [pattern, code] of CURRENCY_HINTS) {
    if (pattern.test(text)) return code
  }
  // No symbol anywhere, so fall back to the number shape. Indonesian receipts
  // are full of "15.000" and "1.234.567"; two-decimal locales are not.
  const grouped = (text.match(/\b\d{1,3}(?:[.,]\d{3})+\b/g) ?? []).length
  const decimal = (text.match(/\b\d+[.,]\d{2}\b/g) ?? []).length
  return grouped > decimal ? 'IDR' : 'USD'
}

interface AmountMatch {
  value: number
  /** Text with the amount removed. */
  rest: string
}

/** Pulls the right-most money token off a line; that column is the price. */
function takeTrailingAmount(text: string, currency: CurrencyCode): AmountMatch | null {
  const parenNegative = /\(\s*[\d.,]+\s*\)\s*$/.test(text)
  const matches = [...text.matchAll(MONEY_TOKEN)]
  if (matches.length === 0) return null

  const last = matches[matches.length - 1]
  const token = last[0]
  // A bare "11" trailing a "PPN 11%" line is a rate, not an amount.
  const after = text.slice(last.index + token.length)
  if (/^\s*%/.test(after)) {
    const earlier = matches.slice(0, -1)
    if (earlier.length === 0) return null
    const prev = earlier[earlier.length - 1]
    return {
      value: parseMoneyInput(prev[0], currency),
      rest: (text.slice(0, prev.index) + text.slice(prev.index + prev[0].length)).trim(),
    }
  }

  let value = parseMoneyInput(token, currency)
  if (parenNegative && value > 0) value = -value

  return {
    value,
    rest: text.slice(0, last.index).replace(/[\s.·:_-]+$/, '').trim(),
  }
}

interface QtyMatch {
  qty: number
  unitPrice: number | null
  name: string
}

/** Recognises "2x Nasi Goreng", "Nasi Goreng x2", "2 @ 15.000", "Coke  3". */
function extractQty(rawName: string, currency: CurrencyCode): QtyMatch {
  let name = rawName
  let qty = 1
  let unitPrice: number | null = null

  // "@ 15.000" gives the unit price outright, wherever it appears.
  const at = name.match(/@\s*([\d.,]+)/)
  if (at) {
    const parsed = parseMoneyInput(at[1], currency)
    if (parsed > 0) unitPrice = parsed
    name = (name.slice(0, at.index) + name.slice(at.index! + at[0].length)).trim()
  }

  const leading = name.match(/^(\d{1,2})\s*(?:x|×|\*)\s*/i)
  const trailingX = name.match(/\s*(?:x|×)\s*(\d{1,2})$/i)
  const bareLeading = name.match(/^(\d{1,2})\s+(?=[A-Za-z])/)
  const bareTrailing = name.match(/\s+(\d{1,2})$/)

  if (leading) {
    qty = Number(leading[1])
    name = name.slice(leading[0].length)
  } else if (trailingX) {
    qty = Number(trailingX[1])
    name = name.slice(0, trailingX.index)
  } else if (bareTrailing) {
    // A lone number in the column between the name and the price.
    qty = Number(bareTrailing[1])
    name = name.slice(0, bareTrailing.index)
  } else if (bareLeading) {
    qty = Number(bareLeading[1])
    name = name.slice(bareLeading[0].length)
  }

  return { qty: qty > 0 ? qty : 1, unitPrice, name: name.trim() }
}

function cleanName(raw: string): string {
  return raw
    .replace(/^[#*\-•.\s]+/, '')
    .replace(/^\d{4,}\s+(?=[A-Za-z])/, '') // leading SKU code
    .replace(/\b(?:rp|idr|usd|sgd|myr)\b\.?/gi, '')
    .replace(/[$€£¥]/g, '')
    .replace(/[.·_]{2,}/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .replace(/[\s:;,-]+$/, '')
    .trim()
}

function looksLikeNoise(text: string): boolean {
  return NOISE.some((pattern) => pattern.test(text))
}

function letterCount(text: string): number {
  return (text.match(/[A-Za-z]/g) ?? []).length
}

/** Chains and franchises put a branch or outlet code under the name. */
const BRANCH_LINE = /\b(?:cabang|branch|outlet|store|no\.?\s*\d)\b/i

/**
 * The trading name is almost always the first substantial line, printed above
 * the address. Take the earliest line that reads like a name rather than a
 * price, a date, or a street.
 */
function findMerchant(lines: OcrLine[]): string {
  // Only the header block is a candidate; by the time items start, any text is
  // something the shop sold rather than what the shop is called.
  for (const line of lines.slice(0, 6)) {
    const text = line.text.trim()
    if (letterCount(text) < 3) continue
    if (looksLikeNoise(text) && !BRANCH_LINE.test(text)) continue
    if (DATE_LIKE.test(text)) {
      DATE_LIKE.lastIndex = 0
      continue
    }
    // A line carrying a price is already part of the body.
    if (/\d{2,}[.,]\d{2,}/.test(text)) continue

    const cleaned = text.replace(/[^\p{L}\p{N}&'.\- ]/gu, ' ').replace(/\s{2,}/g, ' ').trim()
    if (letterCount(cleaned) < 3) continue

    // Receipt headers are usually set in capitals; title case reads better in a
    // list, but leave mixed-case names like "McDonald's" the way they printed.
    return cleaned === cleaned.toUpperCase()
      ? cleaned
          .toLowerCase()
          .replace(/(^|[\s&'-])(\p{L})/gu, (_, prefix: string, letter: string) => prefix + letter.toUpperCase())
      : cleaned
  }
  return ''
}

export function parseReceipt(lines: OcrLine[], forcedCurrency?: CurrencyCode): ParsedReceipt {
  const joined = lines.map((line) => line.text).join('\n')
  const currency = forcedCurrency ?? detectCurrency(joined)

  const items: ReceiptItem[] = []
  const adjustments: Adjustments = {
    tax: 0,
    service: 0,
    discount: 0,
    rounding: 0,
    tipPercent: 0,
  }
  let subtotal: number | null = null
  let total: number | null = null
  /** Once a totals line appears, later item-looking lines are usually noise. */
  let reachedTotals = false

  for (const line of lines) {
    const text = normalizeNumericChunks(line.text).trim()
    if (!text || COUNT_LINE.test(text)) continue

    const keyword = TOTAL_KEYWORDS.find((entry) => entry.pattern.test(text))
    const withoutDates = stripDates(text)

    if (keyword) {
      const amount = takeTrailingAmount(withoutDates, currency)
      if (!amount || amount.value === 0) continue
      reachedTotals = true

      switch (keyword.key) {
        case 'subtotal':
          subtotal = Math.abs(amount.value)
          break
        case 'total':
          // Receipts often repeat the total; the last one is the real one.
          total = Math.abs(amount.value)
          break
        case 'discount':
          adjustments.discount += Math.abs(amount.value)
          break
        case 'tipPercent':
          // Stored as an absolute amount is not possible here, so fold a
          // printed tip into the service charge bucket instead.
          adjustments.service += Math.abs(amount.value)
          break
        case 'rounding':
          adjustments.rounding += amount.value
          break
        default:
          adjustments[keyword.key] += Math.abs(amount.value)
      }
      continue
    }

    if (looksLikeNoise(text)) continue

    const amount = takeTrailingAmount(withoutDates, currency)
    if (!amount || amount.value === 0) continue

    const { qty, unitPrice, name } = extractQty(amount.rest, currency)
    const cleaned = cleanName(name)
    if (letterCount(cleaned) < 2) continue
    if (looksLikeNoise(cleaned)) continue

    const lineTotal = Math.abs(amount.value)
    if (amount.value < 0) {
      // A negative line item is a discount printed inline.
      adjustments.discount += lineTotal
      continue
    }

    if (reachedTotals) continue

    items.push({
      id: newId(),
      name: cleaned,
      qty,
      // Prefer the printed unit price, but only when it is consistent with the
      // line total; OCR sometimes drops a digit from one of the two.
      unitPrice:
        unitPrice && Math.abs(unitPrice * qty - lineTotal) <= qty
          ? unitPrice
          : Math.round(lineTotal / qty),
      confidence: Math.round(line.confidence),
      assignedTo: [],
    })
  }

  // A "total" that is smaller than the items it supposedly covers is a misread.
  const itemSum = items.reduce((sum, item) => sum + item.unitPrice * item.qty, 0)
  if (total !== null && itemSum > 0 && total < itemSum / 2) total = null
  if (subtotal !== null && itemSum > 0 && subtotal < itemSum / 2) subtotal = null

  return { merchant: findMerchant(lines), currency, items, adjustments, subtotal, total }
}
