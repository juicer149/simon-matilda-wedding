"""A long trail of ivy for the form's sides on wide screens.

The form's ivy is a garland made for the top of a phone screen. On a wide
screen it runs down the sides instead, and should keep going as the form
grows. This joins the garland's branches end to end into one tall trail.
The page shows as much of it as the form is tall, from the top on the left
and from the bottom on the right, so the two sides do not mirror each other.

    python3 scripts/ivy-trail.py

Reads assets/generated/ivy.png, writes assets/generated/ivy-trail.png.
"""
from pathlib import Path

from PIL import Image

GENERATED = Path(__file__).resolve().parent.parent / 'assets' / 'generated'
ivy = Image.open(GENERATED / 'ivy.png').convert('RGBA')

# Branches of the garland: (box, rotation, mirrored), joined top to bottom.
PIECES = [
    ((0, 0, 450, 300), -90, False),      # the large branch, hanging down
    ((680, 20, 1000, 358), -90, True),   # the right-hand branch
    ((0, 220, 320, 358), -90, False),    # the low branch
    ((0, 0, 450, 300), -90, True),       # the large branch again, mirrored
    ((680, 20, 1000, 358), -90, False),
]
OVERLAP = 70

parts = []
for box, turn, mirror in PIECES:
    part = ivy.crop(box).rotate(turn, expand=True)
    if mirror:
        part = part.transpose(Image.FLIP_LEFT_RIGHT)
    parts.append(part)

width = max(p.width for p in parts)
height = sum(p.height for p in parts) - OVERLAP * (len(parts) - 1)
trail = Image.new('RGBA', (width, height))
y = 0
for i, part in enumerate(parts):
    # Alternate sides slightly so the stem wanders.
    x = (width - part.width) // 2 + (12 if i % 2 else -12)
    trail.alpha_composite(part, (max(0, min(x, width - part.width)), y))
    y += part.height - OVERLAP
trail.save(GENERATED / 'ivy-trail.png', optimize=True)
print('wrote ivy-trail.png', trail.size)
