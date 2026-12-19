"""Paint the names, the date and OSA as watercolour images.

On the invitation the lettering belongs to the card, so it is painted into
images rather than set as text: every browser then shows the same design,
whatever its fonts or text size, and the names lift with the painting when
it dissolves. The letterforms are Cinzel and Great Vibes; the letterforms
keep their clean outline, and only their colour is watercolour: pigment
dried along the edge, blooms of denser colour, granulation, and two pigments
running into each other.

Everything is drawn at four times the output size and reduced at the end, so
edges are smooth at any scale instead of stepped.

    python3 scripts/paint-lettering.py

Writes assets/generated/names(-wide).webp, the size of the paintings so they
lie over them exactly, monogram.webp (and .png for email) for the receipt, the date and the word on the OSA button in Swedish
and English: date-sv/en.webp and rsvp-sv/en.webp.
"""
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy import ndimage as nd

ROOT = Path(__file__).resolve().parent.parent
FONTS = ROOT / 'assets'
CINZEL = FONTS / '8vIU7ww63mVu7gtR-kwKxNvkNOjw-tbnTYo.ttf'
VIBES = FONTS / 'RWmMoKWR9v4ksMfaWd_JN-XC.ttf'
OUT = ROOT / 'assets' / 'generated'
SS = 4  # supersampling

# Slate-blue ink: indigo running into Payne's grey, darker at the tideline.
# The lettering's ink follows --ink in css/palette.css; change both together.
INK = dict(main=(.30, .42, .52), second=(.24, .30, .36), rim=(.16, .23, .30), opacity=.92)
# The ampersand: yellow ochre into burnt sienna, as light as on the page.
OCHRE = dict(main=(.86, .67, .33), second=(.77, .52, .25), rim=(.66, .45, .24), opacity=.62)


def noise(shape, scale, seed):
    rng = np.random.default_rng(seed)
    h, w = shape
    coarse = rng.random((int(h / scale) + 3, int(w / scale) + 3))
    return nd.zoom(coarse, scale, order=3)[:h, :w]


def spaced(draw, xy, text, font, spacing, fill=255):
    """Draw text centred on xy with extra letter spacing, as CSS does."""
    advances = [font.getlength(c) for c in text]
    width = sum(advances) + spacing * (len(text) - 1)
    x, y = xy[0] - width / 2, xy[1]
    for c, a in zip(text, advances):
        draw.text((x, y), c, font=font, fill=fill, anchor='ls')
        x += a + spacing


def paint(cover, pigment, em, seed):
    """Turn a supersampled coverage mask into painted RGBA."""
    h, w = cover.shape
    unit = em / 40  # brush features scale with the letters
    # The letterform stays exactly as drawn; only the colour is watercolour.
    shape = cover
    body = nd.gaussian_filter(shape, .2 * unit)
    core = nd.gaussian_filter(shape, 2.2 * unit)
    rim = np.clip(body * 1.6 - core * 1.25, 0, 1)
    # Blooms where the wash is denser, and paper showing through elsewhere.
    bloom = np.clip(noise((h, w), 60 * unit, seed + 2) * 1.5 - .25, 0, 1)
    wash = body * (.5 + .45 * bloom)
    grain = noise((h, w), 1.2 * unit, seed + 3)
    wash *= 1 - .4 * np.clip((grain - .5) * 4, 0, 1)
    alpha = np.clip(wash * .85 + rim * .75, 0, 1)
    # Two pigments drifting into each other, a darker line where it dried.
    mix = np.clip((noise((h, w), 40 * unit, seed + 4) - .35) * 2.2, 0, 1)[..., None]
    colour = np.array(pigment['main']) * (1 - mix) + np.array(pigment['second']) * mix
    edge = np.clip(rim * 1.4, 0, 1)[..., None]
    colour = colour * (1 - edge) + np.array(pigment['rim']) * edge
    return colour, alpha * pigment['opacity']


