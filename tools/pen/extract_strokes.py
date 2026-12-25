"""Finds how a pen could have written each letter of Great Vibes.

The outline is drawn large, thinned to a line one pixel wide, and read as a
graph. A search then looks for the cheapest way to travel all of it: straight
on through crossings, little going back, few lifts, from left to right. Where
it guesses wrong, hints.json says where a letter begins, and which way.

Writes glyph-strokes.json: for each character its strokes, as x, y and half
the width, in thousandths of an em, y down from the baseline."""
import heapq, json, math, os, sys
import numpy as np
from fontTools.ttLib import TTFont
from PIL import Image, ImageDraw, ImageFont
from scipy import ndimage as nd

HERE = os.path.dirname(os.path.abspath(__file__))
FONT = os.path.join(HERE, 'fonts/GreatVibes-Regular.ttf')
SIZE, PAD = 420, 260                           # px to an em, and room round it
K = 1000 / SIZE
HINTS = json.load(open(os.path.join(HERE, 'hints.json'))) if os.path.exists(os.path.join(HERE, 'hints.json')) else {}

font = ImageFont.truetype(FONT, SIZE)
tables = TTFont(FONT)
names = tables.getBestCmap()

def raster(name):
    """The glyph as a mask, with the origin at (PAD, PAD + SIZE)."""
    from fontTools.pens.recordingPen import DecomposingRecordingPen
    from fontTools.pens.basePen import BasePen
    glyphs = tables.getGlyphSet()
    class Flat(BasePen):
        def __init__(self, g): super().__init__(g); self.paths = []
        def _moveTo(self, p): self.paths.append([p])
        def _lineTo(self, p): self.paths[-1].append(p)
        def _curveToOne(self, a, b, c):
            p = self.paths[-1][-1]
            for i in range(1, 13):
                t = i / 12; u = 1 - t
                self.paths[-1].append(tuple(u**3*p[k] + 3*u*u*t*a[k] + 3*u*t*t*b[k] + t**3*c[k] for k in (0, 1)))
        def _closePath(self): pass
    pen = Flat(glyphs); glyphs[name].draw(pen)
    wind = np.zeros((SIZE * 2 + PAD, SIZE * 2 + 2 * PAD), np.int16)
    for path in pen.paths:
        area = sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(path, path[1:] + path[:1]))
        im = Image.new('L', wind.shape[::-1]); ImageDraw.Draw(im).polygon([(x / K + PAD, PAD + SIZE - y / K) for x, y in path], fill=1)
        wind += np.asarray(im, np.int16) * (1 if area > 0 else -1)
    mask = wind != 0
    # Pinholes where two parts of an outline meet would become small rings.
    holes, n = nd.label(~mask); area = np.bincount(holes.ravel())
    return mask | (area[holes] < 60)

def thin(mask):
    """Zhang and Suen's thinning."""
    m = np.pad(mask, 1).astype(np.uint8)
    while True:
        changed = False
        for step in (0, 1):
            n = [np.roll(np.roll(m, dy, 0), dx, 1) for dy, dx in ((1, 0), (1, -1), (0, -1), (-1, -1), (-1, 0), (-1, 1), (0, 1), (1, 1))]
            count = sum(n)
            turns = sum((n[i] == 0) & (n[(i + 1) % 8] == 1) for i in range(8))
            a, b = (n[0] * n[2] * n[4], n[2] * n[4] * n[6]) if step == 0 else (n[0] * n[2] * n[6], n[0] * n[4] * n[6])
            drop = (m == 1) & (count >= 2) & (count <= 6) & (turns == 1) & (a == 0) & (b == 0)
            if drop.any(): m[drop] = 0; changed = True
        if not changed: return m[1:-1, 1:-1].astype(bool)

