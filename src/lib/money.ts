/**
 * Every amount in this app is an integer in the currency's minor unit
 * (cents for USD, whole rupiah for IDR). Floats are never used for money.
 */

export type CurrencyCode = 'IDR' | 'USD' | 'EUR' | 'GBP' | 'SGD' | 'MYR' | 'JPY'

export interface Currency {
  code: CurrencyCode
  symbol: string
  decimals: number
  /** Thousands separator used when formatting. */
  group: string
  /** Decimal separator used when formatting. */
  decimal: string
  /** Rendered as "Rp 15.000" rather than "15.000 Rp". */
  symbolFirst: boolean
}

export const CURRENCIES: Record<CurrencyCode, Currency> = {
  IDR: { code: 'IDR', symbol: 'Rp', decimals: 0, group: '.', decimal: ',', symbolFirst: true },
  USD: { code: 'USD', symbol: '$', decimals: 2, group: ',', decimal: '.', symbolFirst: true },
  EUR: { code: 'EUR', symbol: '€', decimals: 2, group: '.', decimal: ',', symbolFirst: true },
  GBP: { code: 'GBP', symbol: '£', decimals: 2, group: ',', decimal: '.', symbolFirst: true },
  SGD: { code: 'SGD', symbol: 'S$', decimals: 2, group: ',', decimal: '.', symbolFirst: true },
  MYR: { code: 'MYR', symbol: 'RM', decimals: 2, group: ',', decimal: '.', symbolFirst: true },
  JPY: { code: 'JPY', symbol: '¥', decimals: 0, group: ',', decimal: '.', symbolFirst: true },
}

export const CURRENCY_CODES = Object.keys(CURRENCIES) as CurrencyCode[]

export function currencyOf(code: CurrencyCode): Currency {
  return CURRENCIES[code] ?? CURRENCIES.USD
}

/** 10^decimals — how many minor units make up one major unit. */
export function minorPerMajor(code: CurrencyCode): number {
  return 10 ** currencyOf(code).decimals
}

/** Groups the integer part with the currency's thousands separator. */
function group(digits: string, separator: string): string {
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, separator)
}

/** "15000" IDR -> "15.000"; "1550" USD -> "1,550.00" — digits only, no symbol. */
export function formatNumber(minor: number, code: CurrencyCode): string {
  const currency = currencyOf(code)
  const negative = minor < 0
  const abs = Math.abs(Math.round(minor))
  const unit = minorPerMajor(code)
  const whole = Math.floor(abs / unit)
  let out = group(String(whole), currency.group)
  if (currency.decimals > 0) {
    out += currency.decimal + String(abs % unit).padStart(currency.decimals, '0')
  }
  return negative ? `-${out}` : out
}

/** "15000" IDR -> "Rp 15.000"; "1550" USD -> "$15.50". */
export function formatMoney(minor: number, code: CurrencyCode): string {
  const currency = currencyOf(code)
  const negative = minor < 0
  const body = formatNumber(Math.abs(minor), code)
  const withSymbol = currency.symbolFirst
    ? `${currency.symbol}${currency.decimals === 0 ? ' ' : ''}${body}`
    : `${body} ${currency.symbol}`
  return negative ? `-${withSymbol}` : withSymbol
}

/**
 * Parses whatever the user typed into an input field into minor units.
 * Accepts "15.000", "15,000", "15000", "15.5", "Rp 15.000". Returns 0 for junk.
 */
export function parseMoneyInput(raw: string, code: CurrencyCode): number {
  const currency = currencyOf(code)
  const cleaned = raw.replace(/[^\d.,-]/g, '').trim()
  if (!cleaned || cleaned === '-') return 0
  const negative = cleaned.startsWith('-')
  const digitsAndSeps = cleaned.replace(/-/g, '')

  let major: string
  let fraction = ''

  if (currency.decimals === 0) {
    // No fractional part exists, so every separator is a grouping mark.
    major = digitsAndSeps.replace(/[.,]/g, '')
  } else {
    // The last separator is the decimal point only when it is followed by
    // 1-2 digits; "1.234" means one thousand two hundred thirty four in
    // dot-grouped locales, but "1.23" means one and twenty three hundredths.
    const lastSep = Math.max(digitsAndSeps.lastIndexOf('.'), digitsAndSeps.lastIndexOf(','))
    const tail = lastSep === -1 ? '' : digitsAndSeps.slice(lastSep + 1)
    if (lastSep !== -1 && tail.length > 0 && tail.length <= 2 && /^\d+$/.test(tail)) {
      major = digitsAndSeps.slice(0, lastSep).replace(/[.,]/g, '')
      fraction = tail
    } else {
      major = digitsAndSeps.replace(/[.,]/g, '')
    }
  }

  const wholeUnits = Number(major || '0')
  const fractionUnits = Number(fraction.padEnd(currency.decimals, '0').slice(0, currency.decimals) || '0')
  if (!Number.isFinite(wholeUnits) || !Number.isFinite(fractionUnits)) return 0
  const total = wholeUnits * minorPerMajor(code) + fractionUnits
  return negative ? -total : total
}

/** Converts minor units back to the plain string shown inside an editable input. */
export function toInputValue(minor: number, code: CurrencyCode): string {
  const currency = currencyOf(code)
  if (currency.decimals === 0) return String(Math.round(minor))
  const abs = Math.abs(minor)
  const unit = minorPerMajor(code)
  const body = `${Math.floor(abs / unit)}.${String(abs % unit).padStart(currency.decimals, '0')}`
  return minor < 0 ? `-${body}` : body
}
