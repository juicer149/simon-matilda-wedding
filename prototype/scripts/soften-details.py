"""Variant I: paint the door, lanterns, windows and urns more loosely.

Next to the ivy, facade and flowers these parts read as rendered rather than
painted: an even crackle over every surface, glitter without a light
direction and small ornaments drawn one by one. A watercolourist keeps the
structural lines crisp and leaves the rest to washes, shadow and colour.

So the script keeps the long edges of each part sharp, merges what lies
between them into washes, and adds what pigment does on paper: colour that
drifts within a wash, granulation where the paint is dense, and pigment
pooled along the edges.

Run from the prototype folder with Python 3, Pillow, NumPy and SciPy:

    python3 scripts/soften-details.py

It reads Fjelldalen-29B-H(-wide).webp and writes Fjelldalen-29B-I(-wide).webp
in assets/generated/, replacing earlier output.
"""
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage as nd

GENERATED = Path(__file__).resolve().parent.parent / 'assets' / 'generated'
PAPER = np.array([255, 243, 227]) / 255

# (left, top, right, bottom, strength, simplify, blur, crisp) in image pixels.
# Strength blends the treatment in. Simplify raises how strong an edge must be
# to stay crisp, blur sets how broad the washes between edges become, and
# crisp how firmly the remaining lines are drawn again (below 0: how much
# the paint is thinned instead). Each part is tuned so
# its contours match the urns and flowers rather than standing out.
# Simplify 0 instead flattens: the urns' row of bulges keeps its colour but
# loses most of its light and shade, so outline and foot stay as they are.
REGIONS = {
    'Fjelldalen-29B-H': [
        (392, 700, 630, 1165, 1, 1, 2, 1.5),       # door and transom
        (285, 690, 365, 880, 1, .95, 2, -.08),     # left lantern
        (650, 690, 730, 880, 1, .95, 2, -.08),     # right lantern
        (188, 700, 258, 1010, .7, 1, 2.2, 1.5),    # left side window
        (758, 700, 828, 1010, .7, 1, 2.2, 1.5),    # right side window
        (84, 1256, 174, 1308, 1, 0, 6, 0),         # left urn, its bulges
        (750, 1256, 840, 1308, 1, 0, 6, 0),        # right urn
    ],
    'Fjelldalen-29B-H-wide': [
        (686, 440, 860, 782, 1, 1, 1.8, 1.5),
        (606, 450, 666, 565, 1, .95, 1.8, -.08),
        (876, 450, 936, 565, 1, .95, 1.8, -.08),
        (410, 452, 570, 684, .7, 1, 2.2, 1.5),
        (970, 452, 1130, 684, .7, 1, 2.2, 1.5),
        (482, 852, 550, 886, 1, 0, 5, 0),
        (990, 856, 1054, 890, 1, 0, 5, 0),
    ],
}


# Where the two door leaves meet: (left, right, top, bottom). The original
# painting's own seam, a light edge beside a dark shadow line, is laid back
# over the treated door so the leaves read as two.
SEAMS = {
    'Fjelldalen-29B-H': (505, 515, 782, 1157),
    'Fjelldalen-29B-H-wide': (767, 777, 515, 782),
}