EIGHT = [(-1, 0), (0, 1), (1, 0), (0, -1), (-1, 1), (1, 1), (1, -1), (-1, -1)]
def graph(line, radius):
    """Nodes (y, x) and edges (a, b, points) of a thinned line."""
    ys, xs = np.nonzero(line); inside = set(zip(ys.tolist(), xs.tolist()))
    def near(p):
        out = []
        for dy, dx in EIGHT:
            q = (p[0] + dy, p[1] + dx)
            if q in inside and not (dy and dx and ((p[0] + dy, p[1]) in inside or (p[0], p[1] + dx) in inside)): out.append(q)
        return out
    degree = {p: len(near(p)) for p in inside}
    node = {p: i for i, p in enumerate(p for p in inside if degree[p] != 2)}
    spots = {i: p for p, i in node.items()}; edges, seen = [], set()
    for p in list(node):
        for q in near(p):
            if (p, q) in seen: continue
            path, before, now = [p, q], p, q
            while now not in node:
                on = [r for r in near(now) if r != before]
                if not on: break
                before, now = now, on[0]; path.append(now)
            seen.add((p, q)); seen.add((path[-1], path[-2]))
            if path[-1] in node: edges.append([node[p], node[path[-1]], path])
    # Closed rings have no node: give them one, at the top.
    used = {p for e in edges for p in e[2]} | set(node)
    rest = inside - used
    while rest:
        p = min(rest); path, before, now = [p], None, p
        while True:
            on = [r for r in near(now) if r != before]
            if not on: break
            before, now = now, on[0]; path.append(now)
            if now == p: break
        i = len(spots); spots[i] = p; edges.append([i, i, path]); rest -= set(path)
        if len(path) < 3: edges.pop()
    return spots, edges