def over(layers, size):
    """Composite painted layers and reduce to the output size."""
    h, w = layers[0][1].shape
    rgb, a = np.zeros((h, w, 3)), np.zeros((h, w))
    for colour, alpha in layers:
        rgb = colour * alpha[..., None] + rgb * (1 - alpha[..., None])
        a = alpha + a * (1 - alpha)
    rgb = rgb / np.maximum(a[..., None], 1e-6) * (a[..., None] > 0)
    image = Image.fromarray((np.dstack([rgb, a]) * 255).clip(0, 255).astype(np.uint8), 'RGBA')
    return image.resize(size, Image.LANCZOS)


def names(size, top, em_share, seed, band_only=False):
    """Simon over Matilda, centred at top (a share of the height), with the
    ampersand behind, as in the page's lettering. Only a band around the
    lettering is painted; the rest of the layer stays clear."""
    em = em_share * size[0] * SS
    band_h = int(em * 4.2) // SS * SS
    band_w = int(em * 6.5) // SS * SS
    W, H = band_w, band_h
    cx, cy = W / 2, H / 2
    cinzel = ImageFont.truetype(str(CINZEL), int(em))
    letters = Image.new('L', (W, H))
    draw = ImageDraw.Draw(letters)
    line = 1.13 * em
    # Baselines of the two lines in a 1.13em line box.
    ascent, descent = cinzel.getmetrics()
    base = (line - (ascent + descent)) / 2 + ascent
    spaced(draw, (cx, cy - line + base), 'Simon', cinzel, .045 * em)
    spaced(draw, (cx, cy + base), 'Matilda', cinzel, .045 * em)

    vibes = ImageFont.truetype(str(VIBES), int(3.24 * em))
    amp = Image.new('L', (W, H))
    adv = vibes.getlength('&')
    a_asc, a_desc = vibes.getmetrics()
    box = 3.24 * em
    left = cx - .57 * adv
    top_ = cy - .43 * box
    baseline = top_ + (box - (a_asc + a_desc)) / 2 + a_asc
    ImageDraw.Draw(amp).text((left, baseline), '&', font=vibes, fill=255, anchor='ls')

    layers = [paint(np.asarray(amp, float) / 255, OCHRE, em * 1.6, seed),
              paint(np.asarray(letters, float) / 255, INK, em, seed + 10)]
    band = over(layers, (W // SS, H // SS))
    if band_only:
        return band.crop(band.getbbox())
    layer = Image.new('RGBA', size)
    layer.paste(band, (size[0] // 2 - band.width // 2, int(top * size[1]) - band.height // 2))
    return layer


def word(text, seed, tracking=.085):
    """A line of lettering on its own strip, transparent around the letters."""
    em = 120 * SS
    cinzel = ImageFont.truetype(str(CINZEL), em)
    spacing = tracking * em
    width = sum(cinzel.getlength(c) for c in text) + spacing * (len(text) - 1)
    W, H = int(width + em * .6), int(em * 1.5)
    W -= W % SS
    letters = Image.new('L', (W, H))
    ascent, descent = cinzel.getmetrics()
    spaced(ImageDraw.Draw(letters), (W / 2, H / 2 + (ascent - descent) / 2), text, cinzel, spacing)
    return over([paint(np.asarray(letters, float) / 255, INK, em, seed)], (W // SS, H // SS))


if __name__ == '__main__':
    # Positions and sizes follow the page's lettering in each format.
    names((1536, 2304), .136, .086, 3).save(OUT / 'names.webp', quality=92, method=6)
    names((2304, 1536), .12, .0365, 3).save(OUT / 'names-wide.webp', quality=92, method=6)
    # The monogram alone, for the top of the receipt and the emails.
    names((1200, 0), 0, .1, 3, band_only=True).save(OUT / 'monogram.webp', quality=92, method=6)
    names((1200, 0), 0, .1, 3, band_only=True).save(OUT / 'monogram.png', optimize=True)
    for lang, text in (('sv', '7 augusti 2027'), ('en', '7 August 2027')):
        word(text, 7).save(OUT / f'date-{lang}.webp', quality=92, method=6)
    # The word on the OSA button, spaced as on the page.
    for lang, text in (('sv', 'OSA'), ('en', 'RSVP')):
        word(text, 9, .26).save(OUT / f'rsvp-{lang}.webp', quality=92, method=6)
    print('wrote names, names-wide, monogram, date-sv, date-en, rsvp-sv, rsvp-en')
