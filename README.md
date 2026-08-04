# Scan & Split

A mobile-first web app that photographs a restaurant receipt, reads it with OCR, and splits the bill
item by item across a group. Everything runs in the browser — there is no backend, and the photo
never leaves the device.

## The OCR engine

Recognition uses [tesseract.js](https://github.com/naptha/tesseract.js) 7, which bundles
`tesseract.js-core` 7 — the **Tesseract 5.5.3** engine compiled to WebAssembly, including the
relaxed-SIMD build that made v7 roughly 15-35% faster than v6. Languages loaded are `eng` and `ind`.

On the first scan the browser downloads the WASM core and the language data from the tesseract.js
CDN and caches both in IndexedDB. Every scan after that works offline. See
[Running fully offline](#running-fully-offline) to vendor those files instead.

## Design tokens

The visual layer uses the same semantic tokens as the LetMotion project, declared in
[src/index.css](src/index.css) and exposed to Tailwind through `@theme inline`. Components reference
roles (`bg-surface-2`, `text-text-muted`, `border-border`, `bg-accent`) rather than palette values,
so nothing in `src/components` names a colour directly.

The accent is achromatic — white on dark, near-black on light — which is why it inverts between
themes rather than shifting lightness. The one place chroma carries meaning is the `--person-1..8`
tokens: a chip's hue is how you tell Andi's items from Budi's at a glance. Those are eight hues at
even 45-degree spacing, held at a single lightness so nobody's colour reads as louder than the rest.
A chip picks its identity by setting `--person` inline and wearing `.person-soft` or `.person-solid`,
so a person's colour lives in one token instead of eight class permutations.

Both themes are defined and kept in sync, but `<html>` pins `.dark` and the app ships dark only.
Adding a toggle later means removing that class and storing a preference — not rebuilding the
palette. Two deliberate departures from LetMotion, both because this app is phone-only:

- Controls are sized for a thumb (48px primary, 44px secondary) rather than LetMotion's denser
  desktop heights.
- The primary button gets its own disabled treatment. Fading a white accent on a dark background
  lands on mid grey, which still reads as pressable, and the bottom bar sits disabled for most of
  the flow.

## Quick start

```bash
npm install
npm run dev
```

Vite binds to all interfaces, so it prints a LAN address alongside `localhost`. Open that address on
your phone to test the real thing. The camera button uses a plain `<input capture>` rather than
`getUserMedia`, so it works over plain HTTP — no HTTPS tunnel needed.

```bash
npm run build     # type-check and bundle to dist/
npm run preview   # serve the production build
npm run lint
```

## How it works

```
photo -> canvas preprocessing -> Tesseract 5.5.3 (WASM) -> line parser -> editable items
      -> assign to people -> proportional split -> shareable summary
```

**Preprocessing** ([src/lib/preprocess.ts](src/lib/preprocess.ts)) does the heavy lifting for
accuracy. Phone photos arrive with uneven lighting and a shadow across half the paper, which a
global threshold turns into a solid black block. The pipeline applies the EXIF orientation, resizes
to a 1600px long edge (or scales small images up to 1000px wide so strokes stay thick enough for the
LSTM recognizer), converts to grey, stretches contrast to the 2nd/98th percentile, then binarizes
with **Sauvola local thresholding** so each region gets its own cutoff and genuinely blank paper
stays white.

**Parsing** ([src/lib/parseReceipt.ts](src/lib/parseReceipt.ts)) works line by line on Tesseract's
output:

- **Currency autodetection.** A `Rp`, `$`, `€`, `RM` or similar symbol wins outright. With no symbol
  anywhere, the number shape decides: a receipt full of `15.000` and `1.234.567` is dot-grouped with
  no decimals (IDR), while `15.00` and `1,234.56` are not.
- **Amounts** are taken from the right-most numeric token on the line, with dates and clock times
  stripped first so `03/08/2026` is not mistaken for a price. A trailing `%` means the number is a
  rate, so the parser reaches back to the preceding token instead — which is how `PB1 10% 19.800`
  resolves to 19,800 rather than 10.
- **Quantities** come from `2x Nasi Goreng`, `Nasi Goreng x2`, `2 @ 15.000`, or a lone small integer
  sitting in the column between the name and the price.
- **Charge lines** (`subtotal`, `total`, `pajak`, `ppn`, `pb1`, `tax`, `service`, `layanan`,
  `diskon`, `discount`, `pembulatan`, `rounding`) route into the charges section rather than the
  item list. `total item 4` is recognised as a count, not an amount.
- **Noise** — addresses, phone numbers, cashier names, `tunai`/`kembali`/`Visa ****4421` payment
  lines, and `terima kasih` footers — is dropped.
- **OCR digit repair** fixes `O`→`0`, `l`→`1`, `S`→`5` and friends, but only inside tokens that are
  already mostly numeric, so real words survive.

Everything the parser is unsure about surfaces in the UI rather than silently: rows recognised below
75% confidence are outlined amber, and a mismatch between the item sum and the printed subtotal
raises a warning with the exact gap.

## The split math

All amounts are integers in the currency's minor unit (whole rupiah, or cents) — floats never touch
money here. See [src/lib/split.ts](src/lib/split.ts).

1. Each item divides equally among the people assigned to it. When the division is not exact, the
   leftover minor units go to assignees chosen by a hash of the item id, so the same person is not
   always the one paying the extra rupiah.
2. Tax, service, tip, discount, and cash rounding are each spread across people **in proportion to
   their item subtotal**, using the largest-remainder method.

The largest-remainder step is what guarantees the per-person totals sum to exactly the bill total.
Rounding each share independently leaks a unit or two and leaves the group short. `npm run
check:parser` asserts this invariant over 3,000 randomised cases.

## Running fully offline

The default CDN fetch needs a network connection once. To make the app self-contained, copy the core
and worker files into `public/` and point tesseract.js at them.

Tesseract.js 7 selects among six core builds at runtime based on what the device supports (baseline,
SIMD, relaxed-SIMD, each in a full and an LSTM-only flavour), so copy the whole directory:

```bash
mkdir -p public/tesseract
cp node_modules/tesseract.js-core/*.{js,wasm} public/tesseract/
cp node_modules/tesseract.js/dist/worker.min.js public/tesseract/
```

Then add the language data — the small `tessdata_fast` builds, gzipped, are what tesseract.js
expects:

```bash
mkdir -p public/tessdata
curl -Lo public/tessdata/eng.traineddata.gz \
  https://cdn.jsdelivr.net/npm/@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz
curl -Lo public/tessdata/ind.traineddata.gz \
  https://cdn.jsdelivr.net/npm/@tesseract.js-data/ind/4.0.0_best_int/ind.traineddata.gz
```

Finally point `createWorker` at the local copies in [src/lib/ocr.ts](src/lib/ocr.ts):

```ts
createWorker(LANGS, OEM.LSTM_ONLY, {
  workerPath: '/tesseract/worker.min.js',
  corePath: '/tesseract/',
  langPath: '/tessdata',
  legacyCore: false,
  legacyLang: false,
  logger: (m) => report(m.status, m.progress),
})
```

## Checking the parser

`npm run check:parser` renders two synthetic receipts (an Indonesian one in rupiah with a member
discount, PB1 tax, service charge and cash rounding; an American one in dollars), runs them through
the **locally installed** `tesseract` CLI — the same 5.5.3 engine the browser uses — and asserts the
parser recovers the right items, quantities, currency, and charges from the real OCR output. It then
exercises the split math and the rounding invariant.

It needs the Tesseract CLI and Python with Pillow:

```bash
brew install tesseract tesseract-lang
pip3 install pillow
```

## Project structure

```
src/
  lib/
    preprocess.ts    canvas resize, contrast stretch, Sauvola binarization
    ocr.ts           tesseract.js worker lifecycle and progress reporting
    parseReceipt.ts  OCR lines -> items, charges, currency
    money.ts         integer minor-unit amounts, parsing and formatting
    split.ts         per-item division and proportional charge allocation
    storage.ts       localStorage persistence with validation on read
  components/
    ScanStep.tsx     capture, preview, rotate, OCR progress
    ItemsStep.tsx    editable items, charges, confidence flags
    AssignStep.tsx   people manager and per-item assignment chips
    SummaryStep.tsx  per-person totals, share and copy
scripts/             synthetic receipt generator and parser checks
```

## Privacy

There is no server and no analytics. The photo is decoded into a canvas, handed to a WebAssembly
worker in the same tab, and discarded. The only thing written to disk is the in-progress bill in
`localStorage`, which the Reset button clears.