def simplify(spots, edges, radius):
    """Joins nodes inside the same crossing, and drops spurs that are only
    the corners of a broad stroke."""
    def length(e): return sum(math.dist(a, b) for a, b in zip(e[2], e[2][1:]))
    while True:
        degree = {}
        for a, b, _ in edges: degree[a] = degree.get(a, 0) + 1; degree[b] = degree.get(b, 0) + 1
        spur = None
        for e in edges:
            for end, other in ((0, 1), (1, 0)):
                if degree[e[end]] == 1 and degree[e[other]] > 2 and e[0] != e[1]:
                    root = spots[e[other]]
                    if length(e) < 1.25 * radius[root] + 3 and (spur is None or length(e) < length(spur)): spur = e
        if spur is None: break
        edges.remove(spur)
        merge(spots, edges)
    # A bridge shorter than the stroke is broad is one crossing seen as two.
    for e in sorted(edges, key=length):
        a, b, path = e
        if a != b and e in edges and degree_of(edges, a) > 2 and degree_of(edges, b) > 2 and length(e) < 1.1 * max(radius[spots[a]], radius[spots[b]]):
            edges.remove(e)
            middle = path[len(path) // 2]
            for other in edges:
                for end in (0, 1):
                    if other[end] in (a, b):
                        other[end] = a
                        other[2] = [middle] + other[2] if end == 0 else other[2] + [middle]
            spots[a] = middle
    merge(spots, edges)
def degree_of(edges, n): return sum((a == n) + (b == n) for a, b, _ in edges)
def merge(spots, edges):
    """A node with only two ways is not a node."""
    again = True
    while again:
        again = False
        for n in list(spots):
            mine = [e for e in edges if n in (e[0], e[1])]
            if len(mine) == 2 and degree_of(edges, n) == 2:
                e, f = mine
                p = e[2] if e[1] == n else e[2][::-1]; a = e[0] if e[1] == n else e[1]
                q = f[2] if f[0] == n else f[2][::-1]; b = f[1] if f[0] == n else f[0]
                edges.remove(e); edges.remove(f); edges.append([a, b, p + q[1:]]); again = True

def travel(spots, edges, radius, hint, capital):
    """The cheapest order: a list of strokes, each a list of (edge, forward)."""
    if not edges: return []
    def aim(path, r):
        d = 0; i = 0
        reach = max(10, 1.6 * r)
        while i + 1 < len(path) and d < reach: d += math.dist(path[i], path[i + 1]); i += 1
        j = max(0, min(i, len(path) - 1))
        k = max(1, j // 3)
        v = (path[j][1] - path[k - 1][1], path[j][0] - path[k - 1][0]); n = math.hypot(*v) or 1
        return (v[0] / n, v[1] / n)
    info = []
    spread = np.array([radius[p] for e in edges for p in e[2]]); hair, body = np.percentile(spread, 25), max(np.percentile(spread, 90), np.percentile(spread, 25) + 2)
    for a, b, path in edges:
        length = sum(math.dist(p, q) for p, q in zip(path, path[1:]))
        # A broad stroke is pulled towards the hand; a hair is pushed up.
        up = down = 0
        for p, q in zip(path, path[1:]):
            broad = min(1, max(0, (radius[p] - hair) / (body - hair))); dy = q[0] - p[0]
            up += max(0, -dy) * broad + .12 * max(0, dy) * (1 - broad); down += max(0, dy) * broad + .12 * max(0, -dy) * (1 - broad)
        info.append((a, b, aim(path, radius[path[0]]), aim(path[::-1], radius[path[-1]]), length, 7 * up / SIZE, 7 * down / SIZE))
    ways = {}
    for i, (a, b, out_a, out_b, length, up, down) in enumerate(info):
        ways.setdefault(a, []).append((i, True, b, out_a, (-out_b[0], -out_b[1]), length, up))
        ways.setdefault(b, []).append((i, False, a, out_b, (-out_a[0], -out_a[1]), length, down))
    allbits = (1 << len(edges)) - 1
    left = min(p[1] for e in edges for p in e[2]); right = max(p[1] for e in edges for p in e[2]); top = min(p[0] for e in edges for p in e[2])
    begin = []
    for n in ways:
        y, x = spots[n]
        if hint and 'start' in hint: c = 40 * math.dist((x, y), ((hint['start'][0]) / K + PAD, PAD + SIZE - hint['start'][1] / K)) / SIZE
        else: c = 2.2 * (x - left) / SIZE + (.8 * (y - top) / SIZE if capital else 0) + (.5 if len(ways[n]) > 1 else 0)
        begin.append((c, n))
    # Dijkstra over (node, heading, what is written).
    heap = [(c, i, n, None, 0, ()) for i, (c, n) in enumerate(begin)]; heapq.heapify(heap)
    done, tick, loops = {}, len(heap), 0
    while heap:
        cost, _, n, heading, written, steps = heapq.heappop(heap); loops += 1
        if written == allbits and steps and steps[-1] == 'end': return steps[:-1]
        key = (n, heading, written, bool(steps) and steps[-1] == 'end')
        if key in done or loops > 1500000: 
            if loops > 1500000: print('GAVE UP', len(edges), 'edges'); return steps
            continue
        done[key] = 1
        if written == allbits:
            tick += 1; heapq.heappush(heap, (cost + (0 if capital else 1.6 * (right - spots[n][1]) / SIZE), tick, n, heading, written, steps + ('end',))); continue
        for i, forward, to, out, arrive, length, push in ways[n]:
            if not steps and hint and 'towards' in hint:
                vx, vy = hint['towards'][0] - hint['start'][0], hint['start'][1] - hint['towards'][1]
                push += 5 * (1 - (out[0] * vx + out[1] * vy) / math.hypot(vx, vy))
            turn = 0 if heading is None else max(0, 1 - heading[0] * out[0] - heading[1] * out[1])
            again = written >> i & 1
            c = cost + (.9 * turn ** 1.5 if heading else 0) + ((.35 + 3.2 * length / SIZE + .2 * push) if again else push)
            tick += 1; heapq.heappush(heap, (c, tick, to, arrive, written | 1 << i, steps + ((i, forward),)))
        if heading is not None:
            for m in ways:
                if m == n or not any(not written >> i & 1 for i, *_ in ways[m]): continue
                y, x = spots[m]; c = cost + 1.7 + .8 * math.dist(spots[n], spots[m]) / SIZE + .5 * (y - top) / SIZE + (.6 if len(ways[m]) > 1 else 0)
                tick += 1; heapq.heappush(heap, (c, tick, m, None, written, steps + ('lift',)))
    return []

def strokes_of(name, hint=None, capital=False):
    mask = raster(name)
    if not mask.any(): return []
    radius = nd.distance_transform_edt(mask); out = []
    parts, n = nd.label(mask, np.ones((3, 3)))
    order = sorted(range(1, n + 1), key=lambda i: ((parts == i).sum() < .4 * mask.sum() / n, np.nonzero(parts == i)[1].min() if (parts == i).sum() < .4 * mask.sum() / n else -(parts == i).sum()))
    for part in order:
        this = parts == part; line = thin(this)
        spots, edges = graph(line, radius)
        if edges: simplify(spots, edges, radius)
        total = sum(len(e[2]) for e in edges)
        if not edges or total < 1.2 * radius[this].max():       # a dot
            cy, cx = nd.center_of_mass(this); r = radius[this].max()
            out.append([(cy - r * .3, cx - r * .15, r), (cy + r * .3, cx + r * .15, r)]); continue
        now = []
        for step in list(travel(spots, edges, radius, hint, capital)) + ['lift']:
            if step == 'lift':
                if now: out.append([(y, x, radius[y, x]) for y, x in now])
                now = []; continue
            i, forward = step; path = edges[i][2] if forward else edges[i][2][::-1]
            now += path[1:] if now else path
    # Smoothed, and few points: the pen joins them with curves.
    result = []
    for s in out:
        a = np.array(s, float)
        if len(a) > 12:
            grown = np.vstack([np.repeat(a[:1], 6, 0), a, np.repeat(a[-1:], 6, 0)])
            for k in (0, 1): a[:, k] = nd.gaussian_filter1d(grown[:, k], 3)[6:-6]
            a[:, 2] = nd.gaussian_filter1d(grown[:, 2], 3)[6:-6]
            # The thinned line stops a radius short of the tip.
            for end, inner in ((0, 6), (-1, -7)):
                v = a[end, :2] - a[inner, :2]; v /= np.hypot(*v) or 1; a[end, :2] += v * a[end, 2] * .8
        far = np.r_[0, np.cumsum(np.hypot(*np.diff(a[:, :2], axis=0).T))]
        count = max(2, int(far[-1] / (SIZE * .044)) + 1)
        at = np.linspace(0, far[-1], count)
        result.append([[round((np.interp(d, far, a[:, 1]) - PAD) * K), round((np.interp(d, far, a[:, 0]) - PAD - SIZE) * K), max(6, round(np.interp(d, far, a[:, 2]) * K))] for d in at])
    return result

def parts_of(name):
    g = tables['glyf'][name]
    if not g.isComposite(): return [(name, 0, 0)]
    out = []
    for c in g.components: out += [(n, x + c.x, y + c.y) for n, x, y in parts_of(c.glyphName)]
    return out

if __name__ == '__main__':
    chars = sys.argv[1]; cache, data = {}, {}
    for ch in chars:
        if ch == ' ' or ord(ch) not in names: continue
        whole = []
        for name, dx, dy in parts_of(names[ord(ch)]):
            if name not in cache: cache[name] = strokes_of(name, HINTS.get(ch), ch.isupper())
            whole += [[[x + dx, y - dy, r] for x, y, r in s] for s in cache[name]]
        data[ch] = whole
        print(ch, len(whole), sum(map(len, whole)), flush=True, end=' | ')
    with open(os.path.join(HERE, 'glyph-strokes.json'), 'w') as f:
        json.dump({c: [[v for p in s for v in p] for s in w] for c, w in data.items()}, f, ensure_ascii=False, separators=(',', ':'))
    print('\n', os.path.getsize(os.path.join(HERE, 'glyph-strokes.json')), 'bytes')
