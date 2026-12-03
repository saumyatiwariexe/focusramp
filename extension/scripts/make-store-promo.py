"""Generate the 440x280 Chrome Web Store small promotional image."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "store-assets"
OUT.mkdir(exist_ok=True)
image = Image.new("RGB", (440, 280), "#e6eee5")
draw = ImageDraw.Draw(image)
draw.rounded_rectangle((19, 19, 421, 261), radius=23, fill="#f8fbf7")
draw.rounded_rectangle((251, 35, 405, 245), radius=19, fill="#153e35")
draw.rounded_rectangle((267, 52, 389, 87), radius=10, fill="#2a6046")
draw.rounded_rectangle((267, 101, 389, 135), radius=10, fill="#2a6046")
draw.rounded_rectangle((267, 149, 389, 198), radius=10, fill="#c9f1a8")
draw.rounded_rectangle((267, 212, 334, 226), radius=7, fill="#5a9875")
icon = Image.open(ROOT / "icon128.png")
icon = icon.resize((56, 56), Image.Resampling.LANCZOS)
image.paste(icon, (32, 32), icon)
font = Path("C:/Windows/Fonts/segoeui.ttf")
bold = Path("C:/Windows/Fonts/segoeuib.ttf")
brand = ImageFont.truetype(str(bold), 21)
title = ImageFont.truetype(str(bold), 30)
body = ImageFont.truetype(str(font), 16)
draw.text((90, 50), "FocusRamp", fill="#153e35", font=brand)
draw.text((38, 124), "Make browsing", fill="#183a2b", font=title)
draw.text((38, 162), "a choice.", fill="#183a2b", font=title)
draw.text((39, 219), "A pause before the feed.", fill="#516f5b", font=body)
image.save(OUT / "small-promo-440x280.png")
