"""Rasterize FocusRamp's established staircase mark for Chrome's icon sizes."""
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]


def make_icon(size: int, padding: int) -> None:
    scale = 4
    canvas = Image.new("RGBA", (size * scale, size * scale), (0, 0, 0, 0))
    draw = ImageDraw.Draw(canvas)
    x0 = padding * scale
    y0 = padding * scale
    side = (size - padding * 2) * scale
    draw.rounded_rectangle(
        (x0, y0, x0 + side - 1, y0 + side - 1),
        radius=side * 16 / 64,
        fill="#153e35",
    )
    points = [(13, 49), (13, 35), (26, 35), (26, 24), (39, 24), (39, 14), (52, 14), (52, 49)]
    points = [(x0 + x * side / 64, y0 + y * side / 64) for x, y in points]
    stroke = max(4, round(side * 5 / 64))
    draw.line(points, fill="#c9f1a8", width=stroke, joint="curve")
    radius = stroke / 2
    for x, y in (points[0], points[-1]):
        draw.ellipse((x - radius, y - radius, x + radius, y + radius), fill="#c9f1a8")
    canvas.resize((size, size), Image.Resampling.LANCZOS).save(ROOT / f"icon{size}.png")


for dimension, inset in ((16, 0), (32, 2), (48, 4), (128, 16)):
    make_icon(dimension, inset)
