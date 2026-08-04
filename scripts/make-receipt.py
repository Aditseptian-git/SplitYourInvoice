"""Renders synthetic receipt images so the parser can be checked against real
Tesseract output rather than hand-written fixtures."""

import sys
from PIL import Image, ImageDraw, ImageFont

FONT_CANDIDATES = [
    "/System/Library/Fonts/Supplemental/Courier New.ttf",
    "/System/Library/Fonts/Menlo.ttc",
    "/System/Library/Fonts/Supplemental/Arial.ttf",
]


def load_font(size):
    for path in FONT_CANDIDATES:
        try:
            return ImageFont.truetype(path, size)
        except OSError:
            continue
    return ImageFont.load_default()


IDR = [
    ("center", "WARUNG NUSANTARA"),
    ("center", "Jl. Kemang Raya No. 45, Jakarta"),
    ("center", "Telp. 021-7788990"),
    ("line", ""),
    ("left", "No. Bill : 00123456"),
    ("left", "Kasir    : Rina"),
    ("left", "03/08/2026  19:45"),
    ("line", ""),
    ("row", ("2x Nasi Goreng Spesial", "60.000")),
    ("row", ("1x Ayam Bakar Madu", "55.000")),
    ("row", ("3x Es Teh Manis", "24.000")),
    ("row", ("1x Sate Ayam 10 tusuk", "45.000")),
    ("row", ("2x Jus Alpukat", "36.000")),
    ("line", ""),
    ("row", ("Subtotal", "220.000")),
    ("row", ("Diskon Member 10%", "22.000")),
    ("row", ("PB1 10%", "19.800")),
    ("row", ("Service Charge 5%", "9.900")),
    ("row", ("Pembulatan", "300")),
    ("line", ""),
    ("row", ("TOTAL", "228.000")),
    ("row", ("Tunai", "250.000")),
    ("row", ("Kembali", "22.000")),
    ("line", ""),
    ("center", "TERIMA KASIH"),
]

USD = [
    ("center", "THE CORNER DINER"),
    ("center", "812 Mission St, San Francisco"),
    ("line", ""),
    ("left", "Table 12          Server: Alex"),
    ("left", "08/03/2026 07:12 PM"),
    ("line", ""),
    ("row", ("2 Cheeseburger", "27.00")),
    ("row", ("1 Caesar Salad", "12.50")),
    ("row", ("3 Craft Lemonade", "16.50")),
    ("row", ("1 Truffle Fries", "9.75")),
    ("line", ""),
    ("row", ("Subtotal", "65.75")),
    ("row", ("Sales Tax", "5.75")),
    ("row", ("Service", "6.58")),
    ("line", ""),
    ("row", ("TOTAL", "78.08")),
    ("row", ("Visa ****4421", "78.08")),
    ("line", ""),
    ("center", "Thank you, come again!")
]

RECIPES = {"idr": IDR, "usd": USD}


def render(rows, path):
    width = 560
    padding = 28
    line_height = 34
    height = padding * 2 + line_height * len(rows)

    image = Image.new("L", (width, height), 255)
    draw = ImageDraw.Draw(image)
    font = load_font(22)
    bold = load_font(24)

    y = padding
    for kind, payload in rows:
        if kind == "line":
            draw.line([(padding, y + line_height // 2), (width - padding, y + line_height // 2)], fill=140, width=1)
        elif kind == "center":
            text = payload
            w = draw.textlength(text, font=bold)
            draw.text(((width - w) / 2, y), text, font=bold, fill=0)
        elif kind == "left":
            draw.text((padding, y), payload, font=font, fill=0)
        elif kind == "row":
            label, amount = payload
            draw.text((padding, y), label, font=font, fill=0)
            w = draw.textlength(amount, font=font)
            draw.text((width - padding - w, y), amount, font=font, fill=0)
        y += line_height

    image.save(path)
    print(f"wrote {path} ({width}x{height})")


if __name__ == "__main__":
    which = sys.argv[1]
    render(RECIPES[which], sys.argv[2])
