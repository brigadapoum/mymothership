"""Ширма смотрителя: src/screen/*.dc.html (листы холста «Ширма смотрителя — Mothership 1e»)
→ assets/vp/screen/shirma.webp — четыре листа A4 2×2 одной картинкой для сцены «Ширма смотрителя».
Кириллица у IBM Plex Sans Condensed — из Fira Sans Condensed (у Plex Condensed кириллицы нет). Chrome через Playwright:
    python3 tools/render_screen.py
"""
import re, io
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright
ROOT = Path(__file__).resolve().parent.parent
D = ROOT / "src" / "screen"
SC = MO = FC = D / "fonts"
TMP = Path("/tmp")
LAT = "U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+2074,U+20AC,U+2122,U+2190-21FF,U+2212,U+2215"
CYR = "U+0400-045F,U+0490-0491,U+04B0-04B1,U+2116"
css = []
for w in (400, 600, 700):
    css.append(f'@font-face{{font-family:"IBM Plex Sans Condensed";font-weight:{w};src:url("{(SC/f"ibm-plex-sans-condensed-latin-{w}-normal.woff2").as_uri()}");unicode-range:{LAT}}}')
    css.append(f'@font-face{{font-family:"IBM Plex Sans Condensed";font-weight:{w};src:url("{(FC/f"fira-sans-condensed-cyrillic-{w}-normal.woff2").as_uri()}");unicode-range:{CYR}}}')
    for sub, rng in (("latin", LAT), ("cyrillic", CYR)):
        css.append(f'@font-face{{font-family:"IBM Plex Mono";font-weight:{w};src:url("{(MO/f"ibm-plex-mono-{sub}-{w}-normal.woff2").as_uri()}");unicode-range:{rng}}}')
FONTCSS = "\n".join(css)
sheets = ["Main", "Panika", "Boj", "Ekipazh"]
pages = []
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--allow-file-access-from-files"])
    pg = b.new_page(viewport={"width": 1123, "height": 794}, device_scale_factor=2)
    for name in sheets:
        src = (D / f"{name}.dc.html").read_text(encoding="utf-8")
        style = re.search(r"<style>(.*?)</style>", src, re.S).group(1)
        body = src.split("</helmet>", 1)[1].split("</x-dc>", 1)[0]
        html = f"<!doctype html><html lang='ru'><head><meta charset='utf-8'><style>{FONTCSS}\n{style}</style></head><body>{body}</body></html>"
        (TMP / f"screen-{name}.html").write_text(html, encoding="utf-8")
        pg.goto((TMP / f"screen-{name}.html").as_uri()); pg.evaluate("document.fonts.ready"); pg.wait_for_timeout(400)
        png = pg.screenshot(clip={"x": 0, "y": 0, "width": 1123, "height": 794})
        pages.append(Image.open(io.BytesIO(png)).convert("RGB"))
    b.close()
w, h = pages[0].size
g = 60
sheet = Image.new("RGB", (2 * w + 3 * g, 2 * h + 3 * g), (11, 12, 11))
for i, im in enumerate(pages):
    sheet.paste(im, (g + (i % 2) * (w + g), g + (i // 2) * (h + g)))
out = ROOT / "assets" / "vp" / "screen" / "shirma.webp"
out.parent.mkdir(parents=True, exist_ok=True)
sheet.save(out, "WEBP", quality=86, method=6)
print(f"{out.relative_to(ROOT)}: {sheet.size[0]}×{sheet.size[1]}")
