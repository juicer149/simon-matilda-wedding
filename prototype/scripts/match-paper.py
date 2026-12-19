"""Give each painting the page's own paper tone.

The paintings were generated on a paper a shade warmer and darker than the
page's, so their edges showed as a faint frame. This measures each
painting's paper (the brighter pixels along its edges) and scales the
channels so it lands on the page's paper colour. A gain rather than a lift,
so the darks barely move. Measuring each time makes it safe to rerun: a
painting that already matches is left as it is.

    python3 scripts/match-paper.py

Rewrites assets/generated/Fjelldalen-*.webp in place. Run it again after
soften-details.py.
"""
from pathlib import Path

import numpy as np
from PIL import Image

GENERATED = Path(__file__).resolve().parent.parent / 'assets' / 'generated'
# The mean of paper.png, the page's background texture over --paper.
PAGE = np.array([254.3, 242.3, 226.8])


def paper_of(a):
    h, w = a.shape[:2]
    edges = np.concatenate([a[:h // 12].reshape(-1, 3), a[-h // 14:].reshape(-1, 3),
                            a[:, :w // 14].reshape(-1, 3), a[:, -w // 14:].reshape(-1, 3)])
    light = edges.mean(1)
    return np.median(edges[light > np.percentile(light, 40)], 0)


for path in sorted(GENERATED.glob('Fjelldalen-*.webp')):
    a = np.asarray(Image.open(path).convert('RGB')).astype(float)
    gain = PAGE / np.maximum(paper_of(a), 1)
    if np.abs(gain - 1).max() < .008:
        print('matches', path.name)
        continue
    out = np.clip(a * gain, 0, 255).astype(np.uint8)
    Image.fromarray(out).save(path, quality=98, method=6)
    print('matched', path.name, 'gain', gain.round(3))
