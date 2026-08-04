/**
 * A glyph per merchant, so a list of past bills is scannable by shape before
 * it is read. Keyword matched against the trading name, with a receipt as the
 * fallback for anything unrecognised.
 */
const RULES: [RegExp, string][] = [
  [/coffee|kopi|cafe|café|espresso|brew|latte|starbucks|kedai/i, '☕'],
  [/burger|grill|bbq|steak|smash/i, '🍔'],
  [/pizza|pizzeria|napoli/i, '🍕'],
  [/sushi|ramen|izakaya|japan|sake|katsu|udon/i, '🍣'],
  [/taco|burrito|cantina|mexic/i, '🌮'],
  [/noodle|mie|bakmi|pho|pasta|spaghetti/i, '🍜'],
  [/chicken|ayam|wings|fried/i, '🍗'],
  [/bar|pub|beer|brewery|wine|cocktail/i, '🍺'],
  [/bakery|roti|cake|patisserie|donut|pastry|toko kue/i, '🥐'],
  [/ice ?cream|gelato|dessert|es krim|frozen/i, '🍨'],
  [/juice|smoothie|jus|tea|teh|boba|bubble/i, '🥤'],
  [/mart|market|grocer|supermarket|toko|indomaret|alfamart/i, '🛒'],
  [/pharmacy|apotek|clinic|klinik/i, '💊'],
  [/fuel|petrol|spbu|pertamina|shell|gas/i, '⛽'],
  [/hotel|resort|inn|villa|airbnb/i, '🏨'],
  [/taxi|grab|gojek|transport|parking|parkir/i, '🚕'],
  [/warung|resto|restaurant|rumah makan|kitchen|dapur|food/i, '🍽️'],
]

export function merchantEmoji(merchant: string): string {
  for (const [pattern, emoji] of RULES) {
    if (pattern.test(merchant)) return emoji
  }
  return '🧾'
}

/** "Brew District Café" with nothing read off the receipt still needs a label. */
export function merchantLabel(merchant: string): string {
  return merchant.trim() || 'Untitled bill'
}

export function formatBillDate(timestamp: number): string {
  return new Date(timestamp).toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

/** "Morning", "Afternoon", "Evening" — the greeting on the home screen. */
export function greeting(date = new Date()): string {
  const hour = date.getHours()
  if (hour < 12) return 'Morning'
  if (hour < 18) return 'Afternoon'
  return 'Evening'
}
