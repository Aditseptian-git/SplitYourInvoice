#!/usr/bin/env bash
# Renders synthetic receipts, OCRs them with the locally installed Tesseract
# (the same 5.5.3 engine the browser runs as WASM), then asserts that the parser
# and the split math handle the real output correctly.
set -euo pipefail

cd "$(dirname "$0")/.."
FIXTURES=scripts/fixtures
mkdir -p "$FIXTURES"

if ! command -v tesseract >/dev/null; then
  echo "tesseract CLI not found. Install it with: brew install tesseract tesseract-lang" >&2
  exit 1
fi

python3 scripts/make-receipt.py idr "$FIXTURES/idr.png"
python3 scripts/make-receipt.py usd "$FIXTURES/usd.png"

tesseract "$FIXTURES/idr.png" "$FIXTURES/idr" -l ind+eng --psm 6 tsv 2>/dev/null
tesseract "$FIXTURES/usd.png" "$FIXTURES/usd" -l eng --psm 6 tsv 2>/dev/null

./node_modules/.bin/jiti scripts/check-parser.ts