def noise(shape, scale, seed):
    rng = np.random.default_rng(seed)
    h, w = shape
    coarse = rng.random((h // scale + 2, w // scale + 2))
    return nd.zoom(coarse, scale, order=3)[:h, :w]


def smoothstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def luma(img):
    return img @ [.3, .59, .11]


def flatten(a, blur):
    """Sink small modelling into the surface without moving any colour."""
    local = nd.gaussian_filter(a, (blur, blur, 0))
    return local + (a - local) * .35


def paint(a, simplify, blur, crisp):
    if not simplify:
        return flatten(a, blur)
    h, w = a.shape[:2]

    # Lift only clear glitter: single specks far from their neighbourhood.
    # Small, finely drawn parts such as the lanterns are nearly all detail, so
    # there only the very brightest glints go.
    size, limit = (5, .2) if simplify >= 1 else (3, .45)
    median = np.stack([nd.median_filter(a[..., c], size) for c in range(3)], -1)
    b = np.where((np.abs(a - median).sum(-1) > limit)[..., None], median, a)

    # Long structural edges survive a light blur; crackle and specks do not.
    lum = nd.gaussian_filter(luma(b), 2.2)
    edges = np.hypot(nd.sobel(lum, 0), nd.sobel(lum, 1))
    keep = smoothstep(.03 * simplify, .1 * simplify, edges)[..., None]
    keep = np.maximum(keep, nd.gaussian_filter(keep, (1.2, 1.2, 0)))

    # Between them, a wash: the local colour without the small detail.
    wash = nd.gaussian_filter(b, (blur, blur, 0))
    b = wash * (1 - keep) + b * keep

    # Colour drifts within a wash, warmer in one place and cooler in the next.
    # Only where there is pigment, so the facade around keeps its tone.
    pigment = np.clip(np.sqrt(((PAPER - b) ** 2).sum(-1)) * 4, 0, 1)
    drift = (noise((h, w), 46, 21) - .5) * pigment
    b = b * (1 + np.stack([drift * .1, drift * .02, -drift * .1], -1))

    # Pigment pools along the edge of each wash as it dries.
    lum = nd.gaussian_filter(luma(b), 1.4)
    rim = np.hypot(nd.sobel(lum, 0), nd.sobel(lum, 1))
    b = b * (1 - np.clip(rim * .4, 0, .08))[..., None]

    # Granulation, strongest where the paint is dense.
    density = np.clip(1 - luma(b), 0, 1)[..., None]
    grain = (noise((h, w), 2, 5) - .5)[..., None]
    b = b * (1 + grain * .16 * density)

    # Keep the colour clean while the paper shows through a little.
    grey = luma(b)[..., None]
    b = grey + (b - grey) * 1.1
    b = b + (PAPER - b) * (.04 + .08 * noise((h, w), 20, 3))[..., None]

    # Draw the structural lines firmly again, and only them, so the door holds
    # its contours as clearly as the urns and flowers beside it.
    # A negative crisp instead thins the paint itself, for small dark parts
    # such as the lanterns, whose outline against the pale wall is already
    # the strongest contrast around.
    if crisp >= 0:
        lines = smoothstep(.08 * simplify, .18 * simplify, edges)[..., None]
        lines = nd.gaussian_filter(lines, (.8, .8, 0))
        soft = nd.gaussian_filter(b, (1.8, 1.8, 0))
        b = b + (b - soft) * crisp * lines
    else:
        treated = b + (PAPER - b) * -crisp
        # Rings, hooks and panes are suggested rather than drawn: the smallest
        # light and shade sinks into a few washes while the outline remains.
        local = nd.gaussian_filter(treated, (2.5, 2.5, 0))
        treated = local + (treated - local) * .5
        # Thinner paint, but richer colour, so the brass stays golden.
        grey = luma(treated)[..., None]
        b = grey + (treated - grey) * 1.08
        # Only the lantern itself changes: its darker body, with a soft
        # margin. The wall around keeps the original painting.
        body = np.clip((.74 - luma(a)) * 6, 0, 1)
        body = np.clip(nd.gaussian_filter(body, 1) * 1.2, 0, 1)[..., None]
        b = a * (1 - body) + b * body
    return np.clip(b, 0, 1)


def soften(image, regions):
    a = np.asarray(image.convert('RGB')).astype(float) / 255
    h, w = a.shape[:2]
    out = a.copy()
    for left, top, right, bottom, strength, simplify, blur, crisp in regions:
        # Feathered, slightly ragged mask so no region shows a border.
        mask = np.zeros((h, w))
        mask[top:bottom, left:right] = strength
        mask = nd.gaussian_filter(mask, min(8, (bottom - top) / 6)) * (.85 + .3 * noise((h, w), 24, 7))
        mask = np.clip(mask, 0, 1)[..., None]
        pad = 24
        y0, y1, x0, x1 = max(top - pad, 0), min(bottom + pad, h), max(left - pad, 0), min(right + pad, w)
        painted = out.copy()
        painted[y0:y1, x0:x1] = paint(out[y0:y1, x0:x1], simplify, blur, crisp)
        out = out * (1 - mask) + painted * mask
    return out


def restore_seam(out, original, seam):
    left, right, top, bottom = seam
    h, w = out.shape[:2]
    mask = np.zeros((h, w))
    mask[top:bottom, left:right] = 1
    mask = nd.gaussian_filter(mask, (6, 1.2))
    # A painted line is never even along its length.
    mask *= .75 + .25 * noise((h, w), 30, 13)
    mask = np.clip(mask * 1.15, 0, 1)[..., None]
    return out * (1 - mask) + original * mask


for name, regions in REGIONS.items():
    target = name.replace('-H', '-I')
    image = Image.open(GENERATED / f'{name}.webp')
    original = np.asarray(image.convert('RGB')).astype(float) / 255
    out = restore_seam(soften(image, regions), original, SEAMS[name])
    Image.fromarray((np.clip(out, 0, 1) * 255).astype(np.uint8)).save(GENERATED / f'{target}.webp', quality=98, method=6)
    print('wrote', target)
